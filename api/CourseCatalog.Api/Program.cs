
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

// Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
builder.Services.AddOpenApi();

var app = builder.Build();

// Uploaded banner photos live in uploads/banners (gitignored); create the folder if it is missing.
var uploads = app.Services.GetRequiredService<UploadService>();
uploads.EnsureFolder(UploadFolders.Banners);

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
