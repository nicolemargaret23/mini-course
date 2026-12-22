using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CourseCatalog.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddCourseBanner : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "BannerColor",
                table: "Courses",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "BannerImagePath",
                table: "Courses",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "BannerColor",
                table: "Courses");

            migrationBuilder.DropColumn(
                name: "BannerImagePath",
                table: "Courses");
        }
    }
}
