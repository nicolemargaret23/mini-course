using CourseCatalog.Api.Data;
using CourseCatalog.Api.Dtos;
using CourseCatalog.Api.Models;
using CourseCatalog.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CourseCatalog.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/courses")]
public class CoursesController(
    AppDbContext db,
    UploadService uploads,
    CourseDeletionService deletion,
    CourseAccessService access) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<List<CourseDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<List<CourseDto>>> GetAll(CancellationToken ct)
    {
        var ownerId = CourseAccessService.GetUserId(User);
        if (ownerId is null) return Unauthorized();

        var courses = await db.Courses
            .AsNoTracking()
            .Where(c => c.DeletedAt == null && c.OwnerId == ownerId)
            .OrderBy(c => c.Id)
            .ToListAsync(ct);

        return courses.Select(ToDto).ToList();
    }

    [HttpGet("{id:int}")]
    [ProducesResponseType<CourseDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<CourseDto>> GetById(int id, CancellationToken ct)
    {
        var ownerId = CourseAccessService.GetUserId(User);
        if (ownerId is null) return Unauthorized();

        var course = await access.FindOwnedActiveAsync(id, ownerId, ct, asNoTracking: true);
        return course is null ? NotFoundProblem(id) : ToDto(course);
    }

    [HttpPost]
    [ProducesResponseType<CourseDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<CourseDto>> Create(CourseInputDto input, CancellationToken ct)
    {
        var ownerId = CourseAccessService.GetUserId(User);
        if (ownerId is null) return Unauthorized();

        var course = new Course
        {
            OwnerId = ownerId,
            Title = input.Title,
            Description = input.Description,
            BannerColor = input.BannerColor,
        };
        db.Courses.Add(course);
        await db.SaveChangesAsync(ct);

        return CreatedAtAction(nameof(GetById), new { id = course.Id }, ToDto(course));
    }

    [HttpPut("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(int id, CourseInputDto input, CancellationToken ct)
    {
        var ownerId = CourseAccessService.GetUserId(User);
        if (ownerId is null) return Unauthorized();

        var course = await access.FindOwnedActiveAsync(id, ownerId, ct);
        if (course is null) return NotFoundProblem(id);

        // Full replace of the editable fields. The photo (BannerImagePath) is only changed by the banner endpoints.
        course.Title = input.Title;
        course.Description = input.Description;
        course.BannerColor = input.BannerColor;
        await db.SaveChangesAsync(ct);

        return NoContent();
    }

    [HttpDelete("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        var ownerId = CourseAccessService.GetUserId(User);
        if (ownerId is null) return Unauthorized();

        // Hide the course, delete its files (posts, then banner), then delete the rows.
        // A file or row that cannot be removed keeps the course hidden; it is finished at the next API start.
        var deleted = await deletion.DeleteAsync(id, ownerId, ct);
        if (!deleted) return NotFoundProblem(id);

        return NoContent();
    }

    /// <summary>Sets or replaces the course photo. Multipart form, field "file": PNG, JPEG or WebP, up to 2 MB.</summary>
    [HttpPut("{id:int}/banner")]
    [ProducesResponseType<CourseDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status500InternalServerError)]
    public async Task<ActionResult<CourseDto>> UploadBanner(
        int id, [FromForm(Name = "file")] IFormFile? file, CancellationToken ct)
    {
        var ownerId = CourseAccessService.GetUserId(User);
        if (ownerId is null) return Unauthorized();

        var course = await access.FindOwnedActiveAsync(id, ownerId, ct);
        if (course is null) return NotFoundProblem(id);

        if (file is null) return FileProblem(UploadRules.Banner.WrongTypeMessage);

        string newName;
        try
        {
            var check = await uploads.CheckAsync(file, UploadRules.Banner, ct);
            if (check.Error is not null) return FileProblem(check.Error);

            // 1. Write the new file.
            newName = await uploads.SaveAsync(file, check.Extension!, UploadFolders.Banners, ct);
        }
        catch (UploadStorageException)
        {
            return StorageProblem();
        }

        // 2. Update the row. If this fails, remove the file we just wrote.
        var oldName = course.BannerImagePath;
        course.BannerImagePath = newName;
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch
        {
            uploads.TryDelete(UploadFolders.Banners, newName);
            throw;
        }

        // 3. Remove the old file (best effort: the change is already saved).
        uploads.TryDelete(UploadFolders.Banners, oldName);

        return ToDto(course);
    }

    /// <summary>Removes the course photo and its file. The colour, if any, stays as the fallback.</summary>
    [HttpDelete("{id:int}/banner")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteBanner(int id, CancellationToken ct)
    {
        var ownerId = CourseAccessService.GetUserId(User);
        if (ownerId is null) return Unauthorized();

        var course = await access.FindOwnedActiveAsync(id, ownerId, ct);
        if (course is null) return NotFoundProblem(id);

        var oldName = course.BannerImagePath;
        if (oldName is not null)
        {
            course.BannerImagePath = null;
            await db.SaveChangesAsync(ct);
            uploads.TryDelete(UploadFolders.Banners, oldName);
        }

        return NoContent();
    }

    private static CourseDto ToDto(Course c) =>
        new(c.Id, c.Title, c.Description, c.BannerColor,
            c.BannerImagePath is null ? null : $"{UploadFolders.BannersUrlPath}/{c.BannerImagePath}");

    private ObjectResult NotFoundProblem(int id) =>
        Problem(
            statusCode: StatusCodes.Status404NotFound,
            title: "Course not found",
            detail: $"No course with id {id} exists.");

    // 400 with the message under the "file" field, same shape as the automatic validation errors.
    private ActionResult FileProblem(string message)
    {
        ModelState.AddModelError("file", message);
        return ValidationProblem(ModelState);
    }

    // 500 with fixed wording. Never includes a path or an exception message.
    private ObjectResult StorageProblem() =>
        Problem(
            statusCode: StatusCodes.Status500InternalServerError,
            title: "Upload failed",
            detail: "The file could not be saved. Please try again.");
}
