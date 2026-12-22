using System.ComponentModel.DataAnnotations;

namespace CourseCatalog.Api.Models;

public class PostFile
{
    // Assigned by the code (Guid.NewGuid()), never by the database.
    public Guid Id { get; set; }

    public int PostId { get; set; }
    public Post Post { get; set; } = null!;

    // What the user called the file. Display only, cleaned. Never used as a path.
    [Required]
    [MaxLength(200)]
    public string OriginalName { get; set; } = string.Empty;

    // <guid><extension> inside uploads/posts. Never sent to clients.
    [Required]
    [MaxLength(100)]
    public string StoredName { get; set; } = string.Empty;

    // From our own map in UploadRules, never from the client. The kind (pdf, video, ...) is worked out from it.
    [Required]
    [MaxLength(100)]
    public string ContentType { get; set; } = string.Empty;

    public long SizeBytes { get; set; }
}
