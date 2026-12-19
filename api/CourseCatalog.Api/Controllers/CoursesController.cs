using CourseCatalog.Api.Data;
using CourseCatalog.Api.Dtos;
using CourseCatalog.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CourseCatalog.Api.Controllers;

[ApiController]
[Route("api/courses")]
public class CoursesController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<List<CourseDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<List<CourseDto>>> GetAll(CancellationToken ct) =>
        await db.Courses
            .AsNoTracking()
            .OrderBy(c => c.Id)
            .Select(c => new CourseDto(c.Id, c.Title, c.Description))
            .ToListAsync(ct);

    [HttpGet("{id:int}")]
    [ProducesResponseType<CourseDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<CourseDto>> GetById(int id, CancellationToken ct)
    {
        var course = await db.Courses
            .AsNoTracking()
            .Where(c => c.Id == id)
            .Select(c => new CourseDto(c.Id, c.Title, c.Description))
            .FirstOrDefaultAsync(ct);

        return course is null ? NotFoundProblem(id) : course;
    }

    [HttpPost]
    [ProducesResponseType<CourseDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<CourseDto>> Create(CourseInputDto input, CancellationToken ct)
    {
        var course = new Course { Title = input.Title, Description = input.Description };
        db.Courses.Add(course);
        await db.SaveChangesAsync(ct);

        var dto = new CourseDto(course.Id, course.Title, course.Description);
        return CreatedAtAction(nameof(GetById), new { id = course.Id }, dto);
    }

    [HttpPut("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(int id, CourseInputDto input, CancellationToken ct)
    {
        var course = await db.Courses.FindAsync([id], ct);
        if (course is null) return NotFoundProblem(id);

        course.Title = input.Title;
        course.Description = input.Description;
        await db.SaveChangesAsync(ct);

        return NoContent();
    }

    [HttpDelete("{id:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        var course = await db.Courses.FindAsync([id], ct);
        if (course is null) return NotFoundProblem(id);

        db.Courses.Remove(course);
        await db.SaveChangesAsync(ct);

        return NoContent();
    }

    private ObjectResult NotFoundProblem(int id) =>
        Problem(
            statusCode: StatusCodes.Status404NotFound,
            title: "Course not found",
            detail: $"No course with id {id} exists.");
}
