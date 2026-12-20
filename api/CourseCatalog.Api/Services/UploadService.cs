namespace CourseCatalog.Api.Services;

public static class UploadFolders
{
    public const string Banners = "banners";

    /// <summary>Public URL path of the banners folder (static files are mounted here and nowhere else).</summary>
    public const string BannersUrlPath = "/uploads/banners";
}

/// <summary>Thrown when the disk could not be read or written. The message is fixed and never contains a path.</summary>
public sealed class UploadStorageException(string message, Exception? inner = null) : Exception(message, inner);

/// <summary>Result of CheckAsync: either the detected extension (with dot) or a message for the user.</summary>
public sealed record UploadCheck(string? Extension, string? Error);

/// <summary>Checks and stores uploaded files under api/CourseCatalog.Api/uploads/&lt;folder&gt;.</summary>
public sealed class UploadService
{
    private readonly string _root;
    private readonly ILogger<UploadService> _logger;

    public UploadService(IWebHostEnvironment env, ILogger<UploadService> logger)
    {
        _root = Path.Combine(env.ContentRootPath, "uploads");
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

    /// <summary>
    /// Size, extension and signature checks. The client's content type is never read.
    /// The extension and the detected signature must both be allowed and must agree.
    /// </summary>
    public async Task<UploadCheck> CheckAsync(IFormFile file, UploadRules rules, CancellationToken ct)
    {
        if (file.Length == 0) return new UploadCheck(null, "The file is empty.");
        if (file.Length > rules.MaxBytes) return new UploadCheck(null, rules.TooLargeMessage);

        var clientExtension = Path.GetExtension(file.FileName ?? string.Empty).ToLowerInvariant();
        var byExtension = rules.Types.FirstOrDefault(t => t.ClientExtensions.Contains(clientExtension));
        if (byExtension is null) return new UploadCheck(null, rules.WrongTypeMessage);

        var header = new byte[rules.HeaderLength];
        int read;
        try
        {
            await using var stream = file.OpenReadStream();
            read = await stream.ReadAtLeastAsync(header, header.Length, throwOnEndOfStream: false, ct);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            _logger.LogError(ex, "Could not read an uploaded file.");
            throw new UploadStorageException("The file could not be read.", ex);
        }

        if (read < header.Length) Array.Resize(ref header, read);

        var detected = rules.Types.FirstOrDefault(t => t.Matches(header));
        if (detected is null || detected.Extension != byExtension.Extension)
            return new UploadCheck(null, rules.WrongTypeMessage);

        return new UploadCheck(detected.Extension, null);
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
}
