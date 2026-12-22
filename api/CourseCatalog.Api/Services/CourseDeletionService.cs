using CourseCatalog.Api.Data;
using CourseCatalog.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace CourseCatalog.Api.Services;

/// <summary>
/// Deletes a course in three steps: hide it (DeletedAt), delete its files, delete its rows.
/// The course disappears from every endpoint at step 1. If a file or the row cannot be removed, the course stays
/// hidden and SweepAsync finishes the job the next time the API starts.
/// </summary>
public sealed class CourseDeletionService(AppDbContext db, UploadService uploads, ILogger<CourseDeletionService> logger)
{
    /// <summary>Returns false when there is no such (visible, owned) course. Once hidden, the answer is always true.</summary>
    public async Task<bool> DeleteAsync(int id, string ownerId, CancellationToken ct)
    {
        var course = await db.Courses.FirstOrDefaultAsync(
            c => c.Id == id && c.DeletedAt == null && c.OwnerId == ownerId, ct);
        if (course is null) return false;

        // 1. Hide. From here on no endpoint can see the course.
        course.DeletedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);

        // 2 and 3. Files, then rows. Not tied to the request, so a closed browser tab cannot stop it half way.
        await FinishAsync(course, CancellationToken.None);
        return true;
    }

    /// <summary>Removes every course of one owner, hidden ones too. False if any could not be fully removed.</summary>
    public async Task<bool> DeleteAllForOwnerAsync(string ownerId)
    {
        var owned = await db.Courses.Where(c => c.OwnerId == ownerId).ToListAsync();
        foreach (var course in owned) course.DeletedAt ??= DateTime.UtcNow;
        await db.SaveChangesAsync();

        var allGone = true;
        foreach (var course in owned)
        {
            if (!await FinishAsync(course, CancellationToken.None)) allGone = false;
        }
        return allGone;
    }

    /// <summary>
    /// Steps 2 and 3 for a hidden course: every post file, then the banner file, then the course row
    /// (the database removes its topics, posts, file rows and link rows). Returns true when the row is gone.
    /// Never throws for a storage or database problem; it logs and leaves the course hidden for the next sweep.
    /// </summary>
    public async Task<bool> FinishAsync(Course course, CancellationToken ct)
    {
        var courseId = course.Id;
        try
        {
            // Read the stored names now: the cascade removes the PostFiles rows that hold them.
            var postFiles = await db.PostFiles
                .Where(f => f.Post.CourseId == courseId)
                .Select(f => f.StoredName)
                .ToListAsync(ct);

            var allGone = true;
            foreach (var storedName in postFiles)
            {
                if (!uploads.TryDelete(UploadFolders.Posts, storedName)) allGone = false;
            }

            if (!uploads.TryDelete(UploadFolders.Banners, course.BannerImagePath)) allGone = false;

            if (!allGone)
            {
                logger.LogWarning(
                    "Course {CourseId} stays hidden: some of its files could not be deleted. It is retried at the next start.",
                    courseId);
                return false;
            }

            db.Courses.Remove(course);
            await db.SaveChangesAsync(ct);
            return true;
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            // Put the entity back so a failed delete is not retried by the next SaveChanges on this context.
            db.Entry(course).State = EntityState.Unchanged;
            logger.LogError(ex, "Could not finish deleting course {CourseId}. It stays hidden and is retried at the next start.", courseId);
            return false;
        }
    }

    /// <summary>Finishes every course that was hidden but not removed across all owners. Returns how many rows were removed.</summary>
    public async Task<int> SweepAsync(CancellationToken ct)
    {
        var hidden = await db.Courses.Where(c => c.DeletedAt != null).ToListAsync(ct);

        var finished = 0;
        foreach (var course in hidden)
        {
            if (await FinishAsync(course, ct)) finished++;
        }

        return finished;
    }
}
