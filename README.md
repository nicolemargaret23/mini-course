# Course Catalog

A small full-stack app for keeping a list of courses. You can view, add, edit and delete courses, and everything is saved in a SQL Server database. It's a course exercise that walks through one full slice: database table, migration, REST API, and an Angular client on top.

## What's in it

| Part                                                                     | Where                   | Status                             |
| ------------------------------------------------------------------------ | ----------------------- | ---------------------------------- |
| ASP.NET Core Web API (.NET 10, controllers, EF Core, SQL Server Express) | `api/CourseCatalog.Api` | Courses CRUD done                  |
| Angular app (standalone components, reactive forms, SCSS)                | `web/`                  | Scaffolded, screens still to build |
| Project plan, API contract, notes                                        | `docs/`                 |                                    |

Stage 1 is full CRUD with no login. Stage 2 (sign in, private courses per user) is planned but not started. See `docs/Project_Plan.md`.

## The API

Base URL: `https://localhost:7100`

| Method and route           | Success                      | Errors   |
| -------------------------- | ---------------------------- | -------- |
| `GET /api/courses`         | 200, list of courses         |          |
| `GET /api/courses/{id}`    | 200                          | 404      |
| `POST /api/courses`        | 201 with a `Location` header | 400      |
| `PUT /api/courses/{id}`    | 204                          | 400, 404 |
| `DELETE /api/courses/{id}` | 204                          | 404      |

A course looks like `{ "id": 1, "title": "...", "description": "..." }`. The title is trimmed, required, and 3 to 100 characters. The description is optional, up to 500 characters. Errors come back as ProblemDetails. Only `http://localhost:4200` is allowed by CORS.

## Run the API

You need the .NET 10 SDK and SQL Server Express. The connection string is in `api/CourseCatalog.Api/appsettings.json`, so change the server name if your instance isn't `NM\SQLEXPRESS`.

```powershell
cd api/CourseCatalog.Api
dotnet ef database update
dotnet run --launch-profile https
```

Swagger UI is at `https://localhost:7100/swagger` in Development. Ready-made requests, including the failure cases, are in `docs/api-tests.http`.

## Run Angular

Not wired up yet. The app will run at `http://localhost:4200`.