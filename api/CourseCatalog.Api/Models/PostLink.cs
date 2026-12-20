using System.ComponentModel.DataAnnotations;

namespace CourseCatalog.Api.Models;

public class PostLink
{
    public int Id { get; set; }

    public int PostId { get; set; }
    public Post Post { get; set; } = null!;

    // Absolute http or https only (checked by the API). The server never fetches it.
    [Required]
    [MaxLength(2000)]
    public string Url { get; set; } = string.Empty;

    [MaxLength(100)]
    public string? Label { get; set; }
}
