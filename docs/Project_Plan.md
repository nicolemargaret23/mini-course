## Course Catalog: Project Plan (`docs/Project_Plan.md`)

### 1. What and why

A mini Course Catalog where users list, search, sort, add, edit, and delete courses and open a detail page for each. It exercises a full vertical slice: SQL Server table, EF Core migration, REST API, and an Angular client that stays in sync with the API. Stage 1b adds a banner (colour or uploaded photo) to each course. Stage 2 adds sign-in so each user sees only their own courses, and the same list is available on any device.

### 2. Scope

| In scope | Out of scope |
| --- | --- |
| Course model: Id, Title, Description (+ BannerColor, BannerImagePath in stage 1b, OwnerId in stage 2) | Roles, admin screens |
| Five endpoints under /api/courses (+ two banner endpoints in stage 1b) | Pagination, server-side search or sorting |
| EF Core code-first migrations on SQL Server Express | Categories, prices, enrolment, image editing or cropping |
| Angular list with search and sort, detail page, add/edit form, delete with confirm, toast messages | Deployment, Docker, CI |
| Server and client validation | Email confirmation, password reset, social login |
| Stage 1b: banner colour and photo upload (PNG, JPEG, WebP, up to 2 MB) | Cloud or CDN file storage |
| Stage 1c: course workspace on the detail page: topics, posts, file uploads (PDF, video, documents, images), links, and a Files and links tab | Comments, video conversion, thumbnails, virus scanning, resumable uploads |
| Stage 2: authentication (`/api/auth` register, login, refresh), sign out, private courses per user (`Course.OwnerId`), signed 5-minute file download links | Concurrency control (last write wins) |
| Handling of validation, not-found, network, upload and session errors | Production logging and monitoring |

### 3. Stages

| Stage | Result | Done when |
| --- | --- | --- |
| 1 | Full CRUD as a real app: search, sort, toasts, clickable cards with a detail page, every visible button works against the API, design preview page removed. No login | The stage 1 items in section 9 pass |
| 1b | Banner per course: colour swatch or uploaded photo | The stage 1b items in section 9 pass. Starts only after stage 1 passes and the tag `stage-1-complete` exists |
| 1c | Course workspace on the detail page: topics, posts with files, Files tab | The stage 1c items in section 9 pass. Starts only after stage 1b passes and the tag `stage-1b-complete` exists |
| 2 | Login, OwnerId on courses, split-screen sign-in page. **Next** (stage 1c is done) | The stage 2 items in section 9 pass. Starts only after the tag `stage-1c-complete` exists |

Tag the repo `stage-1-complete` before starting stage 1b, `stage-1b-complete` before starting stage 1c, and `stage-1c-complete` before starting stage 2.

### 4. Stack

| Layer              | Choice                                                                      | Reason                                                      |
| ------------------ | --------------------------------------------------------------------------- | ----------------------------------------------------------- |
| API                | ASP.NET Core Web API with controllers (current .NET LTS, version to verify) | Required; controllers map cleanly to the five endpoints     |
| Data access        | EF Core, SqlServer provider                                                 | Required; migrations give a repeatable schema               |
| Database           | SQL Server Express                                                          | Required; free and local                                    |
| API docs           | Swagger UI                                                                  | Required for testing the endpoints                          |
| Auth (stage 2)     | ASP.NET Core Identity built-in API endpoints, bearer tokens                 | Less code and fewer security mistakes than hand-rolled JWTs |
| Client             | Angular, standalone components, reactive forms, SCSS                        | Required; reactive forms mirror the server rules            |
| Client data access | CourseService over HttpClient; AuthService and an interceptor in stage 2    | Screens never call HTTP directly                            |
| Client routing and messages | Angular Router; the existing ToastService | One route table; one place for success and error messages |
| Banner files (stage 1b) | IFormFile upload, files on disk in backend/CourseCatalog.Api/uploads/banners, static files served from /uploads | Simple and local; the database stores only the file name |
| Workspace files (stage 1c) | IFormFile multipart upload, files on disk in backend/CourseCatalog.Api/uploads/posts, downloaded through a controller with Range support | The database stores only details; a controller can add owner checks in stage 2 and lets video seek |
| Wire format        | DTOs, not the EF entity                                                     | Stops over-posting and keeps the contract stable            |
| Errors             | ProblemDetails                                                              | One error shape the form can read                           |
| CORS               | Only http://localhost:4200, Authorization header allowed in stage 2         | Narrowest rule that works                                   |

