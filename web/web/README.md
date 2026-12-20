# Course Catalog

A small full-stack app for keeping a list of courses. You can view, add, edit and delete courses, and everything is saved in a SQL Server database. It's a course exercise that walks through one full slice: database table, migration, REST API, and an Angular client on top.

## What's in it

| Part                                                                     | Where                   | Status                             |
| ------------------------------------------------------------------------ | ----------------------- | ---------------------------------- |
| ASP.NET Core Web API (.NET 10, controllers, EF Core, SQL Server Express) | `api/CourseCatalog.Api` | Courses CRUD done                  |
| Angular app (standalone components, reactive forms, SCSS)                | `web/`                  | Stage 1 screens done: list, search, sort, add, edit, delete, detail |
| Project plan, API contract, notes                                        | `docs/`                 |                                    |

Stage 1 is full CRUD with no login: search, sort, toasts, clickable cards and a detail page. Stage 1b (banners) and stage 2 (sign in, private courses per user) are planned but not started. See `docs/Project_Plan.md`. Test results and the button audit are in `docs/Test_Matrix.md`.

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

## Prerequisites

* [.NET 10 SDK](https://dotnet.microsoft.com/download)
* The EF Core command-line tool, version 10.0.x: `dotnet tool install --global dotnet-ef --version 10.0.0`
* SQL Server Express (an instance such as `.\SQLEXPRESS`), using Windows authentication
* [Node.js](https://nodejs.org) 24 and npm (the project was built with Node 24)
* A trusted local HTTPS certificate for the API: `dotnet dev-certs https --trust`
* An internet connection for `ng build` (it downloads the body font CSS to inline it)

## Create the database

The connection string is in `api/CourseCatalog.Api/appsettings.json`. Change `NM\\SQLEXPRESS` to your own server name if it differs. Then create the database and the `Courses` table from the migration:

```powershell
cd api/CourseCatalog.Api
dotnet ef database update
```

## Run the API

```powershell
cd api/CourseCatalog.Api
dotnet run --launch-profile https
```

Swagger UI is at `https://localhost:7100/swagger` in Development. Ready-made requests, including the failure cases, are in `docs/api-tests.http`. Leave this window open while you use the app.

## Run Angular

In a second terminal:

```powershell
cd web
npm install
npm start
```

Open `http://localhost:4200`. The app calls the API at `https://localhost:7100/api/courses` (set in `web/src/environments`). If the API is not running, the list shows a banner with a Retry button.

## Run the tests

```powershell
cd web
npm test -- --watch=false
```

This runs the Angular unit tests (103 at the time of writing). The API is checked by hand with `docs/api-tests.http`. A production build is `npm run build` in `web/`.
