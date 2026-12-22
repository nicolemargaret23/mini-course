using System.ComponentModel.DataAnnotations;

namespace CourseCatalog.Api.Models;

public class Post
{
    public int Id { get; set; }

    public int CourseId { get; set; }
    public Course Course { get; set; } = null!;

    // Null means "No topic".
    public int? TopicId { get; set; }
    public Topic? Topic { get; set; }

    // Trimmed by the API, 3 to 100 characters.
    [Required]
    [MaxLength(100)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(2000)]
    public string? Body { get; set; }

    // UTC, set by the server. AppDbContext marks it as UTC again when it is read back.
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public List<PostFile> Files { get; set; } = [];
    public List<PostLink> Links { get; set; } = [];
}