### 5. Architecture

```mermaid
flowchart LR
  subgraph Angular["Angular app :4200"]
    P["Pages: list, detail, form, sign in, register"] --> SV["CourseService / AuthService"]
    SV --> I["Interceptor adds token"]
  end

  I -->|HTTPS JSON + bearer token| A["/api/auth<br/>Identity endpoints"]
  I -->|HTTPS JSON + bearer token| C["CoursesController<br/>/api/courses"]
  C -->|stage 1b| U["uploads/banners<br/>files on disk, served from /uploads"]
  W["TopicsController, PostsController<br/>/api/courses/{id}/topics, /posts"] -->|stage 1c| F["uploads/posts<br/>files on disk, served only by the controller"]
  I -->|HTTPS JSON and multipart| W
  W --> D
  A --> D["AppDbContext"]
  C --> D
  D --> S[(SQL Server Express<br/>CourseCatalogDb)]
```

In stage 1 there is no `/api/auth`, no token, and no interceptor. The uploads folder arrives in stage 1b.

### 6. Data model (ERD)

```mermaid
erDiagram
  ASPNETUSERS ||--o{ COURSES : owns

  ASPNETUSERS {
    string Id PK
    string Email
    string PasswordHash
  }

  COURSES {
    int Id PK "identity"
    nvarchar_100 Title "NOT NULL, 3 to 100 chars"
    nvarchar_500 Description "NULL, max 500"
    nvarchar_20 BannerColor "stage 1b, NULL, one of six names"
    nvarchar_100 BannerImagePath "stage 1b, NULL, GUID file name only"
    string OwnerId FK "stage 2, NOT NULL"
  }

  COURSES ||--o{ TOPICS : has
  COURSES ||--o{ POSTS : has
  TOPICS ||--o{ POSTS : groups
  POSTS ||--o{ POSTFILES : has
  POSTS ||--o{ POSTLINKS : has

  TOPICS {
    int Id PK "identity, stage 1c"
    int CourseId FK "cascade delete"
    nvarchar_60 Name "NOT NULL, 2 to 60, unique per course"
  }

  POSTS {
    int Id PK "identity, stage 1c"
    int CourseId FK "cascade delete"
    int TopicId FK "NULL, set null when the topic is deleted"
    nvarchar_100 Title "NOT NULL, 3 to 100"
    nvarchar_2000 Body "NULL"
    datetime2 CreatedAt "UTC, set by the server"
  }

  POSTFILES {
    guid Id PK "stage 1c"
    int PostId FK "cascade delete"
    nvarchar_200 OriginalName "display only"
    nvarchar_100 StoredName "GUID plus extension"
    nvarchar_100 ContentType "from our own map"
    bigint SizeBytes
  }

  POSTLINKS {
    int Id PK "identity, stage 1c"
    int PostId FK "cascade delete"
    nvarchar_2000 Url "NOT NULL, http or https only"
    nvarchar_100 Label "NULL"
  }
```

Stage 1 has only `Id`, `Title` and `Description`. Stage 1b adds the two banner columns through a new migration; existing rows get NULL. Stage 2 adds `OwnerId`. The database enforces NOT NULL and maximum lengths. The title minimum of 3 and the six colour names are enforced by the API (and the form).

### 7. API contract

Stage 1 DTOs: `CourseDto { id, title, description }`, `CourseInputDto { title, description }`. `OwnerId` never appears in a DTO.

