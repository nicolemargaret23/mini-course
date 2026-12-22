namespace CourseCatalog.Api.Dtos;

/// <summary>One file on a post. Url is the download path under /api. Kind is pdf, video, image, document or text.</summary>
public sealed record PostFileDto(Guid Id, string Name, long SizeBytes, string Kind, string ContentType, string Url);

/// <summary>One link on a post. Host is the link's host name, worked out by the server for display.</summary>
public sealed record PostLinkDto(int Id, string Url, string? Label, string Host);

public sealed record PostDto(
    int Id,
    int CourseId,
    int? TopicId,
    string Title,
    string? Body,
    DateTime CreatedAt,
    List<PostFileDto> Files,
    List<PostLinkDto> Links);

/// <summary>Short-lived signed download link for one post file.</summary>
public sealed record PostFileLinkDto(string Url);
