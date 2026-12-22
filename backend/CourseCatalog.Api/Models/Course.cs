using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Identity;

namespace CourseCatalog.Api.Models;

public class Course
{
    public int Id { get; set; }

    [Required]
    public string OwnerId { get; set; } = string.Empty;

    public IdentityUser? Owner { get; set; }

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

    // UTC time the course was deleted, or null. A course with a value here is hidden from every endpoint
    // while its files are removed; CourseDeletionService then deletes the row (or finishes it at the next start).
    public DateTime? DeletedAt { get; set; }
}