| Method and route | Body | Success | Errors |
| --- | --- | --- | --- |
| GET /api/courses | none | 200, array of CourseDto | 401 (stage 2) |
| GET /api/courses/{id} | none | 200, CourseDto | 404, 401 |
| POST /api/courses | CourseInputDto | 201 + Location, CourseDto | 400, 401 |
| PUT /api/courses/{id} | CourseInputDto | 204 | 400, 404, 401 |
| DELETE /api/courses/{id} | none | 204 | 404, 401 |

Validation: title is trimmed, then required, 3 to 100 characters. Description is optional, maximum 500.

Stage 1b additions (the five routes above keep working; the new fields are additive):

* `CourseDto` gains `bannerColor` and `bannerImageUrl` (both nullable). `CourseInputDto` gains `bannerColor`. `BannerImagePath` is stored but never sent.
* `bannerColor` must be null or one of: lilac, blush, sage, sand, sky, butter. Anything else returns 400. PUT is a full replace, so leaving `bannerColor` out sets it to null.

| Method and route | Body | Success | Errors |
| --- | --- | --- | --- |
| PUT /api/courses/{id}/banner | multipart, field `file` | 200, CourseDto | 400, 404 |
| DELETE /api/courses/{id}/banner | none | 204 | 404 |

Upload rules:

* PNG, JPEG or WebP only, no SVG, at most 2 MB.
* The extension (.png, .jpg, .jpeg, .webp) and the file signature (magic bytes) must both be allowed and must agree. The client's file name and content type are never trusted.
* The file is saved as a random GUID name in `backend/CourseCatalog.Api/uploads/banners` (gitignored). The saved extension comes from the detected type.
* Files are served read-only from `/uploads`, without directory listing.
* The old file is deleted when a banner is replaced or removed, and when the course is deleted. Order on replace: write the new file, update the row, delete the old file; if the database step fails, delete the new file.
* A course with a photo and a colour shows the photo; the colour is the fallback.

Stage 1c additions (all new; nothing above changes). Routes are under `/api/courses/{courseId}`.

| Method and route | Body | Success | Errors |
| --- | --- | --- | --- |
| GET /topics | none | 200, `[{ id, name, postCount }]` | 404 |
| POST /topics | `{ name }` | 201 + Location | 400 (blank, length, duplicate), 404 |
| PUT /topics/{topicId} | `{ name }` | 204 | 400, 404 |
| DELETE /topics/{topicId} | none | 204 (posts move to No topic) | 404 |
| GET /posts | none | 200, newest first, with files | 404 |
| POST /posts | multipart: `title`, `body`, `topicId`, `files`, `links` (JSON text field) | 201 + Location, PostDto | 400, 404, 413 |
| PUT /posts/{postId} | `{ title, body, topicId, links }` (links replaces the whole set) | 204 | 400, 404 |
| DELETE /posts/{postId} | none | 204 | 404 |
| GET /posts/{postId}/files/{fileId} | none | 200 file, or 206 with a Range header | 404 |
| DELETE /posts/{postId}/files/{fileId} | none | 204 | 404 |

`PostDto { id, courseId, topicId, title, body, createdAt, files: [{ id, name, sizeBytes, kind, contentType, url }], links: [{ id, url, label, host }] }`. `kind` is pdf, video, image, document or text. `host` is worked out by the server for display.

Workspace upload rules:

* Allowed: PDF, MP4, WebM, PNG, JPEG, WebP, DOCX, PPTX, XLSX, TXT. Not allowed: HTML, SVG, scripts, programs, ZIP.
* At most 5 files per post, 50 MB per file, 100 MB per post. The request size limit is raised for the post endpoint only.
* The extension and the file signature must both be allowed and agree. The client's file name and content type are never trusted.
* Saved under a GUID name in `backend/CourseCatalog.Api/uploads/posts` (gitignored). Downloads go through the controller with our own content type, `X-Content-Type-Options: nosniff`, and an attachment disposition except for PDF, video and images.
* Order on create: write the files, save the rows; if the database step fails, delete the files. Deleting a file, a post or the course deletes the files from disk.
* Posts and topic names are shown as plain text, never as HTML.

