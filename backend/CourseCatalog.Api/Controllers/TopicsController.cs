using CourseCatalog.Api.Data;
using CourseCatalog.Api.Dtos;
using CourseCatalog.Api.Models;
using CourseCatalog.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace CourseCatalog.Api.Controllers;

/// <summary>
/// Topics organise a course's posts. Check order for every endpoint: course (404), then topic (404), then the name (400).
/// A course that is being deleted (DeletedAt set) or not owned by the caller counts as not found.
/// </summary>
[ApiController]
[Authorize]
[Route("api/courses/{courseId:int}/topics")]
public class TopicsController(AppDbContext db, CourseAccessService access) : ControllerBase
{
    private const string NameRequired = "Name is required.";
    private const string NameLength = "Name must be 2 to 60 characters.";
    private const string NameDuplicate = "A topic with that name already exists.";

    [HttpGet]
    [ProducesResponseType<List<TopicDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<List<TopicDto>>> GetAll(int courseId, CancellationToken ct)
    {
        var ownerId = CourseAccessService.GetUserId(User);
        if (ownerId is null) return Unauthorized();

        if (!await access.ExistsOwnedActiveAsync(courseId, ownerId, ct)) return CourseNotFound(courseId);

        // A to Z by name (the column is case-insensitive).
        var topics = await db.Topics
            .AsNoTracking()
            .Where(t => t.CourseId == courseId)
            .OrderBy(t => t.Name)
            .Select(t => new TopicDto(t.Id, t.Name, t.Posts.Count))
            .ToListAsync(ct);

        return topics;
    }

    [HttpPost]
    [ProducesResponseType<TopicDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TopicDto>> Create(int courseId, TopicInputDto input, CancellationToken ct)
    {
        var ownerId = CourseAccessService.GetUserId(User);
        if (ownerId is null) return Unauthorized();

        if (!await access.ExistsOwnedActiveAsync(courseId, ownerId, ct)) return CourseNotFound(courseId);

        var error = await CheckNameAsync(courseId, 0, input.Name, ct);
        if (error is not null) return NameProblem(error);

        var topic = new Topic { CourseId = courseId, Name = input.Name };
        db.Topics.Add(topic);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (IsUniqueViolation(ex))
        {
            // Someone added the same name between the check and the save.
            return NameProblem(NameDuplicate);
        }

        // There is no GET for one topic; the Location is the topic's own URL (PUT and DELETE work on it).
        return Created($"/api/courses/{courseId}/topics/{topic.Id}", new TopicDto(topic.Id, topic.Name, 0));
    }

    [HttpPut("{topicId:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Rename(int courseId, int topicId, TopicInputDto input, CancellationToken ct)
    {
        var ownerId = CourseAccessService.GetUserId(User);
        if (ownerId is null) return Unauthorized();

        if (!await access.ExistsOwnedActiveAsync(courseId, ownerId, ct)) return CourseNotFound(courseId);

        var topic = await db.Topics.FirstOrDefaultAsync(t => t.Id == topicId && t.CourseId == courseId, ct);
        if (topic is null) return TopicNotFound(courseId, topicId);

        // The topic's own name does not count as a duplicate, so "Week One" can become "week one".
        var error = await CheckNameAsync(courseId, topicId, input.Name, ct);
        if (error is not null) return NameProblem(error);

        topic.Name = input.Name;
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (IsUniqueViolation(ex))
        {
            return NameProblem(NameDuplicate);
        }

        return NoContent();
    }

    /// <summary>Deletes the topic. Its posts are kept and move to "No topic" (TopicId becomes null).</summary>
    [HttpDelete("{topicId:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int courseId, int topicId, CancellationToken ct)
    {
        var ownerId = CourseAccessService.GetUserId(User);
        if (ownerId is null) return Unauthorized();

        if (!await access.ExistsOwnedActiveAsync(courseId, ownerId, ct)) return CourseNotFound(courseId);

        var exists = await db.Topics.AnyAsync(t => t.Id == topicId && t.CourseId == courseId, ct);
        if (!exists) return TopicNotFound(courseId, topicId);

        // The database foreign key is NO ACTION, so the posts are released first. Both steps or neither.
        await using var transaction = await db.Database.BeginTransactionAsync(ct);

        await db.Posts
            .Where(p => p.TopicId == topicId)
            .ExecuteUpdateAsync(s => s.SetProperty(p => p.TopicId, (int?)null), ct);

        var removed = await db.Topics
            .Where(t => t.Id == topicId && t.CourseId == courseId)
            .ExecuteDeleteAsync(ct);

        await transaction.CommitAsync(ct);

        // 0 rows means someone else deleted the topic a moment ago.
        if (removed == 0) return TopicNotFound(courseId, topicId);

        return NoContent();
    }

    /// <summary>
    /// The name rules, in order: required, 2 to 60 characters, not used by another topic of this course (ignoring case).
    /// exceptTopicId is the topic being renamed (0 for a new topic). Returns the message, or null when the name is fine.
    /// </summary>
    private async Task<string?> CheckNameAsync(int courseId, int exceptTopicId, string name, CancellationToken ct)
    {
        if (name.Length == 0) return NameRequired;
        if (name.Length is < 2 or > 60) return NameLength;

        var taken = await db.Topics.AnyAsync(
            t => t.CourseId == courseId && t.Id != exceptTopicId && t.Name == name, ct);
        return taken ? NameDuplicate : null;
    }

    // SQL Server error 2601 (unique index) or 2627 (unique constraint).
    private static bool IsUniqueViolation(DbUpdateException ex) =>
        ex.InnerException is SqlException { Number: 2601 or 2627 };

    // 400 with the message under the field "name", the same shape as the automatic validation errors.
    private ActionResult NameProblem(string message)
    {
        ModelState.AddModelError("name", message);
        return ValidationProblem(ModelState);
    }

    private ObjectResult CourseNotFound(int courseId) =>
        Problem(
            statusCode: StatusCodes.Status404NotFound,
            title: "Course not found",
            detail: $"No course with id {courseId} exists.");

    private ObjectResult TopicNotFound(int courseId, int topicId) =>
        Problem(
            statusCode: StatusCodes.Status404NotFound,
            title: "Topic not found",
            detail: $"No topic with id {topicId} exists in course {courseId}.");
}
