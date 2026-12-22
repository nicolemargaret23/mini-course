using System.Globalization;
using System.Text;

namespace CourseCatalog.Api.Services;

public static class UploadFolders
{
    public const string Banners = "banners";

    /// <summary>Public URL path of the banners folder (static files are mounted here and nowhere else).</summary>
    public const string BannersUrlPath = "/uploads/banners";

    /// <summary>Post files. Never served statically: downloads go through the controller.</summary>
    public const string Posts = "posts";

    public const string Avatars = "avatars";
    public const string AvatarsUrlPath = "/uploads/avatars";
}

/// <summary>Thrown when the disk could not be read or written. The message is fixed and never contains a path.</summary>
public sealed class UploadStorageException(string message, Exception? inner = null) : Exception(message, inner);

/// <summary>Result of CheckAsync: either the detected file type (with our content type and kind) or a message for the user.</summary>
public sealed record UploadCheck(UploadFileType? Type, string? Error)
{
    /// <summary>Extension to save with (with dot), or null when the check failed.</summary>
    public string? Extension => Type?.Extension;
}

/// <summary>
/// The files written for one request. If the database step fails, Abort deletes every one of them;
/// when the rows are saved, Complete keeps them.
/// </summary>
public sealed class UploadBatch
{
    private readonly UploadService _service;
    private readonly List<string> _written = [];
    private bool _completed;

    internal UploadBatch(UploadService service, string folder)
    {
        _service = service;
        Folder = folder;
    }

    public string Folder { get; }

    /// <summary>Stored names of the files written so far.</summary>
    public IReadOnlyList<string> Written => _written;

    public async Task<string> SaveAsync(IFormFile file, string extension, CancellationToken ct)
    {
        var storedName = await _service.SaveAsync(file, extension, Folder, ct);
        _written.Add(storedName);
        return storedName;
    }

    /// <summary>Best-effort delete of every file written. Does nothing after Complete.</summary>
    public void Abort()
    {
        if (_completed) return;
        foreach (var name in _written) _service.TryDelete(Folder, name);
        _written.Clear();
    }

    /// <summary>The rows are saved: the files stay.</summary>
    public void Complete() => _completed = true;
}

/// <summary>Checks and stores uploaded files under backend/CourseCatalog.Api/uploads/&lt;folder&gt;.</summary>
public sealed class UploadService
{
    private const int MaxDisplayNameLength = 200;

    private readonly string _root;
    private readonly ILogger<UploadService> _logger;

    public UploadService(IWebHostEnvironment env, IConfiguration config, ILogger<UploadService> logger)
    {
        // Uploads:Root moves the files outside the deployed folder; a relative value starts at the content root.
        var root = config["Uploads:Root"];
        _root = Path.GetFullPath(string.IsNullOrWhiteSpace(root) ? "uploads" : root, env.ContentRootPath);
        _logger = logger;
    }

    public string FolderPath(string folder) => Path.Combine(_root, folder);

    public void EnsureFolder(string folder)
    {
        try
        {
            Directory.CreateDirectory(FolderPath(folder));
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            _logger.LogError(ex, "Could not create the {Folder} upload folder.", folder);
            throw new UploadStorageException("The upload folder could not be created.", ex);
        }
    }

    /// <summary>Starts a batch for several files in one folder, so they can be removed together if the database step fails.</summary>
    public UploadBatch BeginBatch(string folder) => new(this, folder);