Link rules (stage 1c):

* Absolute `http` or `https` URLs only. `javascript:`, `data:`, `file:`, `ftp:` and any URL with a user name or password return 400.
* At most 5 links per post, 2000 characters each, optional label up to 100 characters, no duplicate URL within a post.
* The server never opens or fetches a link, so there is no server-side request to worry about. The app shows a link as text (label or URL, plus the host) and opens it in a new tab with `target="_blank"` and `rel="noopener noreferrer"`. No embedded players or iframes.

Stage 2 additions:
* Identity API endpoints with bearer tokens under `/api/auth` (`register`, `login`, `refresh`); email and password only.
* `Course.OwnerId` (string, required, FK to the Identity user, indexed), set from the token, never in a DTO. Topics, posts, links and files belong to the course owner. Existing stage 1 rows: delete every course in the app first; the migration invents no owner.
* One shared owner-aware course lookup (`DeletedAt` is null AND `OwnerId` is the caller) used by `CoursesController`, `TopicsController`, `PostsController` and the banner endpoints. Someone else's course, topic, post, file or banner is 404. No token is 401.
* Post file downloads use short-lived signed links: an owner-checked `POST /api/courses/{courseId}/posts/{postId}/files/{fileId}/link` returns `{ url }` with a token valid for 5 minutes for that one file; `GET` file accepts that token or the owner's bearer token; any other token problem is 404. Range, `nosniff`, our own content type and the attachment rules stay as they are.
* Banners stay served by unguessable file name, no token, and the README says so.

### 8. Screens and error states

| Screen | Route | Behaviour |
| --- | --- | --- |
| Course list | / | Card grid; search box (title and description); sort dropdown (Date added newest first by Id, A to Z, Z to A); Add button; whole card opens the detail page; Edit and Delete per card; loading, empty, error and no-match states |
| Add course | /courses/new | Title and description (stage 1b: banner colour and photo), Save disabled while saving. Listed before `courses/:id` in the route table |
| Course detail | /courses/:id | Full title and description (stage 1b: banner), Edit, Delete with confirm, Back link; friendly message if the course no longer exists. Stage 1c: a workspace below the course card with a Posts tab and a Files tab (`#posts`, `#files`) |
| Posts tab (stage 1c) | /courses/:id#posts | Topic chips with counts (All, each topic, No topic); New topic, rename and delete topic; post form (title, text, topic, files, progress bar, Cancel); posts newest first with their files; edit (title, text, topic) and delete a post |
| Files and links tab (stage 1c) | /courses/:id#files | Every file and link in the course; filter by type (including Link) and topic, search by file name, link label or host, sort (Newest, Name A to Z, Largest); open, download or follow a link, go to its post, delete a file |
| Edit course | /courses/:id/edit | Prefilled form; friendly message if the course no longer exists |
| Delete | dialog on the list and on the detail page | Confirm text with the title; the card disappears without a reload; from the detail page the user returns to the list |
| Sign in, Register (stage 2) | /login, /register | Split layout from section 10.3 of the prompt pack, no shell header on them |

Toasts (existing ToastService). Every success and every error shows one. Success wording is fixed and identical everywhere: "Course added", "Changes saved", "Course deleted". Error toasts show the message from `api-error.ts`. Field errors stay under their inputs as well. In stage 1b, saving or removing a banner uses "Changes saved".

