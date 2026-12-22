namespace CourseCatalog.Api.Dtos;

/// <summary>
/// The multipart form of POST /api/courses/{courseId}/posts. Everything is nullable on purpose: the rules
/// (and their messages) are checked in PostsController, after the course lookup, so a missing course is 404 first.
/// </summary>
public sealed class PostCreateFormDto
{
    private string? _title;

    /// <summary>Trimmed on binding. 3 to 100 characters.</summary>
    public string? Title
    {
        get => _title;
        set => _title = value?.Trim();
    }

    /// <summary>Optional text, up to 2000 characters. Plain text, never HTML.</summary>
    public string? Body { get; set; }

    /// <summary>Optional. Must be a topic of the same course.</summary>
    public int? TopicId { get; set; }

    /// <summary>Optional. One text field holding JSON, for example [{"url":"https://example.com","label":"Notes"}].</summary>
    public string? Links { get; set; }

    /// <summary>Zero to five files (the form field is called "files").</summary>
    public List<IFormFile>? Files { get; set; }
}
