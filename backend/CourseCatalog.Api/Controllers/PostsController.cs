using System.Text.Json;
using CourseCatalog.Api.Data;
using CourseCatalog.Api.Dtos;
using CourseCatalog.Api.Models;
using CourseCatalog.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Net.Http.Headers;

namespace CourseCatalog.Api.Controllers;

/// <summary>
/// Posts and their files and links. Check order on every endpoint: course (404, a course being deleted or not owned
/// counts as missing), then post and file (404), then the fields (400, every problem in one response).
/// </summary>
[ApiController]
[Authorize]
[Route("api/courses/{courseId:int}/posts")]
public class PostsController(
    AppDbContext db,
    UploadService uploads,
    CourseAccessService access,
    PostFileLinkService fileLinks,
    ILogger<PostsController> logger) : ControllerBase
{
    // 100 MB of files plus room for the form boundaries and text fields. Above this Kestrel answers 413.
    private const long MaxRequestBytes = PostUploadLimits.MaxTotalBytes + 5L * 1024 * 1024;
    private const int MaxBodyLength = 2000;

    private static readonly JsonSerializerOptions LinkJson = new() { PropertyNameCaseInsensitive = true };

    [HttpGet]
    [ProducesResponseType<List<PostDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<List<PostDto>>> GetAll(int courseId, CancellationToken ct)
    {
        var ownerId = CourseAccessService.GetUserId(User);
        if (ownerId is null) return Unauthorized();

        if (!await access.ExistsOwnedActiveAsync(courseId, ownerId, ct)) return CourseNotFound(courseId);

        var posts = await db.Posts
            .AsNoTracking()
            .Where(p => p.CourseId == courseId)
            .Include(p => p.Files)
            .Include(p => p.Links)
            .AsSplitQuery()
            .OrderByDescending(p => p.CreatedAt)
            .ThenByDescending(p => p.Id)
            .ToListAsync(ct);

        return posts.Select(ToDto).ToList();
    }

    /// <summary>
    /// Creates a post. Multipart form: title, body, topicId, links (JSON text) and up to 5 files in the field "files".
    /// The files are written first, then the rows are saved together; if anything fails the files are removed again.
    /// </summary>
    [HttpPost]
    [RequestSizeLimit(MaxRequestBytes)]
    [RequestFormLimits(MultipartBodyLengthLimit = MaxRequestBytes)]
    [ProducesResponseType<PostDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status413PayloadTooLarge)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status500InternalServerError)]
    public async Task<ActionResult<PostDto>> Create(int courseId, [FromForm] PostCreateFormDto form, CancellationToken ct)
    {
        var ownerId = CourseAccessService.GetUserId(User);
        if (ownerId is null) return Unauthorized();

        if (!await access.ExistsOwnedActiveAsync(courseId, ownerId, ct)) return CourseNotFound(courseId);

        var (title, body) = CheckTitleAndBody(form.Title, form.Body);
        await CheckTopicAsync(courseId, form.TopicId, ct);
        var links = CheckLinks(ReadLinks(form.Links));

        var accepted = new List<(IFormFile File, UploadFileType Type)>();
        try
        {
            await CheckFilesAsync(form.Files, accepted, ct);
        }
        catch (UploadStorageException)
        {
            return StorageProblem();
        }

        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var batch = uploads.BeginBatch(UploadFolders.Posts);
        var post = new Post
        {
            CourseId = courseId,
            TopicId = form.TopicId,
            Title = title,
            Body = body,
            CreatedAt = DateTime.UtcNow,
        };

        try
        {
            // 1. Write the files. 2. Save every row in one SaveChanges.
            foreach (var (file, type) in accepted)
            {
                var storedName = await batch.SaveAsync(file, type.Extension, ct);
                post.Files.Add(new PostFile
                {
                    Id = Guid.NewGuid(),
                    OriginalName = UploadService.CleanDisplayName(file.FileName),
                    StoredName = storedName,
                    ContentType = type.ContentType,
                    SizeBytes = file.Length,
                });
            }

            foreach (var link in links) post.Links.Add(new PostLink { Url = link.Url, Label = link.Label });

            db.Posts.Add(post);
            await db.SaveChangesAsync(ct);
        }
        catch (UploadStorageException)
        {
            batch.Abort();
            return StorageProblem();
        }
        catch (DbUpdateException ex) when (IsForeignKeyViolation(ex))
        {
            // The topic was deleted between the check and the save.
            batch.Abort();
            ModelState.AddModelError("topicId", TopicMessage);
            return ValidationProblem(ModelState);
        }
        catch
        {
            batch.Abort();
            throw;
        }

        batch.Complete();

        // There is no GET for one post; the Location is the post's own URL (PUT and DELETE work on it).
        return Created($"/api/courses/{courseId}/posts/{post.Id}", ToDto(post));
    }

    /// <summary>Changes title, text, topic and the whole set of links (replaced, not merged; leaving links out removes them).</summary>
    [HttpPut("{postId:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(int courseId, int postId, PostUpdateDto input, CancellationToken ct)
    {
        var ownerId = CourseAccessService.GetUserId(User);
        if (ownerId is null) return Unauthorized();

        if (!await access.ExistsOwnedActiveAsync(courseId, ownerId, ct)) return CourseNotFound(courseId);

        var post = await db.Posts
            .Include(p => p.Links)
            .FirstOrDefaultAsync(p => p.Id == postId && p.CourseId == courseId, ct);
        if (post is null) return PostNotFound(courseId, postId);

        var (title, body) = CheckTitleAndBody(input.Title, input.Body);
        await CheckTopicAsync(courseId, input.TopicId, ct);
        var links = CheckLinks(input.Links);
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        post.Title = title;
        post.Body = body;
        post.TopicId = input.TopicId;

        // Replace the whole set: old rows out, new rows in.
        db.PostLinks.RemoveRange(post.Links.ToList());
        foreach (var link in links)
        {
            db.PostLinks.Add(new PostLink { PostId = post.Id, Url = link.Url, Label = link.Label });
        }

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (IsForeignKeyViolation(ex))
        {
            ModelState.AddModelError("topicId", TopicMessage);
            return ValidationProblem(ModelState);
        }

        return NoContent();
    }

    /// <summary>Deletes the post and its rows, then its files from disk.</summary>
    [HttpDelete("{postId:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int courseId, int postId, CancellationToken ct)
    {
        var ownerId = CourseAccessService.GetUserId(User);
        if (ownerId is null) return Unauthorized();

        if (!await access.ExistsOwnedActiveAsync(courseId, ownerId, ct)) return CourseNotFound(courseId);

        var post = await db.Posts
            .Include(p => p.Files)
            .FirstOrDefaultAsync(p => p.Id == postId && p.CourseId == courseId, ct);
        if (post is null) return PostNotFound(courseId, postId);

        var storedNames = post.Files.Select(f => f.StoredName).ToList();

        // Rows first (the database removes the file and link rows with the post), then the files.
        // A file that cannot be deleted is logged by name only; the post is gone either way.
        db.Posts.Remove(post);
        await db.SaveChangesAsync(ct);

        foreach (var storedName in storedNames) uploads.TryDelete(UploadFolders.Posts, storedName);

        return NoContent();
    }

    /// <summary>
    /// Mints a short-lived (5 minute) signed download link tied to this course, post and file.
    /// Owner-checked like every workspace endpoint.
    /// </summary>
    [HttpPost("{postId:int}/files/{fileId:guid}/link")]
    [ProducesResponseType<PostFileLinkDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<PostFileLinkDto>> CreateFileLink(
        int courseId, int postId, Guid fileId, CancellationToken ct)
    {
        var ownerId = CourseAccessService.GetUserId(User);
        if (ownerId is null) return Unauthorized();

        if (!await access.ExistsOwnedActiveAsync(courseId, ownerId, ct)) return CourseNotFound(courseId);
        if (!await PostExistsAsync(courseId, postId, ct)) return PostNotFound(courseId, postId);

        var exists = await db.PostFiles
            .AsNoTracking()
            .AnyAsync(f => f.Id == fileId && f.PostId == postId, ct);
        if (!exists) return FileNotFound(postId, fileId);

        var token = fileLinks.CreateToken(courseId, postId, fileId);
        var url = $"/api/courses/{courseId}/posts/{postId}/files/{fileId}?t={Uri.EscapeDataString(token)}";
        return Ok(new PostFileLinkDto(url));
    }

    /// <summary>
    /// Streams one file with Range support (206). Our own content type, nosniff, and an attachment disposition
    /// for everything except PDF, video and images. Accepts either the owner's bearer token or a valid 5-minute
    /// signed token (?t=) for this exact file. Missing, expired, tampered or wrong-file tokens return 404.
    /// </summary>
    [AllowAnonymous]
    [HttpGet("{postId:int}/files/{fileId:guid}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status206PartialContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status500InternalServerError)]
    public async Task<IActionResult> Download(
        int courseId,
        int postId,
        Guid fileId,
        CancellationToken ct,
        [FromQuery(Name = "t")] string? t = null,
        [FromQuery] bool download = false)
    {
        var hasValidSignedToken = fileLinks.ValidateToken(t, courseId, postId, fileId);
        if (!hasValidSignedToken)
        {
            var ownerId = CourseAccessService.GetUserId(User);
            if (ownerId is null) return FileNotFound(postId, fileId);
            if (!await access.ExistsOwnedActiveAsync(courseId, ownerId, ct)) return CourseNotFound(courseId);
        }
        else if (!await db.Courses.AnyAsync(c => c.Id == courseId && c.DeletedAt == null, ct))
        {
            return CourseNotFound(courseId);
        }

        if (!await PostExistsAsync(courseId, postId, ct)) return PostNotFound(courseId, postId);

        var file = await db.PostFiles
            .AsNoTracking()
            .FirstOrDefaultAsync(f => f.Id == fileId && f.PostId == postId, ct);
        if (file is null) return FileNotFound(postId, fileId);

        // The stored name comes from our own database (GUID plus extension). Refuse anything else anyway.
        if (file.StoredName != Path.GetFileName(file.StoredName)) return FileNotFound(postId, fileId);

        FileStream stream;
        try
        {
            // FileShare.Delete: deleting the file while it is being sent does not fail.
            stream = new FileStream(
                Path.Combine(uploads.FolderPath(UploadFolders.Posts), file.StoredName),
                FileMode.Open, FileAccess.Read, FileShare.Read | FileShare.Delete, 81920,
                FileOptions.Asynchronous | FileOptions.SequentialScan);
        }
        catch (Exception ex) when (ex is FileNotFoundException or DirectoryNotFoundException)
        {
            logger.LogWarning("The stored file for post file {FileId} is missing on disk.", fileId);
            return FileNotFound(postId, fileId);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            logger.LogError(ex, "Could not open the stored file for post file {FileId}.", fileId);
            return Problem(
                statusCode: StatusCodes.Status500InternalServerError,
                title: "Download failed",
                detail: "The file could not be read. Please try again.");
        }

        Response.Headers.XContentTypeOptions = "nosniff";

        var kind = UploadRules.KindOf(file.ContentType);
        if (!download && kind is "pdf" or "video" or "image")
        {
            // Shown in the browser. SetHttpFileName encodes the name safely (quotes, non-ASCII).
            var disposition = new ContentDispositionHeaderValue("inline");
            disposition.SetHttpFileName(file.OriginalName);
            Response.Headers.ContentDisposition = disposition.ToString();
            return File(stream, file.ContentType, enableRangeProcessing: true);
        }

        // Everything else, or ?download=true, is downloaded (Content-Disposition: attachment, name encoded by ASP.NET Core).
        return File(stream, file.ContentType, file.OriginalName, enableRangeProcessing: true);
    }

    /// <summary>Deletes one file: its row, then the file on disk. The post stays.</summary>
    [HttpDelete("{postId:int}/files/{fileId:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteFile(int courseId, int postId, Guid fileId, CancellationToken ct)
    {
        var ownerId = CourseAccessService.GetUserId(User);
        if (ownerId is null) return Unauthorized();

        if (!await access.ExistsOwnedActiveAsync(courseId, ownerId, ct)) return CourseNotFound(courseId);
        if (!await PostExistsAsync(courseId, postId, ct)) return PostNotFound(courseId, postId);

        var file = await db.PostFiles.FirstOrDefaultAsync(f => f.Id == fileId && f.PostId == postId, ct);
        if (file is null) return FileNotFound(postId, fileId);

        var storedName = file.StoredName;
        db.PostFiles.Remove(file);
        await db.SaveChangesAsync(ct);

        uploads.TryDelete(UploadFolders.Posts, storedName);

        return NoContent();
    }

    // ---------- field checks: each adds to ModelState (lowercase field names) and nothing is thrown ----------

    private const string TopicMessage = "That topic does not belong to this course.";

    private (string Title, string? Body) CheckTitleAndBody(string? rawTitle, string? rawBody)
    {
        var title = (rawTitle ?? string.Empty).Trim();
        if (title.Length == 0) ModelState.AddModelError("title", "Title is required.");
        else if (title.Length < 3) ModelState.AddModelError("title", "Title must be at least 3 characters.");
        else if (title.Length > 100) ModelState.AddModelError("title", "Title must be 100 characters or fewer.");

        // Text is kept as typed; only a blank text becomes null.
        // A browser sends each new line of a form field as CR LF; count and store it as one character.
        var body = string.IsNullOrWhiteSpace(rawBody) ? null : rawBody.ReplaceLineEndings("\n");
        if (body is not null && body.Length > MaxBodyLength)
        {
            ModelState.AddModelError("body", $"Body must be {MaxBodyLength} characters or fewer.");
        }

        return (title, body);
    }

    private async Task CheckTopicAsync(int courseId, int? topicId, CancellationToken ct)
    {
        if (topicId is null) return;

        var belongs = await db.Topics.AnyAsync(t => t.Id == topicId && t.CourseId == courseId, ct);
        if (!belongs) ModelState.AddModelError("topicId", TopicMessage);
    }

    // The links field is JSON text. Bad JSON is a 400 on "links"; a missing or empty field means no links.
    private List<LinkInputDto?>? ReadLinks(string? text)
    {
        if (string.IsNullOrWhiteSpace(text)) return null;

        try
        {
            return JsonSerializer.Deserialize<List<LinkInputDto?>>(text, LinkJson);
        }
        catch (JsonException)
        {
            ModelState.AddModelError(
                "links",
                "Links must be a JSON list like [{\"url\":\"https://example.com\",\"label\":\"Notes\"}].");
            return null;
        }
    }

    private List<ValidLink> CheckLinks(IReadOnlyList<LinkInputDto?>? input)
    {
        var (links, errors) = PostLinkValidator.Validate(input);
        foreach (var error in errors) ModelState.AddModelError("links", error);
        return links;
    }

    // Count, total size, then each file by name. Every bad file gets its own message: "<name>: <reason>".
    private async Task CheckFilesAsync(
        List<IFormFile>? sent, List<(IFormFile File, UploadFileType Type)> accepted, CancellationToken ct)
    {
        // A browser sends an empty part when no file was chosen. Ignore it.
        var files = (sent ?? []).Where(f => !(f.Length == 0 && string.IsNullOrEmpty(f.FileName))).ToList();

        if (files.Count > PostUploadLimits.MaxFiles)
        {
            ModelState.AddModelError("files", $"You can attach up to {PostUploadLimits.MaxFiles} files.");
            return;
        }

        foreach (var file in files)
        {
            var check = await uploads.CheckAsync(file, UploadRules.Post, ct);
            if (check.Type is null)
            {
                var name = UploadService.CleanDisplayName(file.FileName);
                ModelState.AddModelError("files", $"{name}: {check.Error}");
            }
            else
            {
                accepted.Add((file, check.Type));
            }
        }

        if (files.Sum(f => f.Length) > PostUploadLimits.MaxTotalBytes)
        {
            ModelState.AddModelError("files", "The files together must be 100 MB or smaller.");
        }
    }

    // ---------- helpers ----------

    private Task<bool> PostExistsAsync(int courseId, int postId, CancellationToken ct) =>
        db.Posts.AnyAsync(p => p.Id == postId && p.CourseId == courseId, ct);

    // SQL Server error 547: a foreign key (here Posts.TopicId) points at a row that is not there.
    private static bool IsForeignKeyViolation(DbUpdateException ex) =>
        ex.InnerException is SqlException { Number: 547 };

    private static PostDto ToDto(Post p) =>
        new(
            p.Id,
            p.CourseId,
            p.TopicId,
            p.Title,
            p.Body,
            p.CreatedAt,
            // Files A to Z by name, links in the order they were added.
            p.Files
                .OrderBy(f => f.OriginalName, StringComparer.OrdinalIgnoreCase)
                .ThenBy(f => f.Id)
                .Select(f => new PostFileDto(
                    f.Id,
                    f.OriginalName,
                    f.SizeBytes,
                    UploadRules.KindOf(f.ContentType),
                    f.ContentType,
                    $"/api/courses/{p.CourseId}/posts/{p.Id}/files/{f.Id}"))
                .ToList(),
            p.Links
                .OrderBy(l => l.Id)
                .Select(l => new PostLinkDto(l.Id, l.Url, l.Label, HostOf(l.Url)))
                .ToList());

    private static string HostOf(string url) =>
        Uri.TryCreate(url, UriKind.Absolute, out var uri) ? uri.Host : string.Empty;

    // 500 with fixed wording. Never includes a path or an exception message.
    private ObjectResult StorageProblem() =>
        Problem(
            statusCode: StatusCodes.Status500InternalServerError,
            title: "Upload failed",
            detail: "The files could not be saved. Please try again.");

    private ObjectResult CourseNotFound(int courseId) =>
        Problem(
            statusCode: StatusCodes.Status404NotFound,
            title: "Course not found",
            detail: $"No course with id {courseId} exists.");

    private ObjectResult PostNotFound(int courseId, int postId) =>
        Problem(
            statusCode: StatusCodes.Status404NotFound,
            title: "Post not found",
            detail: $"No post with id {postId} exists in course {courseId}.");

    private ObjectResult FileNotFound(int postId, Guid fileId) =>
        Problem(
            statusCode: StatusCodes.Status404NotFound,
            title: "File not found",
            detail: $"No file {fileId} exists in post {postId}.");
}
