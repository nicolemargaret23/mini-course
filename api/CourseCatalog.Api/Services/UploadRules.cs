namespace CourseCatalog.Api.Services;

/// <summary>One allowed file type: its saved extension, the client extensions that may claim it, and its signature test.</summary>
public sealed record UploadFileType(
    string Extension,
    IReadOnlyList<string> ClientExtensions,
    Func<byte[], bool> Matches);

/// <summary>What one upload endpoint accepts. Stage 1c defines its own rules and reuses UploadService.</summary>
public sealed record UploadRules(
    long MaxBytes,
    int HeaderLength,
    IReadOnlyList<UploadFileType> Types,
    string TooLargeMessage,
    string WrongTypeMessage)
{
    private static readonly byte[] PngSignature = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
    private static readonly byte[] RiffTag = "RIFF"u8.ToArray();
    private static readonly byte[] WebpTag = "WEBP"u8.ToArray();

    /// <summary>Course banner photos: PNG, JPEG, WebP, at most 2 MB. No SVG.</summary>
    public static readonly UploadRules Banner = new(
        MaxBytes: 2 * 1024 * 1024,
        HeaderLength: 12,
        Types:
        [
            new UploadFileType(".png", [".png"],
                h => h.Length >= 8 && h.AsSpan(0, 8).SequenceEqual(PngSignature)),
            new UploadFileType(".jpg", [".jpg", ".jpeg"],
                h => h.Length >= 3 && h[0] == 0xFF && h[1] == 0xD8 && h[2] == 0xFF),
            new UploadFileType(".webp", [".webp"],
                h => h.Length >= 12
                     && h.AsSpan(0, 4).SequenceEqual(RiffTag)
                     && h.AsSpan(8, 4).SequenceEqual(WebpTag)),
        ],
        TooLargeMessage: "Photo must be 2 MB or smaller.",
        WrongTypeMessage: "Use a PNG, JPEG or WebP image.");
}
