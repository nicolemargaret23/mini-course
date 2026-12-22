using CourseCatalog.Api.Data;
using CourseCatalog.Api.Models;
using CourseCatalog.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace CourseCatalog.Api.Controllers;

public record ProfileDto(string Email, string? DisplayName, string? Avatar, string? AvatarUrl);
public record ProfileInputDto(string? DisplayName, string? Avatar);
public record DeleteAccountDto(string? Password);

[ApiController]
[Authorize]
[Route("api/profile")]
public class ProfileController(
    AppDbContext db, UserManager<IdentityUser> users, UploadService uploads, CourseDeletionService courses) : ControllerBase
{
    private static readonly string[] Presets =
        ["cupcake", "icecream", "unicorn", "strawberry", "books", "star", "ribbon", "cloud"];

    [HttpGet]
    public async Task<ActionResult<ProfileDto>> Get()
    {
        var user = await users.GetUserAsync(User);
        if (user is null) return Unauthorized();
        return ToDto(user, await db.UserProfiles.FindAsync(user.Id));
    }

    [HttpPut]
    public async Task<ActionResult<ProfileDto>> Put(ProfileInputDto input)
    {
        var user = await users.GetUserAsync(User);
        if (user is null) return Unauthorized();

        var name = input.DisplayName?.Trim();
        if (name is { Length: > 40 }) return Problem400("displayName", "Name must be 40 characters or fewer.");
        if (input.Avatar is not null && !Presets.Contains(input.Avatar)) return Problem400("avatar", "Unknown avatar.");

        var profile = await FindOrAddAsync(user.Id);
        profile.DisplayName = string.IsNullOrEmpty(name) ? null : name;
        string? oldFile = null;
        if (input.Avatar is not null)
        {
            oldFile = profile.AvatarFile;
            profile.Avatar = input.Avatar;
            profile.AvatarFile = null;
        }
        await db.SaveChangesAsync();
        uploads.TryDelete(UploadFolders.Avatars, oldFile);
        return ToDto(user, profile);
    }

    [HttpPut("avatar")]
    public async Task<ActionResult<ProfileDto>> Upload([FromForm(Name = "file")] IFormFile? file, CancellationToken ct)
    {
        var user = await users.GetUserAsync(User);
        if (user is null) return Unauthorized();
        if (file is null) return Problem400("file", UploadRules.Banner.WrongTypeMessage);

        string newName;
        try
        {
            var check = await uploads.CheckAsync(file, UploadRules.Banner, ct);
            if (check.Error is not null) return Problem400("file", check.Error);
            newName = await uploads.SaveAsync(file, check.Extension!, UploadFolders.Avatars, ct);
        }
        catch (UploadStorageException)
        {
            return Problem(title: "Upload failed", statusCode: 500);
        }

        var profile = await FindOrAddAsync(user.Id);
        var oldFile = profile.AvatarFile;
        profile.Avatar = null;
        profile.AvatarFile = newName;
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch
        {
            uploads.TryDelete(UploadFolders.Avatars, newName);
            throw;
        }
        uploads.TryDelete(UploadFolders.Avatars, oldFile);
        return ToDto(user, profile);
    }

    [HttpPost("delete")]
    public async Task<IActionResult> Delete(DeleteAccountDto input)
    {
        var user = await users.GetUserAsync(User);
        if (user is null) return Unauthorized();
        if (!await users.CheckPasswordAsync(user, input.Password ?? ""))
            return Problem400("password", "Wrong password.");

        var profile = await db.UserProfiles.FindAsync(user.Id);
        if (!await courses.DeleteAllForOwnerAsync(user.Id)
            || !uploads.TryDelete(UploadFolders.Avatars, profile?.AvatarFile))
        {
            return Problem(title: "Could not delete the account. Try again.", statusCode: 500);
        }

        var result = await users.DeleteAsync(user);
        return result.Succeeded ? NoContent() : Problem(title: "Could not delete the account. Try again.", statusCode: 500);
    }

    private async Task<UserProfile> FindOrAddAsync(string userId)
    {
        var profile = await db.UserProfiles.FindAsync(userId);
        if (profile is null) db.UserProfiles.Add(profile = new UserProfile { UserId = userId });
        return profile;
    }

    private ActionResult Problem400(string field, string message)
    {
        ModelState.AddModelError(field, message);
        return ValidationProblem(ModelState);
    }

    private static ProfileDto ToDto(IdentityUser user, UserProfile? p) => new(
        user.Email ?? "", p?.DisplayName, p?.Avatar,
        p?.AvatarFile is null ? null : $"{UploadFolders.AvatarsUrlPath}/{p.AvatarFile}");
}
