# Course Catalog

A small full-stack app for keeping a list of courses. You can view, add, edit and delete courses, and everything is saved in a SQL Server database. It's a course exercise that walks through one full slice: database table, migration, REST API, and an Angular client on top.

## Live link

https://nm-coursecatalog.doasp.net (frontend and API, same address). Deployed 2026-12-22.

## Tag to mark

`stage-2-complete`

## Run from zero

You need the [prerequisites](#prerequisites). In PowerShell:

```powershell
git clone <repository-url> mini-course
cd mini-course\backend\CourseCatalog.Api
# If your SQL Server is not NM\SQLEXPRESS, edit appsettings.json first
dotnet ef database update
dotnet run --launch-profile https
```

In a second window, from the `mini-course` folder:

```powershell
cd frontend
npm install
npm start
```

Open http://localhost:4200/register and create an account.

## Configuration

Set on the host as environment variables. Locally, the defaults apply.

| Name | Default |
| ---- | ------- |
| `ConnectionStrings__DefaultConnection` | value in `appsettings.json` |
| `Cors__AllowedOrigins` (comma-separated) | `http://localhost:4200` |
| `Uploads__Root` | `<content root>/uploads` |
| `DataProtection__KeysPath` | framework default |
| `Hosting__ForwardedHeaders` | `false` |
| `Hosting__HttpsRedirection` | `true` |

Deploy steps: `backend/deploy/README.md`.

## Known limits

* Free hosting: no backups or guarantees, 256 MB RAM, unknown upload limit.
* No email confirmation or password reset.
* Banners and avatars are readable by anyone with the address.

## What's in it

| Part                                                                     | Where                   | Status                             |
| ------------------------------------------------------------------------ | ----------------------- | ---------------------------------- |
| ASP.NET Core Web API (.NET 10, controllers, EF Core, SQL Server Express) | `backend/CourseCatalog.Api` | Sign-in, private courses, banner photos, topics, posts, files and links, profile |
| Angular app (standalone components, reactive forms, SCSS)                | `frontend/`                  | Stage 1 screens done: list, search, sort, add, edit, delete, detail. Stage 1b banners: colour swatches and photo upload. Stage 1c workspace on the detail page: topics, posts with files and links, a Files and links tab |
| Project plan, API contract, notes                                        | `docs/`                 |                                    |

Stage 1 is CRUD, 1b adds banners, 1c turns the course page into a workspace, and stage 2 adds sign-in: each user sees only their own courses. Stage 2 is written but its two-user walk in the browser has not been recorded yet. Test results are in `docs/Test_Matrix.md`.

## Sign in

### Demo sign-in

Email: `nicolemargaretaurel@gmail.com`
Password: not stored here. Choose your own.

The account is not created automatically. Register it once at `/register` on each new database. Use this password nowhere else.

### Register the first user

Create the database, start the API and the app (below), then open `http://localhost:4200/register`. Enter an email and a password; you are signed in and see an empty course list. There is no seeded account, email confirmation or password reset.

If your database still has courses from stage 1, delete them in the app before applying the stage 2 migrations, because they have no owner.

### Password rules

ASP.NET Core Identity defaults (this project does not change them): at least 6 characters, with an uppercase letter, a lowercase letter, a digit and a symbol. After 5 wrong passwords the account is locked for 5 minutes; the sign-in page still says "Wrong email or password." during that time.

### What is kept in localStorage

The app saves the email, access token and refresh token under `courseCatalog.session`, so a reload keeps you signed in. Any script running on this origin could read them; this is an accepted trade-off for a course exercise. Sign out removes them from this browser only, as the API has no sign-out endpoint. By default the access token lasts 1 hour and the refresh token 14 days. To test two users at once, use two browser profiles: tabs in one profile share this storage.

### Banners and avatars are not private

Banner photos and uploaded avatars are served without sign-in, under unguessable file names. Anyone who has the address can open the image.

### How signed file links work

A video, image or new tab cannot send the sign-in token, so the app first calls `POST /api/courses/{courseId}/posts/{postId}/files/{fileId}/link`. The API checks that you own the course and returns a URL with a token in `?t=`. The token works for that one file for 5 minutes. Anyone holding the URL can use it until it expires, even after you sign out, so do not share it. An expired or changed token gets 404 unless the request also carries the owner's sign-in token.

## The API

Base URL: `https://localhost:7100`

| Method and route           | Success                      | Errors   |
| -------------------------- | ---------------------------- | -------- |
| `POST /api/auth/register`, `/login`, `/refresh` | 200 | 400, 401 |
| `GET`, `PUT /api/profile`, `PUT /api/profile/avatar`, `POST /api/profile/delete` | 200, 200, 200, 204 | 400, 401 |
| `POST /api/courses/{id}/posts/{postId}/files/{fileId}/link` | 200, `{ url }` | 404 |
| `GET /api/courses`         | 200, your courses            | 401      |
| `GET /api/courses/{id}`    | 200                          | 404      |
| `POST /api/courses`        | 201 with a `Location` header | 400      |
| `PUT /api/courses/{id}`    | 204                          | 400, 404 |
| `DELETE /api/courses/{id}` | 204                          | 404      |
| `PUT /api/courses/{id}/banner` (multipart field `file`) | 200, the updated course | 400, 404 |
| `DELETE /api/courses/{id}/banner` | 204                    | 404      |
| `GET /api/courses/{id}/topics`, `POST` (`{ name }`), `PUT /{topicId}`, `DELETE /{topicId}` | 200 list with `postCount`, 201, 204, 204 | 400, 404 |
| `GET /api/courses/{id}/posts` | 200, newest first, with files and links | 404 |
| `POST /api/courses/{id}/posts` (multipart: `title`, `body`, `topicId`, `files`, `links` as JSON text) | 201 with a `Location` header | 400, 404, 413 |
| `PUT /api/courses/{id}/posts/{postId}` (JSON `{ title, body, topicId, links }`) | 204 | 400, 404 |
| `DELETE /api/courses/{id}/posts/{postId}` | 204 | 404 |
| `GET` and `DELETE /api/courses/{id}/posts/{postId}/files/{fileId}` | 200 or 206 (file, Range supported), 204 | 404 |

A course looks like `{ "id": 1, "title": "...", "description": "...", "bannerColor": "sage", "bannerImageUrl": "/uploads/banners/<guid>.png" }`. The title is trimmed, required, and 3 to 100 characters. The description is optional, up to 500 characters. `bannerColor` is null or one of `lilac`, `blush`, `sage`, `sand`, `sky`, `butter` (anything else is a 400); `bannerImageUrl` is null when there is no photo. Every route except `/api/auth` and a signed file link needs a bearer token (401 without it). Someone else's course is a 404. Errors come back as ProblemDetails. CORS allows `http://localhost:4200` unless `Cors__AllowedOrigins` says otherwise.

## Banner photos and the uploads folder

A course can have a banner photo. When it has both a photo and a colour, the photo is shown and the colour is the fallback.

* **Where files go:** `backend/CourseCatalog.Api/uploads/banners`. The API creates the folder at startup if it is missing. Its contents are ignored by git (only `.gitkeep` is kept), so never commit photos.
* **Size limit:** 2 MB per photo. A larger file is refused with "Photo must be 2 MB or smaller." (the app checks first and uploads nothing; the API returns 400 as a backstop).
* **Accepted types:** PNG, JPEG and WebP only. No SVG, GIF or anything else. The app shows "Use a PNG, JPEG or WebP image." before uploading anything, and the API returns the same message as a 400. The API checks the file extension (`.png`, `.jpg`, `.jpeg`, `.webp`) and the file's real signature, and both must agree, so a text file renamed `.png` is refused.
* **Names and serving:** each photo is saved under a random GUID name, never the name you uploaded. The folder is served read-only at `https://localhost:7100/uploads/banners/<guid>.<ext>`, with no directory listing.
* **Cleanup:** replacing or removing a photo, or deleting the course, deletes the old file. Removing a photo keeps the colour.
* **Bodies over about 30 MB** are stopped by the server with a 413 before the 2 MB check can run.

## Posts, files and links (the course workspace)

Open a course and the page below the course card has two tabs, **Posts** and **Files and links**. Topics work like folders: a post can sit under one topic, and deleting a topic keeps its posts under "No topic". A post has a title (3 to 100 characters), optional text (up to 2000), up to 5 files and up to 5 links.

* **Where files go:** `backend/CourseCatalog.Api/uploads/posts`. The API creates the folder at startup. Its contents are ignored by git (only `.gitkeep` is kept), so never commit uploads. Unlike banners, these files are **not** served as plain static files: they are downloaded only through `GET /api/courses/{id}/posts/{postId}/files/{fileId}`, with our own content type and `X-Content-Type-Options: nosniff`.
* **Allowed types:** PDF, MP4, WebM, PNG, JPEG, WebP, DOCX, PPTX, XLSX and TXT. Not allowed: HTML, SVG, scripts, programs and ZIP. The API checks the file extension **and** the file's real signature, and both must agree, so an HTML file renamed `.pdf` is refused.
* **Limits:** 5 files per post, 50 MB per file, 100 MB per post. A request body over 105 MB is stopped by the server with a 413 (some clients show a dropped connection instead). The app checks the count, size and type before uploading.
* **Links:** `http` or `https` addresses only, up to 5 per post and 2000 characters each. `javascript:`, `data:`, `file:`, `ftp:`, spaces, a repeated address and an address with a user name or password are refused. The server never opens a link; the app shows it as text and opens it in a new tab.
* **In the page:** a PDF opens in a new tab, a video plays in the page (with a Download link), an image shows a preview, and other files download. A progress bar with Cancel shows while uploading.
* **Cleanup:** deleting a file, a post or the course deletes the files from disk.

### Try it with the sample files

`docs/test-files/` holds tiny valid files (`sample.pdf`, `sample.mp4`, `sample.webm`, `sample.png`, `sample.docx`, `sample.txt`) and files that must be refused (`html-renamed.pdf`, `program-renamed.pdf`, `archive.zip`, `icon.svg`). In the app, make a topic, then a post, and choose `sample.pdf` and `sample.mp4`; then try `archive.zip` and `html-renamed.pdf` and read the messages. For the API, send requests 30 to 69 in `docs/api-tests.http`. Two files are too big to keep in git, so make them when you need them and delete them afterwards (the commands are at the top of the matching sections of `docs/api-tests.http`): `too-large.png` (2 MB plus 1 byte) and `over-50mb.pdf`. Keep your own test videos under 10 MB.

## Prerequisites

* [.NET 10 SDK](https://dotnet.microsoft.com/download)
* The EF Core command-line tool, version 10.0.x: `dotnet tool install --global dotnet-ef --version 10.0.0`
* SQL Server Express (an instance such as `.\SQLEXPRESS`), using Windows authentication
* [Node.js](https://nodejs.org) 24 and npm (the project was built with Node 24)
* A trusted local HTTPS certificate for the API: `dotnet dev-certs https --trust`
* An internet connection for `ng build` (it downloads the body font CSS to inline it)

## Create the database

The connection string is in `backend/CourseCatalog.Api/appsettings.json`. Change `NM\\SQLEXPRESS` to your own server name if it differs. Then create the database and its tables (courses, topics, posts, files, links) from the migrations:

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

This runs the Angular unit tests (412 in the last recorded run). The API is checked by hand with `docs/api-tests.http`. A production build is `npm run build` in `frontend/`.
