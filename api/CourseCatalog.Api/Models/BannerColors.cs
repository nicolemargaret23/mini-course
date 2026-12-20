namespace CourseCatalog.Api.Models;

public static class BannerColors
{
    public static readonly IReadOnlySet<string> All = new HashSet<string>(StringComparer.Ordinal)
    {
        "lilac", "blush", "sage", "sand", "sky", "butter",
    };

    /// <summary>True for null or one of the six names. Exact match, no trimming, case-sensitive.</summary>
    public static bool IsValid(string? value) => value is null || All.Contains(value);
}
