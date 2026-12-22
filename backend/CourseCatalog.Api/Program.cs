using CourseCatalog.Api.Data;
using CourseCatalog.Api.Services;
using Microsoft.AspNetCore.Authentication.BearerToken;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using Microsoft.OpenApi;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.

builder.Services.AddControllers();

// Comma-separated list from Cors:AllowedOrigins. The live site is same-origin and needs no extra entry.
var allowedOrigins = (builder.Configuration["Cors:AllowedOrigins"] ?? "http://localhost:4200")
    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
    .Select(origin => origin.TrimEnd('/'))
    .ToArray();

const string AngularDevPolicy = "AngularDev";
builder.Services.AddCors(options =>
    options.AddPolicy(AngularDevPolicy, policy => policy
        .WithOrigins(allowedOrigins)
        .AllowAnyHeader()
        .AllowAnyMethod()));

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(
        builder.Configuration.GetConnectionString("DefaultConnection")
        ?? throw new InvalidOperationException("Connection string 'DefaultConnection' not found.")));

builder.Services.AddAuthorization();
builder.Services.AddIdentityApiEndpoints<IdentityUser>()
    .AddEntityFrameworkStores<AppDbContext>();

// Sign-in tokens and file links are protected with these keys, so a host must keep them across redeploys.
var dataProtection = builder.Services.AddDataProtection().SetApplicationName("CourseCatalog");
var keysPath = builder.Configuration["DataProtection:KeysPath"];
if (!string.IsNullOrWhiteSpace(keysPath))
{
    dataProtection.PersistKeysToFileSystem(
        new DirectoryInfo(Path.GetFullPath(keysPath, builder.Environment.ContentRootPath)));
}
builder.Services.AddSingleton<UploadService>();
builder.Services.AddSingleton<PostFileLinkService>();
builder.Services.AddScoped<CourseAccessService>();
builder.Services.AddScoped<CourseDeletionService>();

// Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
builder.Services.AddOpenApi(options =>
{
    options.AddDocumentTransformer((document, context, cancellationToken) =>
    {
        document.Components ??= new OpenApiComponents();
        document.Components.SecuritySchemes ??= new Dictionary<string, IOpenApiSecurityScheme>();
        document.Components.SecuritySchemes["Bearer"] = new OpenApiSecurityScheme
        {
            Type = SecuritySchemeType.Http,
            Scheme = "bearer",
            In = ParameterLocation.Header,
            Description = "Enter the bearer token returned by /api/auth/login."
        };
        document.Security ??= [];
        document.Security.Add(new OpenApiSecurityRequirement
        {
            [new OpenApiSecuritySchemeReference("Bearer", document)] = []
        });
        return Task.CompletedTask;
    });
});

var app = builder.Build();

// Uploaded files live in uploads/banners and uploads/posts (gitignored); create the folders if they are missing.
// Only banners are served as static files. Post files are served by a controller only.
var uploads = app.Services.GetRequiredService<UploadService>();
uploads.EnsureFolder(UploadFolders.Banners);
uploads.EnsureFolder(UploadFolders.Posts);
uploads.EnsureFolder(UploadFolders.Avatars);

// Finish any course delete that was interrupted (hidden but not yet removed). Never stops the API from starting.
try
{
    using var scope = app.Services.CreateScope();
    var cleanup = scope.ServiceProvider.GetRequiredService<CourseDeletionService>();
    var finished = await cleanup.SweepAsync(CancellationToken.None);
    if (finished > 0)
    {
        app.Logger.LogInformation("Finished deleting {Count} course(s) left over from an earlier run.", finished);
    }
}
catch (Exception ex)
{
    app.Logger.LogWarning(ex, "Could not check for interrupted course deletes. Is the database up to date?");
}

// Configure the HTTP request pipeline.
if (app.Configuration.GetValue("Hosting:ForwardedHeaders", false))
{
    // Only for a host whose proxy is the sole way in: the headers are trusted from any address.
    var forwarded = new ForwardedHeadersOptions
    {
        ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto,
    };
    forwarded.KnownIPNetworks.Clear();
    forwarded.KnownProxies.Clear();
    app.UseForwardedHeaders(forwarded);
}

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.UseSwaggerUI(o => o.SwaggerEndpoint("/openapi/v1.json", "Course Catalog API v1"));
}

if (app.Configuration.GetValue("Hosting:HttpsRedirection", true))
{
    app.UseHttpsRedirection();
}

// The Angular build, when it has been copied into wwwroot. index.html is never cached, so a redeploy is picked up.
var spaFiles = new StaticFileOptions
{
    OnPrepareResponse = ctx =>
    {
        if (ctx.File.Name == "index.html") ctx.Context.Response.Headers.CacheControl = "no-cache";
    },
};
app.UseDefaultFiles();
app.UseStaticFiles(spaFiles);

// Read-only static files for banner photos only: /uploads/banners/<guid>.<ext>.
// No directory browsing, no unknown file types, and no sniffing. Other upload folders are not served.
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(uploads.FolderPath(UploadFolders.Banners)),
    RequestPath = UploadFolders.BannersUrlPath,
    OnPrepareResponse = ctx => ctx.Context.Response.Headers.XContentTypeOptions = "nosniff",
});

app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(uploads.FolderPath(UploadFolders.Avatars)),
    RequestPath = UploadFolders.AvatarsUrlPath,
    OnPrepareResponse = ctx => ctx.Context.Response.Headers.XContentTypeOptions = "nosniff",
});

// Routing comes after the static files, so the fallbacks below never hide a file.
app.UseRouting();
app.UseCors(AngularDevPolicy);

app.UseAuthentication();
// A token outlives its account, so refuse tokens of deleted users.
app.Use(async (context, next) =>
{
    if (context.User.Identity?.IsAuthenticated == true
        && await context.RequestServices.GetRequiredService<UserManager<IdentityUser>>().GetUserAsync(context.User) is null)
    {
        context.Response.StatusCode = StatusCodes.Status401Unauthorized;
        return;
    }
    await next();
});
app.UseAuthorization();

app.MapGroup("/api/auth").MapIdentityApi<IdentityUser>();
app.MapControllers();

app.MapGet("/health", () => Results.Ok());
app.MapGet("/health/ready", async (AppDbContext db, CancellationToken ct) =>
    await db.Database.CanConnectAsync(ct)
        ? Results.Ok()
        : Results.StatusCode(StatusCodes.Status503ServiceUnavailable));

// Unknown server paths stay 404. Every other path is an Angular route, such as /courses/7.
foreach (var prefix in new[] { "/api", "/uploads", "/health", "/openapi", "/swagger" })
{
    app.MapFallback(prefix + "/{**rest}", () => Results.NotFound());
}
app.MapFallbackToFile("index.html", spaFiles);

app.Run();
