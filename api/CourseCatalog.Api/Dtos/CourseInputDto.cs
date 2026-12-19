using System.ComponentModel.DataAnnotations;

namespace CourseCatalog.Api.Dtos;

public sealed class CourseInputDto
{
    private string _title = string.Empty;

    // Trimmed on binding, so validation always sees the trimmed value.
    [Required]
    [StringLength(100, MinimumLength = 3)]
    public string Title
    {
        get => _title;
        set => _title = value?.Trim() ?? string.Empty;
    }

    [StringLength(500)]
    public string? Description { get; set; }
}
