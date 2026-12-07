using Microsoft.AspNetCore.Identity;

namespace WealthPath.Infrastructure.Identity;

/// <summary>
/// Represents an authenticated WealthPath user whose account
/// credentials and security metadata are managed by ASP.NET Core Identity.
/// </summary>
public sealed class ApplicationUser : IdentityUser
{
}