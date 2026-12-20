namespace CourseCatalog.Api.Dtos;

public sealed record CourseDto(
    int Id,
    string Title,
    string? Description,
    string? BannerColor,
    string? BannerImageUrl);