| Error state | Where | Result |
| --- | --- | --- |
| Blank, whitespace-only or under-3-character title; title over 100; description over 500 | Form and API | Field message; API returns 400 |
| Course id not found | API | 404 ProblemDetails |
| Edit or detail URL for a deleted course | Angular | "That course no longer exists" with a Back link |
| API stopped | Angular | Banner with Retry, and an error toast |
| Double click on Save or Delete | Angular | Buttons disabled while running |
| Search with no matches | Angular, list | Not an error: "No courses match "<text>"" with a Clear search button; the course count is announced to screen readers |
| Photo over 2 MB (stage 1b) | Angular before upload, and API | Field message under the photo picker: "Photo must be 2 MB or smaller."; nothing is uploaded; API returns 400 |
| Wrong file type (stage 1b) | Angular before upload, and API | Field message: "Use a PNG, JPEG or WebP image."; API returns 400 for a disallowed extension or a signature that does not match |
| Photo upload fails after the course was saved (stage 1b) | Angular | The course is kept. Error toast: "Course saved, but the photo could not be uploaded. Try again." The user lands on that course's edit page to retry |
| Disallowed file type, signature mismatch, too many files, file over 50 MB, post over 100 MB (stage 1c) | Angular before upload, and API | Message under the file list that names the file and the reason, for example "lesson.exe is not an allowed file type." and "video.mp4 is larger than 50 MB."; nothing is uploaded; API returns 400 (413 if the body limit is hit first) |
| Upload fails or is cancelled (stage 1c) | Angular | The form keeps what was typed and chosen; error toast with the message; Cancel stops the request and leaves no file or row behind |
| Invalid link (stage 1c) | Angular before sending, and API | Message under the link list naming the problem, for example "That link must start with http:// or https://.", "A link can have at most 2000 characters.", "You can add up to 5 links." or "That link is already on this post."; API returns 400 |
| Duplicate or blank topic name (stage 1c) | Angular and API | Field message "A topic with that name already exists." or the length rule; API returns 400 |
| Course, topic, post or file no longer exists (stage 1c) | Angular | "That course no longer exists." for a course; for a topic, post or file the list reloads and an error toast says it is gone |
| Wrong password (stage 2) | Sign-in | Friendly message from the server |
| Email already registered (stage 2) | Register | Friendly message from the server |
| Weak password (stage 2) | Register | Friendly message from the server |
| Expired session (stage 2) | Angular, API | One refresh, then sign out with the toast `'Your session expired. Sign in again.'` (401 on missing token) |
| Someone else's course (stage 2) | Angular, API | 404 for someone else's course, topic, post, file or banner |
| Expired file link (stage 2) | API, Angular | 404 on expired or invalid signed file token |

### 9. Acceptance checklist

Stage 1:

* [ ] API starts without errors
* [ ] The EF migration creates the `Courses` table
* [ ] All five endpoints work in Swagger or an HTTP client
* [ ] Angular loads the course list from the API
* [ ] Create, edit and delete update the screen without a manual refresh
* [ ] Validation blocks a blank or too-short title
* [ ] Search filters by title or description as you type; no matches shows the no-match state with Clear search
* [ ] Sort dropdown offers Date added (newest first, by Id), A to Z, Z to A
* [ ] Toasts read "Course added", "Changes saved", "Course deleted"; every failure shows an error toast
* [ ] Clicking a card opens /courses/:id; Edit and Delete on the card do not open it
* [ ] /courses/new opens the form (not captured by /courses/:id); /courses/:id/edit prefilled
* [ ] Every visible button on every page works against the API
* [ ] API stopped: banner with Retry; Retry recovers once the API is back
* [x] `/design-preview` is removed
* [ ] axe clean at 360px and 1440px; every control reachable by keyboard
* [ ] Tag `stage-1-complete` created

Stage 1b (starts only after the stage 1 items pass and the tag exists):

* [ ] New migration adds `BannerColor` and `BannerImagePath`; existing rows are unaffected
* [ ] PUT banner accepts PNG, JPEG, WebP up to 2 MB and returns 200 with `bannerImageUrl`
* [ ] Rejected with 400: over 2 MB, an SVG, a disallowed extension, a text file renamed to .png (signature mismatch); unknown id returns 404
* [ ] The file is saved under a GUID name in `uploads/banners`, and that folder is not in git
* [ ] Replacing or removing a banner, and deleting the course, removes the old file from disk
* [ ] DELETE banner returns 204 or 404
* [ ] `bannerColor` outside the six names returns 400
* [ ] Form has swatches, a photo picker, remove and a live preview; cards and the detail page show the banner
* [ ] The four new error states behave as in section 8
* [ ] Tag `stage-1b-complete` created

