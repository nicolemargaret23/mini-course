using System.IO.Compression;
using System.Text;

namespace CourseCatalog.Api.Services;

/// <summary>
/// One allowed file type: the extension it is saved with, the client extensions that may claim it, its signature test,
/// our own content type and kind (never the client's), and an optional deeper check of the whole file.
/// </summary>
public sealed record UploadFileType(
    string Extension,
    IReadOnlyList<string> ClientExtensions,
    Func<byte[], bool> Matches,
    string ContentType,
    string Kind,
    Func<Stream, CancellationToken, Task<bool>>? Verify = null);

/// <summary>Limits for one post upload request. The per-file limit lives in UploadRules.Post.</summary>
public static class PostUploadLimits
{
    public const int MaxFiles = 5;
    public const long MaxTotalBytes = 100L * 1024 * 1024;
}

/// <summary>What one upload endpoint accepts. Banners and posts each have their own rules and share UploadService.</summary>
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
    private static readonly byte[] PdfTag = "%PDF-"u8.ToArray();
    private static readonly byte[] FtypTag = "ftyp"u8.ToArray();
    private static readonly byte[] EbmlTag = [0x1A, 0x45, 0xDF, 0xA3];
    private static readonly byte[] ZipTag = [0x50, 0x4B, 0x03, 0x04];

    private const int MaxZipEntries = 5000;

    private static bool At(byte[] h, int offset, byte[] tag) =>
        h.Length >= offset + tag.Length && h.AsSpan(offset, tag.Length).SequenceEqual(tag);

    private static bool IsPng(byte[] h) => At(h, 0, PngSignature);
    private static bool IsJpeg(byte[] h) => h.Length >= 3 && h[0] == 0xFF && h[1] == 0xD8 && h[2] == 0xFF;
    private static bool IsWebp(byte[] h) => At(h, 0, RiffTag) && At(h, 8, WebpTag);

    /// <summary>Course banner photos: PNG, JPEG, WebP, at most 2 MB. No SVG.</summary>
    public static readonly UploadRules Banner = new(
        MaxBytes: 2 * 1024 * 1024,
        HeaderLength: 12,
        Types:
        [
            new UploadFileType(".png", [".png"], IsPng, "image/png", "image"),
            new UploadFileType(".jpg", [".jpg", ".jpeg"], IsJpeg, "image/jpeg", "image"),
            new UploadFileType(".webp", [".webp"], IsWebp, "image/webp", "image"),
        ],
        TooLargeMessage: "Photo must be 2 MB or smaller.",
        WrongTypeMessage: "Use a PNG, JPEG or WebP image.");

    /// <summary>
    /// Post files: PDF, MP4, WebM, PNG, JPEG, WebP, DOCX, PPTX, XLSX, TXT, at most 50 MB each.
    /// No HTML, SVG, scripts, programs or ZIP. The count and total limits are in PostUploadLimits.
    /// </summary>
    public static readonly UploadRules Post = new(
        MaxBytes: 50L * 1024 * 1024,
        HeaderLength: 12,
        Types:
        [
            new UploadFileType(".pdf", [".pdf"], h => At(h, 0, PdfTag), "application/pdf", "pdf"),
            new UploadFileType(".mp4", [".mp4"], h => At(h, 4, FtypTag), "video/mp4", "video"),
            new UploadFileType(".webm", [".webm"], h => At(h, 0, EbmlTag), "video/webm", "video"),
            new UploadFileType(".png", [".png"], IsPng, "image/png", "image"),
            new UploadFileType(".jpg", [".jpg", ".jpeg"], IsJpeg, "image/jpeg", "image"),
            new UploadFileType(".webp", [".webp"], IsWebp, "image/webp", "image"),
            new UploadFileType(".docx", [".docx"], h => At(h, 0, ZipTag),
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "document",
                OfficeContainer("word/")),
            new UploadFileType(".pptx", [".pptx"], h => At(h, 0, ZipTag),
                "application/vnd.openxmlformats-officedocument.presentationml.presentation", "document",
                OfficeContainer("ppt/")),
            new UploadFileType(".xlsx", [".xlsx"], h => At(h, 0, ZipTag),
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "document",
                OfficeContainer("xl/")),
            new UploadFileType(".txt", [".txt"], _ => true, "text/plain", "text", IsPlainUtf8Async),
        ],
        TooLargeMessage: "File must be 50 MB or smaller.",
        WrongTypeMessage: "Use a PDF, MP4, WebM, PNG, JPEG, WebP, DOCX, PPTX, XLSX or TXT file.");

    /// <summary>The kind (pdf, video, image, document, text) for a content type from our own map. Unknown types count as document.</summary>
    public static string KindOf(string contentType) =>
        Post.Types.FirstOrDefault(t => t.ContentType == contentType)?.Kind ?? "document";

    // DOCX, PPTX and XLSX are ZIP files, so the first bytes cannot tell them apart. Open the ZIP's list of entries
    // (nothing is unpacked) and require [Content_Types].xml plus a folder that belongs to the extension.
    private static Func<Stream, CancellationToken, Task<bool>> OfficeContainer(string folderPrefix) =>
        (stream, _) =>
        {
            try
            {
                using var zip = new ZipArchive(stream, ZipArchiveMode.Read, leaveOpen: true);
                if (zip.Entries.Count is 0 or > MaxZipEntries) return Task.FromResult(false);

                var hasContentTypes = false;
                var hasFolder = false;
                foreach (var entry in zip.Entries)
                {
                    if (entry.FullName == "[Content_Types].xml") hasContentTypes = true;
                    else if (entry.FullName.StartsWith(folderPrefix, StringComparison.Ordinal)) hasFolder = true;
                }

                return Task.FromResult(hasContentTypes && hasFolder);
            }
            catch (InvalidDataException)
            {
                return Task.FromResult(false);
            }
        };

    // TXT: the whole file must be valid UTF-8 and contain no zero bytes. A stateful decoder handles
    // characters that are split across two reads.
    private static async Task<bool> IsPlainUtf8Async(Stream stream, CancellationToken ct)
    {
        var utf8 = new UTF8Encoding(encoderShouldEmitUTF8Identifier: false, throwOnInvalidBytes: true);
        var decoder = utf8.GetDecoder();
        var buffer = new byte[81920];
        var chars = new char[utf8.GetMaxCharCount(buffer.Length)];

        try
        {
            int read;
            while ((read = await stream.ReadAsync(buffer, ct)) > 0)
            {
                if (buffer.AsSpan(0, read).IndexOf((byte)0) >= 0) return false;
                decoder.GetChars(buffer.AsSpan(0, read), chars, flush: false);
            }

            // Flush: a file that ends in the middle of a character is not valid UTF-8.
            decoder.GetChars(ReadOnlySpan<byte>.Empty, chars, flush: true);
            return true;
        }
        catch (DecoderFallbackException)
        {
            return false;
        }
    }
}
