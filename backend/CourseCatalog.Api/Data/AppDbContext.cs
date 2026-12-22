using CourseCatalog.Api.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace CourseCatalog.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : IdentityDbContext<IdentityUser>(options)
{
    public DbSet<Course> Courses => Set<Course>();
    public DbSet<Topic> Topics => Set<Topic>();
    public DbSet<Post> Posts => Set<Post>();
    public DbSet<PostFile> PostFiles => Set<PostFile>();
    public DbSet<PostLink> PostLinks => Set<PostLink>();

    public DbSet<UserProfile> UserProfiles => Set<UserProfile>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<UserProfile>(b =>
        {
            b.HasKey(p => p.UserId);
            b.Property(p => p.DisplayName).HasMaxLength(40);
            b.Property(p => p.Avatar).HasMaxLength(20);
            b.Property(p => p.AvatarFile).HasMaxLength(100);
            b.HasOne<IdentityUser>().WithOne()
                .HasForeignKey<UserProfile>(p => p.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Course>(b =>
        {
            b.Property(c => c.OwnerId).IsRequired();
            b.HasIndex(c => c.OwnerId);

            b.HasOne(c => c.Owner)
                .WithMany()
                .HasForeignKey(c => c.OwnerId)
                .IsRequired()
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Topic>(b =>
        {
            // Case-insensitive on purpose, so "Week 1" and "WEEK 1" collide whatever the server's default collation is.
            b.Property(t => t.Name).UseCollation("SQL_Latin1_General_CP1_CI_AS");
            b.HasIndex(t => new { t.CourseId, t.Name }).IsUnique();

            b.HasOne(t => t.Course)
                .WithMany()
                .HasForeignKey(t => t.CourseId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Post>(b =>
        {
            b.HasOne(p => p.Course)
                .WithMany()
                .HasForeignKey(p => p.CourseId)
                .OnDelete(DeleteBehavior.Cascade);

            // NO ACTION in the database (ClientSetNull). SQL Server refuses ON DELETE SET NULL here because
            // Course already reaches Post through Topic (error 1785). The API sets TopicId to null itself
            // before it deletes a topic, in one transaction.
            b.HasOne(p => p.Topic)
                .WithMany(t => t.Posts)
                .HasForeignKey(p => p.TopicId)
                .IsRequired(false)
                .OnDelete(DeleteBehavior.ClientSetNull);

            // SQL Server hands back "unspecified" times; mark them UTC so the JSON ends in Z.
            b.Property(p => p.CreatedAt)
                .HasConversion(v => v, v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
        });

        modelBuilder.Entity<PostFile>(b =>
        {
            b.Property(f => f.Id).ValueGeneratedNever();

            b.HasOne(f => f.Post)
                .WithMany(p => p.Files)
                .HasForeignKey(f => f.PostId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<PostLink>(b =>
        {
            b.HasOne(l => l.Post)
                .WithMany(p => p.Links)
                .HasForeignKey(l => l.PostId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }
}
