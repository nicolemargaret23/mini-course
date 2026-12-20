using System.ComponentModel.DataAnnotations;
using CourseCatalog.Api.Models;

namespace CourseCatalog.Api.Dtos;

public sealed class CourseInputDto : IValidatableObject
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

    // Null or one of lilac, blush, sage, sand, sky, butter. PUT is a full replace, so null clears it.
    public string? BannerColor { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (!BannerColors.IsValid(BannerColor))
        {
            yield return new ValidationResult(
                "Banner colour must be one of: lilac, blush, sage, sand, sky, butter.",
                [nameof(BannerColor)]);
        }
    }
}
