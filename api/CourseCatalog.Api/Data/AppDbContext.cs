
using CourseCatalog.Api.Models;
using Microsoft.EntityFrameworkCore;
 
namespace CourseCatalog.Api.Data;
 
public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Course> Courses => Set<Course>();
}
 
 