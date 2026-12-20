using System.ComponentModel.DataAnnotations;

namespace CourseCatalog.Api.Models;

public class Course
{
    public int Id { get; set; }

    [Required]
    [MaxLength(100)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? Description { get; set; }

    // One of BannerColors.All, or null.
    [MaxLength(20)]
    public string? BannerColor { get; set; }

    // Stored file name only (<guid>.<ext>) inside uploads/banners. Never sent to clients.
    [MaxLength(100)]
    public string? BannerImagePath { get; set; }
}