    /// <summary>
    /// Size, extension and signature checks. The client's content type is never read.
    /// The extension picks the type; the file's own bytes must then match that type
    /// (its signature, and for ZIP-based and text types a look inside). Returns the type, which carries
    /// the extension to save with and our own content type and kind.
    /// </summary>
    public async Task<UploadCheck> CheckAsync(IFormFile file, UploadRules rules, CancellationToken ct)
    {
        if (file.Length == 0) return new UploadCheck(null, "The file is empty.");
        if (file.Length > rules.MaxBytes) return new UploadCheck(null, rules.TooLargeMessage);

        var clientExtension = Path.GetExtension(file.FileName ?? string.Empty).ToLowerInvariant();
        var type = rules.Types.FirstOrDefault(t => t.ClientExtensions.Contains(clientExtension));
        if (type is null) return new UploadCheck(null, rules.WrongTypeMessage);

        try
        {
            var header = new byte[rules.HeaderLength];
            int read;
            await using (var stream = file.OpenReadStream())
            {
                read = await stream.ReadAtLeastAsync(header, header.Length, throwOnEndOfStream: false, ct);
            }

            if (read < header.Length) Array.Resize(ref header, read);
            if (!type.Matches(header)) return new UploadCheck(null, rules.WrongTypeMessage);

            if (type.Verify is not null)
            {
                await using var whole = file.OpenReadStream();
                if (!await type.Verify(whole, ct)) return new UploadCheck(null, rules.WrongTypeMessage);
            }
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            _logger.LogError(ex, "Could not read an uploaded file.");
            throw new UploadStorageException("The file could not be read.", ex);
        }

        return new UploadCheck(type, null);
    }

    /// <summary>Writes the file as &lt;guid&gt;&lt;extension&gt; and returns that stored name. The client's file name is never used.</summary>
    public async Task<string> SaveAsync(IFormFile file, string extension, string folder, CancellationToken ct)
    {
        var storedName = Guid.NewGuid() + extension;
        var path = Path.Combine(FolderPath(folder), storedName);

        try
        {
            await using var target = new FileStream(
                path, FileMode.CreateNew, FileAccess.Write, FileShare.None, 81920, useAsync: true);
            await using var source = file.OpenReadStream();
            await source.CopyToAsync(target, ct);
        }
        catch (OperationCanceledException)
        {
            TryDelete(folder, storedName);
            throw;
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            TryDelete(folder, storedName);
            _logger.LogError(ex, "Could not write an upload to the {Folder} folder.", folder);
            throw new UploadStorageException("The file could not be saved.", ex);
        }

        return storedName;
    }

    /// <summary>
    /// Best-effort delete. Returns false (and logs the stored name only) when the file could not be removed.
    /// A missing file counts as deleted. Only a bare file name is accepted.
    /// </summary>
    public bool TryDelete(string folder, string? storedName)
    {
        if (string.IsNullOrEmpty(storedName)) return true;

        if (storedName != Path.GetFileName(storedName))
        {
            _logger.LogWarning("Refused to delete {StoredName}: not a bare file name.", storedName);
            return false;
        }

        try
        {
            File.Delete(Path.Combine(FolderPath(folder), storedName));
            return true;
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            _logger.LogWarning(
                "Could not delete upload {StoredName} from {Folder} ({ErrorType}).",
                storedName, folder, ex.GetType().Name);
            return false;
        }
    }

    /// <summary>
    /// Cleans a client file name for display only: drops any folder part, control and invisible formatting
    /// characters (such as the right-to-left override), trims, and cuts to 200 characters keeping the extension.
    /// Never used as a path.
    /// </summary>
    public static string CleanDisplayName(string? raw)
    {
        var name = (raw ?? string.Empty).Replace('\\', '/');
        name = name[(name.LastIndexOf('/') + 1)..];

        var sb = new StringBuilder(name.Length);
        foreach (var ch in name)
        {
            var category = CharUnicodeInfo.GetUnicodeCategory(ch);
            if (category is UnicodeCategory.Control or UnicodeCategory.Format) continue;
            sb.Append(ch);
        }

        var cleaned = sb.ToString().Trim();
        if (cleaned.Length == 0) return "file";
        if (cleaned.Length <= MaxDisplayNameLength) return cleaned;

        var extension = Path.GetExtension(cleaned);
        if (extension.Length > 20) extension = string.Empty;

        var stem = extension.Length > 0 ? cleaned[..^extension.Length] : cleaned;
        var keep = MaxDisplayNameLength - extension.Length;
        if (stem.Length > keep) stem = stem[..keep];
        if (stem.Length > 0 && char.IsHighSurrogate(stem[^1])) stem = stem[..^1];

        return stem + extension;
    }
}
