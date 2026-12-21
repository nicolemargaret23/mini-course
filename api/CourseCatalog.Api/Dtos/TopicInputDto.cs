namespace CourseCatalog.Api.Dtos;

/// <summary>
/// Body of POST and PUT /api/courses/{courseId}/topics. The name is trimmed on binding (a missing name becomes empty);
/// the length and duplicate rules are checked in TopicsController so every error comes back under the field "name".
/// </summary>
public sealed class TopicInputDto
{
    private string _name = string.Empty;

    public string Name
    {
        get => _name;
        set => _name = value?.Trim() ?? string.Empty;
    }
}
