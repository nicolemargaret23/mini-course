
using CourseCatalog.Api.Data;
using CourseCatalog.Api.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.

builder.Services.AddControllers();

const string AngularDevPolicy = "AngularDev";
builder.Services.AddCors(options =>
    options.AddPolicy(AngularDevPolicy, policy => policy
        .WithOrigins("http://localhost:4200")
        .AllowAnyHeader()
        .AllowAnyMethod()));

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(
        builder.Configuration.GetConnectionString("DefaultConnection")
        ?? throw new InvalidOperationException("Connection string 'DefaultConnection' not found.")));

builder.Services.AddSingleton<UploadService>();
builder.Services.AddScoped<CourseDeletionService>();

// Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
builder.Services.AddOpenApi();

var app = builder.Build();

// Uploaded files live in uploads/banners and uploads/posts (gitignored); create the folders if they are missing.
// Only banners are served as static files. Post files are served by a controller only.
var uploads = app.Services.GetRequiredService<UploadService>();
uploads.EnsureFolder(UploadFolders.Banners);
uploads.EnsureFolder(UploadFolders.Posts);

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
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.UseSwaggerUI(o => o.SwaggerEndpoint("/openapi/v1.json", "Course Catalog API v1"));
}

app.UseHttpsRedirection();

// Read-only static files for banner photos only: /uploads/banners/<guid>.<ext>.
// No directory browsing, no unknown file types, and no sniffing. Other upload folders are not served.
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(uploads.FolderPath(UploadFolders.Banners)),
    RequestPath = UploadFolders.BannersUrlPath,
    OnPrepareResponse = ctx => ctx.Context.Response.Headers.XContentTypeOptions = "nosniff",
});

app.UseCors(AngularDevPolicy);

app.UseAuthorization();

app.MapControllers();

app.Run();