Stage 1c (starts only after the stage 1b items pass and the tag exists):

* [ ] Migration adds Topics, Posts and PostFiles; existing courses are unaffected
* [ ] Topics: create, rename and delete work; a duplicate name returns 400; deleting a topic keeps its posts under No topic
* [ ] A post with 0 to 5 files and 0 to 5 links is created (201), edited (title, text, topic, links) and deleted
* [ ] Refused with 400: a `javascript:`, `data:`, `file:` or `ftp:` link, a link with a password in it, a link over 2000 characters, a sixth link, a duplicate link; valid links open in a new tab
* [ ] Refused: a 6th file, a file over 50 MB, a disallowed type, a text file renamed to .pdf (signature mismatch), an SVG, a ZIP
* [ ] A PDF opens, a video plays and seeks (206 on a Range request), other files download; downloads carry `nosniff`
* [ ] Deleting a file, a post or the course removes the files from `uploads/posts`
* [ ] Files and links tab filters by type (including Link) and topic, searches by name, label or host, sorts, and deletes a file
* [ ] Every new button works against the real API; Cancel during an upload leaves nothing behind
* [ ] axe clean at 360px and 1440px; every control reachable by keyboard; no sideways scroll at 360px
* [ ] Tag `stage-1c-complete` created

Stage 2 (starts only after the tag `stage-1c-complete` exists; acceptance items from section 15.4 of the prompt pack):

* [ ] Tag `stage-1c-complete` exists before stage 2 begins
* [ ] Register, sign in and refresh work under `/api/auth` with bearer tokens (email and password only)
* [ ] Existing stage 1 courses deleted before migration; `Course.OwnerId` (string, required, FK, indexed) added with no invented owner and never in a DTO
* [ ] Each user sees only their own courses, topics, posts, links and files
* [ ] No token returns 401; someone else's course, topic, post, file or banner returns 404 via the shared owner-aware course lookup
* [ ] `POST /api/courses/{courseId}/posts/{postId}/files/{fileId}/link` returns `{ url }` with a 5-minute single-file token; `GET` accepts that token or the owner's bearer token; any other token problem returns 404; Range, `nosniff`, content type and attachment rules stay unchanged
* [ ] Banners remain served by unguessable file name without a token, documented in `README.md`
* [ ] Session expiry tries one refresh, then signs out with the toast `'Your session expired. Sign in again.'`
* [ ] Sign-in and register pages use the split layout from section 10.3 of the prompt pack with no shell header
* [ ] Error states handled: wrong password, email already registered, weak password, expired session, someone else's course, expired file link

### 10. Risks and open questions

* The title minimum of 3 and the description limit of 500 are assumptions. Confirm them with your instructor.
* Exact .NET and Angular versions, and whether the .NET template includes Swagger UI, must be verified against the official docs in the scaffold step.
* The SQL Express instance name (commonly `.\SQLEXPRESS`) must be confirmed on your machine.
* Stages 1b and 2 change the exercise scope. Check that your instructor accepts banners and login, and keep the stage 1 tag for submission if not.
* Stage 1b accepts files from users. The signature check, 2 MB limit, GUID names and no SVG must be tested by hand with bad files; none of it can be verified without running the API.
* Banners are served from `/uploads` by unguessable file name, without a token. Decide in stage 2 whether that is acceptable or whether they need to be served through an authorised endpoint.
* Uploaded files live on the local disk and are not in the database or in git. Back them up or lose them with the machine.
* Stage 1c accepts large files (videos up to 50 MB). Use small test files, do not commit them, and expect slow uploads on slow disks. The signature check, size limits, GUID names and the download headers must be tested by hand with bad files.
* Links open third-party sites and are not checked or scanned; the app only displays them safely (plain text, new tab, `noopener noreferrer`).
* Posts and files will be owned through the course in stage 2. A plain download link cannot send a bearer token; decide then between unguessable URLs, fetching with the token, or short-lived signed links.
* Stage 1 test rows have no owner, so they must be deleted before the stage 2 migration.
