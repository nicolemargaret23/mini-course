namespace CourseCatalog.Api.Models;

public class UserProfile
{
    public string UserId { get; set; } = "";
    public string? DisplayName { get; set; }
    public string? Avatar { get; set; }
    public string? AvatarFile { get; set; }
}
