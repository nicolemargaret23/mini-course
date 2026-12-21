namespace CourseCatalog.Api.Dtos;

/// <summary>One link as sent by the client (in the POST links field, or in PUT).</summary>
public sealed class LinkInputDto
{
    public string? Url { get; set; }
    public string? Label { get; set; }
}

/// <summary>
/// Body of PUT /api/courses/{courseId}/posts/{postId}. A full replace: the title, text, topic and the
/// whole set of links are set to what is sent, so leaving Links out removes every link. Files are not changed here.
/// </summary>
public sealed class PostUpdateDto
{
    private string? _title;

    public string? Title
    {
        get => _title;
        set => _title = value?.Trim();
    }

    public string? Body { get; set; }

    public int? TopicId { get; set; }

    public List<LinkInputDto?>? Links { get; set; }
}
