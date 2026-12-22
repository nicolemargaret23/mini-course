using System.Security.Cryptography;
using Microsoft.AspNetCore.DataProtection;

namespace CourseCatalog.Api.Services;

/// <summary>
/// Mints and validates short-lived signed download tokens tied to one course, post and file.
/// Tokens are valid for 5 minutes and never logged.
/// </summary>
public sealed class PostFileLinkService(IDataProtectionProvider dataProtectionProvider)
{
    private const string Purpose = "CourseCatalog.PostFileLink.v1";
    private static readonly TimeSpan Lifetime = TimeSpan.FromMinutes(5);

    private readonly ITimeLimitedDataProtector _protector =
        dataProtectionProvider.CreateProtector(Purpose).ToTimeLimitedDataProtector();

    public string CreateToken(int courseId, int postId, Guid fileId) =>
        _protector.Protect($"{courseId}|{postId}|{fileId}", Lifetime);

    public bool ValidateToken(string? token, int courseId, int postId, Guid fileId)
    {
        if (string.IsNullOrWhiteSpace(token)) return false;

        try
        {
            var payload = _protector.Unprotect(token);
            return payload == $"{courseId}|{postId}|{fileId}";
        }
        catch (CryptographicException)
        {
            return false;
        }
    }
}
