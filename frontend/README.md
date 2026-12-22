# Course Catalog

A small full-stack app for keeping a list of courses. You can view, add, edit and delete courses, and everything is saved in a SQL Server database. It's a course exercise that walks through one full slice: database table, migration, REST API, and an Angular client on top.

## What's in it

| Part                                                                     | Where                   | Status                             |
| ------------------------------------------------------------------------ | ----------------------- | ---------------------------------- |
| ASP.NET Core Web API (.NET 10, controllers, EF Core, SQL Server Express) | `backend/CourseCatalog.Api` | Courses CRUD and banner photos done |
| Angular app (standalone components, reactive forms, SCSS)                | `frontend/`                  | Stage 1 screens done: list, search, sort, add, edit, delete, detail. Stage 1b banners: colour swatches and photo upload |
| Project plan, API contract, notes                                        | `docs/`                 |                                    |

Stage 1 is full CRUD with no login: search, sort, toasts, clickable cards and a detail page. Stage 1b adds a banner to each course (a colour or an uploaded photo); it is built and browser-checked against a stand-in API, and waits for a run against the real API. Stage 2 (sign in, private courses per user) is planned but not started. See `docs/Project_Plan.md`. Test results and the button audit are in `docs/Test_Matrix.md`.

## The API

Base URL: `https://localhost:7100`

| Method and route           | Success                      | Errors   |
| -------------------------- | ---------------------------- | -------- |
| `GET /api/courses`         | 200, list of courses         |          |
| `GET /api/courses/{id}`    | 200                          | 404      |
| `POST /api/courses`        | 201 with a `Location` header | 400      |
| `PUT /api/courses/{id}`    | 204                          | 400, 404 |
| `DELETE /api/courses/{id}` | 204                          | 404      |
| `PUT /api/courses/{id}/banner` (multipart field `file`) | 200, the updated course | 400, 404 |
| `DELETE /api/courses/{id}/banner` | 204                    | 404      |

A course looks like `{ "id": 1, "title": "...", "description": "...", "bannerColor": "sage", "bannerImageUrl": "/uploads/banners/<guid>.png" }`. The title is trimmed, required, and 3 to 100 characters. The description is optional, up to 500 characters. `bannerColor` is null or one of `lilac`, `blush`, `sage`, `sand`, `sky`, `butter` (anything else is a 400); `bannerImageUrl` is null when there is no photo. Errors come back as ProblemDetails. Only `http://localhost:4200` is allowed by CORS.

## Banner photos and the uploads folder

A course can have a banner photo. When it has both a photo and a colour, the photo is shown and the colour is the fallback.

* **Where files go:** `backend/CourseCatalog.Api/uploads/banners`. The API creates the folder at startup if it is missing. Its contents are ignored by git (only `.gitkeep` is kept), so never commit photos.
* **Size limit:** 2 MB per photo. A larger file is refused with "Photo must be 2 MB or smaller." (the app checks first and uploads nothing; the API returns 400 as a backstop).
* **Accepted types:** PNG, JPEG and WebP only. No SVG, GIF or anything else. The app shows "Use a PNG, JPEG or WebP image." before uploading anything, and the API returns the same message as a 400. The API checks the file extension (`.png`, `.jpg`, `.jpeg`, `.webp`) and the file's real signature, and both must agree, so a text file renamed `.png` is refused.
* **Names and serving:** each photo is saved under a random GUID name, never the name you uploaded. The folder is served read-only at `https://localhost:7100/uploads/banners/<guid>.<ext>`, with no directory listing.
* **Cleanup:** replacing or removing a photo, or deleting the course, deletes the old file. Removing a photo keeps the colour.
* **Bodies over about 30 MB** are stopped by the server with a 413 before the 2 MB check can run.

## Prerequisites

* [.NET 10 SDK](https://dotnet.microsoft.com/download)
* The EF Core command-line tool, version 10.0.x: `dotnet tool install --global dotnet-ef --version 10.0.0`
* SQL Server Express (an instance such as `.\SQLEXPRESS`), using Windows authentication
* [Node.js](https://nodejs.org) 24 and npm (the project was built with Node 24)
* A trusted local HTTPS certificate for the API: `dotnet dev-certs https --trust`
* An internet connection for `ng build` (it downloads the body font CSS to inline it)

## Create the database

The connection string is in `backend/CourseCatalog.Api/appsettings.json`. Change `NM\\SQLEXPRESS` to your own server name if it differs. Then create the database and the `Courses` table from the migration:

```powershell
cd backend/CourseCatalog.Api
dotnet ef database update
```

## Run the API

```powershell
cd backend/CourseCatalog.Api
dotnet run --launch-profile https
```

Swagger UI is at `https://localhost:7100/swagger` in Development. Ready-made requests, including the failure cases, are in `docs/api-tests.http`. Leave this window open while you use the app.

## Run Angular

In a second terminal:

```powershell
cd frontend
npm install
npm start
```

Open `http://localhost:4200`. The app calls the API at `https://localhost:7100/api/courses` (set in `frontend/src/environments`). If the API is not running, the list shows a banner with a Retry button.

## Run the tests

```powershell
cd frontend
npm test -- --watch=false
```

This runs the Angular unit tests (148 at the time of writing). The API is checked by hand with `docs/api-tests.http`. A production build is `npm run build` in `frontend/`.
