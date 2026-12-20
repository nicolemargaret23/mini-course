using System.ComponentModel.DataAnnotations;

namespace CourseCatalog.Api.Models;

/// <summary>A folder-like group of posts inside one course. Name is unique per course, ignoring case.</summary>
public class Topic
{
    public int Id { get; set; }

    public int CourseId { get; set; }
    public Course Course { get; set; } = null!;

    // Trimmed by the API, 2 to 60 characters.
    [Required]
    [MaxLength(60)]
    public string Name { get; set; } = string.Empty;

    public List<Post> Posts { get; set; } = [];
}
