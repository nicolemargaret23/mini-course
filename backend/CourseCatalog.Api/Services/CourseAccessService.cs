using System.Security.Claims;
using CourseCatalog.Api.Data;
using CourseCatalog.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace CourseCatalog.Api.Services;

/// <summary>
/// Shared owner-aware course lookup: an active course (DeletedAt is null) owned by the caller.
/// </summary>
public sealed class CourseAccessService(AppDbContext db)
{
    public static string? GetUserId(ClaimsPrincipal user) =>
        user.FindFirstValue(ClaimTypes.NameIdentifier);

    public Task<Course?> FindOwnedActiveAsync(int courseId, string ownerId, CancellationToken ct, bool asNoTracking = false)
    {
        IQueryable<Course> query = db.Courses;
        if (asNoTracking) query = query.AsNoTracking();

        return query.FirstOrDefaultAsync(
            c => c.Id == courseId && c.DeletedAt == null && c.OwnerId == ownerId, ct);
    }

    public Task<bool> ExistsOwnedActiveAsync(int courseId, string ownerId, CancellationToken ct) =>
        db.Courses.AnyAsync(c => c.Id == courseId && c.DeletedAt == null && c.OwnerId == ownerId, ct);
}
