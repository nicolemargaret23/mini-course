using CourseCatalog.Api.Dtos;

namespace CourseCatalog.Api.Services;

/// <summary>A link that passed every rule. Url is the trimmed text as the person typed it. Host comes from the parsed URL.</summary>
public sealed record ValidLink(string Url, string? Label, string Host);

/// <summary>
/// The link rules for one post. Pure code: no database, no network. The server never opens, fetches or resolves a link.
/// Only absolute http and https URLs are accepted, so javascript:, data:, file:, ftp: and the like fail the same check.
/// Every message names the link ("Link 3 (https://exa...)") so the person can find it.
/// </summary>
public static class PostLinkValidator
{
    public const int MaxLinks = 5;
    public const int MaxUrlLength = 2000;
    public const int MaxLabelLength = 100;
    private const int ShownUrlLength = 60;

    public static (List<ValidLink> Links, List<string> Errors) Validate(IReadOnlyList<LinkInputDto?>? input)
    {
        var links = new List<ValidLink>();
        var errors = new List<string>();
        if (input is null || input.Count == 0) return (links, errors);

        if (input.Count > MaxLinks)
        {
            errors.Add($"A post can have up to {MaxLinks} links.");
            return (links, errors);
        }

        var seen = new HashSet<string>(StringComparer.Ordinal);
        for (var i = 0; i < input.Count; i++)
        {
            var url = input[i]?.Url?.Trim() ?? string.Empty;
            var who = Describe(i + 1, url);

            if (url.Length == 0)
            {
                errors.Add($"{who}: URL is required.");
                continue;
            }

            if (url.Length > MaxUrlLength)
            {
                errors.Add($"{who}: URL must be {MaxUrlLength} characters or fewer.");
                continue;
            }

            if (url.Any(c => char.IsControl(c) || char.IsWhiteSpace(c)))
            {
                errors.Add($"{who}: URL must not contain spaces.");
                continue;
            }

            // Must literally start with http:// or https:// (not just parse): this refuses javascript:, data:, file:,
            // ftp:, mailto:, relative and protocol-relative links in one rule.
            if (!url.StartsWith("http://", StringComparison.OrdinalIgnoreCase)
                && !url.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
            {
                errors.Add($"{who}: Only http and https links are allowed.");
                continue;
            }

            if (!Uri.TryCreate(url, UriKind.Absolute, out var uri)
                || (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps)
                || uri.Host.Length == 0)
            {
                errors.Add($"{who}: URL is not valid.");
                continue;
            }

            // A user name or password in the address. Look at the raw text too: "https://@host" parses with empty user info.
            var start = url.IndexOf("://", StringComparison.Ordinal) + 3;
            var end = url.IndexOfAny(['/', '?', '#'], start);
            var authority = end < 0 ? url[start..] : url[start..end];
            if (uri.UserInfo.Length > 0 || authority.Contains('@'))
            {
                errors.Add($"{who}: Links with a user name or password are not allowed.");
                continue;
            }

            var label = input[i]?.Label?.Trim();
            if (string.IsNullOrEmpty(label)) label = null;
            if (label is not null && label.Length > MaxLabelLength)
            {
                errors.Add($"{who}: Label must be {MaxLabelLength} characters or fewer.");
                continue;
            }

            // Same address written two ways (host case, trailing slash) counts as a duplicate.
            if (!seen.Add(uri.AbsoluteUri))
            {
                errors.Add($"{who}: That link is already in this post.");
                continue;
            }

            links.Add(new ValidLink(url, label, uri.Host));
        }

        return (links, errors);
    }

    // "Link 3", or "Link 3 (https://exa...)" when there is text to show. Control characters are replaced so a
    // message can never carry a line break.
    private static string Describe(int number, string url)
    {
        if (url.Length == 0) return $"Link {number}";

        var shown = new string(url.Take(ShownUrlLength).Select(c => char.IsControl(c) ? '?' : c).ToArray());
        if (url.Length > ShownUrlLength) shown += "...";
        return $"Link {number} ({shown})";
    }
}
