# Course Catalog: context for the AI assistant

Read this, then continue from "Next". Do not re-ask decided items.

## 1. Start here

Run `dotnet build` in api/CourseCatalog.Api and `ng build` in web/ (skip a command if that folder does not exist yet).
Reply with one line: current state and what you will do next.
Kickoff prompt: "Read CLAUDE.md, verify status, continue from Next."

## 2. How we work

Phases: understand (no code) -> discuss (no code) -> implement only when I say "go". One small step at a time.
A clear bug report may be fixed directly.
Git: commit after each finished step using Conventional Commits (feat, fix, chore, docs, test, style, refactor),
for example "feat(api): add courses crud endpoints with validation". No step numbers in messages.
Tag `stage-1-complete` before starting stage 1b, `stage-1b-complete` before starting stage 1c, and `stage-1c-complete` before starting stage 2.
Code delivery: edit files directly. Name every file touched.
Delivery format, every step, no exceptions:

1. Update this file (Status, Next, Known risks). Tick what is done and say whether each thing was tested, built or not run.
2. Give me ONE zip named `stepNN-short-name.zip` (for example `step14-workspace-data.zip`) with only the files you added or changed, paths relative to the repo root (`web/...`, `api/...`, `docs/...`), including `docs/CLAUDE.md`.
   Never put `node_modules`, `bin`, `obj`, `.angular`, `dist`, `uploads` or any secret in the zip.
3. Reply with a short summary, then PowerShell blocks in this order, all from the repo root `C:\Users\gelaa\mini-course`:
   (a) Apply: `Expand-Archive "$HOME\Downloads\<zip name>" -DestinationPath . -Force`, then one `Remove-Item <path>` line for every file the step deleted (write "no files deleted" if none).
   (b) Check: for web changes `cd web`, `npm test -- --watch=false`, `npm run build`, `npm start`. For api changes `cd api\CourseCatalog.Api`, `dotnet build`, any `dotnet ef` commands the step needs, `dotnet run --launch-profile https`. Docs-only steps need no check.
   (c) Commit: `cd` back to the repo root, `git add .`, `git status`, `git commit -m "<type(scope): message>"`, `git push`. Conventional Commits, no step numbers.
4. Say what you ran and what only I can check (browser, SQL Express, screenshots).
My machine: Windows, PowerShell, repo at C:\Users\gelaa\mini-course, Node v24.21.0, npm 12.2.3, .NET SDK 10.0.405, dotnet-ef 10.0.0 (global tool), SQL Server 2025 Express, instance NM\SQLEXPRESS (Windows authentication).
What you can run: dotnet, dotnet ef, npm, ng, tests. What only I can run: anything needing my SQL Express instance,
browser checks, screenshots. Label work "tested", "built" or "not run".
List manual steps (commands, SQL, installs). No unrelated refactors.
At most one question per reply, with a default. Never ask for or paste secrets.
Look up current setup commands and package versions in the official docs; do not rely on memory.

## 3. Project

Mini Course Catalog for a course exercise. Users list, search, sort, add, edit and delete courses and open a detail page for each.
Three stages, in this order:

* Stage 1: full CRUD plus a real app where every visible button works against the API: search, sort, toasts, clickable cards with a detail page.
  No login. Must pass the stage 1 checklist (section 8). The design preview page is already removed.
* Stage 1b: starts only after the stage 1 checklist passes and the tag `stage-1-complete` exists. Each course gets a banner (a colour or an uploaded photo).
* Stage 1c: starts only after the stage 1b checklist passes and the tag `stage-1b-complete` exists. The detail page becomes a course workspace: topics, posts, and file uploads
  (PDF, video, documents, images) organised under topics, with a Files tab. Details in section 4 and Project_Plan.md.
* Stage 2: login (register, sign in, sign out). Courses are private per user. Stays last.
  Plan: docs/Project_Plan.md

## 4. Decisions (do not re-ask)

Versions: target net10.0 (LTS). EF Core packages and dotnet-ef must be 10.0.x. Do not install 11.x packages.
SQL connection string: Server\=.\SQLEXPRESS;Database\=CourseCatalogDb;Trusted_Connection\=True;TrustServerCertificate\=True
Stack: ASP.NET Core Web API (controllers, current .NET LTS), EF Core SqlServer, SQL Server Express,
Swagger UI, Angular (standalone components, reactive forms, SCSS, no UI library).
Layout: api/CourseCatalog.Api, web/, docs/, README.md, CLAUDE.md.
Ports: API https://localhost:7100, Angular http://localhost:4200.
Course: Id int identity key. Title required, trimmed, 3 to 100 chars. Description optional, max 500.
Stage 1b adds BannerColor (nullable) and BannerImagePath (nullable) to Course.
Wire format: DTOs only, never the EF entity. CourseDto {id, title, description}. CourseInputDto {title, description}.
Errors: ProblemDetails for 400 and 404.
CORS: only http://localhost:4200 (stage 2 also allows the Authorization header).
Database: changes only through new EF migrations. Never edit an applied migration. No manual schema edits.
API contract, stage 1 (frozen):

* GET /api/courses -> 200 array
* GET /api/courses/{id} -> 200 | 404
* POST /api/courses -> 201 + Location | 400
* PUT /api/courses/{id} -> 204 | 400 | 404
* DELETE /api/courses/{id} -> 204 | 404

Angular, stage 1:

* Screens call CourseService only, never HttpClient. Methods: list(), get(id), create(input), update(id, input), delete(id).
* Routes: / (list), /courses/new, /courses/:id (detail), /courses/:id/edit. `courses/new` must be listed before `courses/:id` in the route table.
* List: search box (client-side, matches title or description, case-insensitive), sort dropdown (Date added newest first, by Id descending, is the default; A to Z; Z to A),
  loading, empty, error (with Retry) and no-match states. The whole card is clickable and opens the detail page; Edit and Delete on the card do not.
* Detail page: full title and description, Edit, Delete (confirm dialog) and a Back link.
* Delete: confirm dialog "Delete <title>? This cannot be undone."; works from the list and from the detail page.
* Toasts: every success and every error uses the existing ToastService. Success wording is fixed and identical everywhere: "Course added", "Changes saved", "Course deleted".
  Error toasts show the message from api-error.ts. Field errors on a form also stay under their inputs.
* Errors shown: field messages under inputs; 404 "That course no longer exists."; network "Cannot reach the server. Is the API running?"
* Every visible button must work. `/design-preview` is gone (page, route and Toast demo buttons deleted, 2026-12-20). The `/` route belongs to the list page.
* Route ids: an id that is not an integer from 1 to 2147483647 (SQL int) counts as "not found" on the detail and edit pages, with no API call.

Stage 1b decisions (additive; the stage 1 endpoints keep working unchanged):

* Course gets BannerColor (string, nullable, one of lilac, blush, sage, sand, sky, butter) and BannerImagePath (string, nullable; holds only the stored file name, never exposed).
* CourseDto gets bannerColor and bannerImageUrl (e.g. /uploads/banners/<guid>.png, or null). CourseInputDto gets bannerColor. Any other colour value -> 400.
* PUT /api/courses/{id} stays a full replace: leaving bannerColor out sets it to null. The Angular form always sends the current value.
* New endpoints:
  * PUT /api/courses/{id}/banner (multipart field "file") -> 200 CourseDto | 400 | 404
  * DELETE /api/courses/{id}/banner -> 204 | 404
* Upload rules:
  * Allowed: PNG, JPEG, WebP only. No SVG. Maximum 2 MB.
  * Check the extension (.png, .jpg, .jpeg, .webp) AND the file signature (magic bytes). Both must agree. Never trust the client's file name or content type.
  * Save under a random GUID name in api/CourseCatalog.Api/uploads/banners. The extension comes from the detected type, not the client name. The folder is gitignored.
  * Serve read-only from /uploads (static files). No directory listing.
  * Delete the old file when a banner is replaced or removed, and when the course is deleted.
  * Order: write the new file, update the row, then delete the old file. If the database step fails, delete the new file.
* Stage 1b API decisions (step 13): static files are mounted at `/uploads/banners` only (not all of `/uploads`), so stage 1c's `uploads/posts` is never served. A JPEG is always saved as `.jpg` (the client may send `.jpg` or `.jpeg`). DELETE banner removes the photo only; the colour stays as the fallback, and it is 204 even if there is no photo.
  Upload 400 errors come back as ProblemDetails with the message under the field `file` ("Photo must be 2 MB or smaller.", "Use a PNG, JPEG or WebP image.", "The file is empty."). Unknown course id is checked first (404). A disk write or read failure returns a 500 ProblemDetails ("Upload failed") with no path.
  If deleting the old file fails after the row is saved, it is logged (file name only) and the request still succeeds. `UploadService` plus `UploadRules` are the shared upload code: stage 1c adds its own `UploadRules`, the banner rules must not change.
* A course with both a photo and a colour shows the photo; the colour is the fallback.
* Banner success toast is "Changes saved". No new success wording.
* Swatches use design tokens. lilac, blush, sage and sand map to the existing tints 1 to 4; sky and butter are two new tokens added in stage 1b.
* Photo errors: too large, wrong file type, and upload failed after the course was saved (the course is kept and the user lands on its edit page to retry). Wording in Project_Plan.md section 8.

Stage 1c decisions (course workspace; additive, the earlier endpoints keep working unchanged; decided 2026-12-20, order: after stage 1b and before stage 2):

* The detail page `/courses/:id` keeps the course card (title, description, banner, Edit, Delete) and gains a workspace below it with two tabs: Posts and Files. The tab is kept in the URL hash (`#posts`, `#files`).
* Topics organise a course's posts (like folders). Topic: Id, CourseId (FK, cascade delete), Name (trimmed, 2 to 60 characters, unique per course ignoring case; a duplicate returns 400 with a field error on `name`).
  Deleting a topic never deletes posts: they move to "No topic" (TopicId set to null).
* Post: Id, CourseId (FK, cascade delete), TopicId (nullable FK, SET NULL), Title (required, trimmed, 3 to 100), Body (optional, max 2000), CreatedAt (UTC, set by the server).
* PostFile: Id (Guid), PostId (FK, cascade delete), OriginalName (max 200, display only, cleaned), StoredName (GUID plus extension), ContentType (from our own map), SizeBytes.
* PostLink: Id (int), PostId (FK, cascade delete), Url (max 2000), Label (optional, max 100). A post can carry up to 5 links as well as up to 5 files.
* Endpoints, all under `/api/courses/{courseId}`:
  * Topics: GET `/topics` (200 `[{ id, name, postCount }]` | 404), POST `/topics` `{ name }` (201 + Location | 400 | 404), PUT `/topics/{topicId}` `{ name }` (204 | 400 | 404), DELETE `/topics/{topicId}` (204 | 404).
  * Posts: GET `/posts` (200, newest first, includes files | 404), POST `/posts` multipart with `title`, `body`, `topicId` (optional), `files`, and `links` (optional, one text field holding JSON like `[{"url":"https://...","label":"..."}]`) (201 + Location | 400 | 404 | 413),
    PUT `/posts/{postId}` JSON `{ title, body, topicId, links }` (204 | 400 | 404; this is how a post moves to another topic, and `links` replaces the whole set of links on the post), DELETE `/posts/{postId}` (204 | 404).
  * Files: GET `/posts/{postId}/files/{fileId}` streams the file with Range support (200 | 206 | 404), DELETE `/posts/{postId}/files/{fileId}` (204 | 404).
* PostDto `{ id, courseId, topicId, title, body, createdAt, files: [{ id, name, sizeBytes, kind, contentType, url }], links: [{ id, url, label, host }] }`. `host` is the link's host name, worked out by the server, for display. `kind` is pdf, video, image, document or text. `url` is the download path under /api.
* Allowed files: PDF, MP4, WebM, PNG, JPEG, WebP, DOCX, PPTX, XLSX, TXT. Not allowed: HTML, SVG, scripts, programs, ZIP.
  Limits: 5 files per post, 50 MB per file, 100 MB per post. Keep your own test videos under 10 MB.
* Upload rules: check the extension AND the file signature (PDF `%PDF-`, MP4 `ftyp` at bytes 4 to 8, WebM `1A 45 DF A3`, PNG, JPEG, WebP headers, DOCX/PPTX/XLSX as a ZIP container with a matching extension, TXT as valid UTF-8 with no zero bytes).
  Never trust the client's file name or content type. Save under a GUID name in `api/CourseCatalog.Api/uploads/posts` (gitignored, not served statically).
  Download only through the controller, with our own content type, `X-Content-Type-Options: nosniff`, and an attachment disposition for everything except PDF, video and images.
  Raise the request size limit for the post endpoint only (the default is about 30 MB). Write the files first, then save the rows; if the database step fails, delete the files just written.
  Delete files when a file, a post or its course is deleted. One shared upload service handles banners and posts (stage 1b banner behaviour must not change).
* Link rules: absolute `http` or `https` URLs only. Reject `javascript:`, `data:`, `file:`, `ftp:` and any URL that carries a user name or password. At most 5 links per post, 2000 characters each, optional label up to 100 characters, no duplicate URL within a post (400 names the link).
  The server never opens or fetches a link. A link is shown as plain text (label, or the URL, plus the host) and opens in a new tab with `target="_blank"` and `rel="noopener noreferrer"`. Never `innerHTML`, no embedded players or iframes.
* Files tab (shown as "Files and links"): lists every file and every link in the course, flattened from the posts. Filter by type (All, PDF, Video, Image, Document, Link), by topic, search by file name, link label or host, sort (Newest, Name A to Z, Largest; links sort as size 0).
  Each row opens or downloads the file, or opens the link, and links to its post. Files can be deleted here; links are edited or removed from their post.
* Posts tab: topic chips with counts (All, each topic, No topic) filter the list; New topic, rename and delete topic (confirm dialog); the post form (title, text, topic, an Add link section with URL and optional label and a Remove per link, choose files with a Remove per file, progress bar with Cancel); posts newest first.
  A PDF opens in a new tab, a video plays in the page with controls and a Download link, an image shows as a preview, other files download. Post text is plain text, never HTML.
* Edit post (inline): title, text, topic and links. To add or replace files, delete the file or the post and upload again.
* Toast wording (stage 1c only, additive): "Post added", "Post saved", "Post deleted", "File deleted", "Topic added", "Topic renamed", "Topic deleted". Stage 1 wording does not change.
* Left out on purpose: comments, thumbnails, video conversion, virus scanning, resumable uploads, cloud storage, drag-and-drop reordering, adding files to an existing post.

Stage 1c step 14 decisions (2026-12-21; additive to the stage 1c decisions above, where they differ these win):

* Topic to Post is `NO ACTION` in the database (EF `ClientSetNull`), not SET NULL. SQL Server rejects ON DELETE SET NULL here because Course already reaches Post through Topic (error 1785, multiple cascade paths). The behaviour you decided is unchanged: deleting a topic never deletes posts. Step 15's topic delete sets `TopicId` to null on that topic's posts and then deletes the topic, in one transaction. Course to Topic and Course to Post still cascade, and Post to PostFile and PostLink cascade.
* Topic name is unique per course ignoring case: unique index on (CourseId, Name) and the column uses the explicit collation `SQL_Latin1_General_CP1_CI_AS`. Step 15 checks for a duplicate first (400 on `name`) and treats a unique-index violation as the same 400.
* Course delete: hide, then files, then rows. `Course.DeletedAt` (UTC, nullable) is set and saved first, so the course vanishes from every endpoint at once. Then every post file is deleted, then the banner file, then the course row (the database removes its topics, posts, file rows and link rows). The request returns 204 once the course is hidden. If a file cannot be deleted or the row delete fails, the course stays hidden and `CourseDeletionService.SweepAsync` finishes it at the next API start (no timer). A delete of an already hidden course is 404.
* Every course lookup uses `DeletedAt == null` (`FindActiveAsync` in `CoursesController`). The workspace endpoints in steps 15 and 16 must load their course the same way, so a hidden course is 404 for topics, posts and files too.
* `Post.CreatedAt` is read back as UTC (value converter), so the JSON ends in `Z`.
* Shared upload service: the extension picks the type, then the file's own bytes must match it (signature; for DOCX, PPTX and XLSX also the ZIP's entry names; for TXT the whole file as UTF-8 with no zero bytes). `UploadCheck` carries the type, which holds the saved extension, our own content type and the kind. `UploadBatch` records the files written for one request and `Abort()` deletes them if the database step fails. `UploadService.CleanDisplayName` cleans `OriginalName`. `UploadRules.Post` and `PostUploadLimits` (5 files, 100 MB per post) exist now but nothing calls them until step 16. `UploadRules.KindOf(contentType)` gives the kind for a stored content type. `uploads/posts` is created at start-up and is not served statically.

Stage 1c step 15 decisions (2026-12-21; topics API):

* `TopicsController` at `/api/courses/{courseId}/topics` with `TopicDto { id, name, postCount }` and `TopicInputDto { name }` (trimmed on binding). Check order on every endpoint: course (404, hidden courses count as missing), then topic (404; a topic of another course is 404 too), then the name (400).
* Topic 400s come back under the lowercase field `name` (like `file`): blank or missing "Name is required.", 1 or 61+ characters "Name must be 2 to 60 characters.", duplicate "A topic with that name already exists." (checked against the case-insensitive column, plus a catch for a unique-index race, SQL error 2601 or 2627). A topic can be renamed to its own name in another case.
* GET returns topics A to Z by name with `postCount`. POST returns 201 with body `{ id, name, postCount: 0 }` and `Location` `/api/courses/{courseId}/topics/{id}` (there is no GET for one topic). PUT is 204. DELETE sets `TopicId` to null on the topic's posts and deletes the topic in one transaction, then 204.
* 404 ProblemDetails titles: "Course not found" and "Topic not found". Angular's `toApiError` still maps every 404 to "That course no longer exists."; the workspace services (step 17) must tell a missing topic from a missing course.

Stage 1c step 16 decisions (2026-12-21; posts and files API):

* `PostsController` at `/api/courses/{courseId}/posts`: GET list, POST (multipart), PUT `/{postId}`, DELETE `/{postId}`, GET and DELETE `/{postId}/files/{fileId}`. DTOs only (`PostDto`, `PostFileDto`, `PostLinkDto`, `PostCreateFormDto`, `PostUpdateDto`, `LinkInputDto`). Check order: course (404, hidden courses count as missing), then post and file (404; titles "Course not found", "Post not found", "File not found"), then the fields (400). The form and JSON DTOs have no annotations, so the 404 always comes first.
* Every field problem is collected and returned in one 400, under lowercase fields: `title` ("Title is required.", "Title must be at least 3 characters.", "Title must be 100 characters or fewer."), `body` ("Body must be 2000 characters or fewer."; a blank body is stored as null), `topicId` ("That topic does not belong to this course."), `links`, `files`.
* Files: more than 5 gives "You can attach up to 5 files."; every bad file gets its own message `"<name>: <reason>"` (reasons come from `UploadRules.Post`); a total over 100 MB gives "The files together must be 100 MB or smaller."; an empty form part with no name is ignored. POST has its own limit, 105 MB (`[RequestSizeLimit]` and `[RequestFormLimits]`); above that Kestrel answers 413 and some clients show a connection reset instead. Files are written first through an `UploadBatch`, then all rows in one `SaveChanges`; any failure deletes the files written in that request. A disk error is a 500 ProblemDetails "Upload failed" with no path. Created post: 201, `Location` is the post's own URL (there is no GET for one post, same as topics).
* Links (`PostLinkValidator`, pure code, nothing is fetched): the text must start with `http://` or `https://` (this refuses `javascript:`, `data:`, `file:`, `ftp:` in one rule), no spaces, 2000 characters at most, no user name or password (also `https://@host`), label 100 at most (blank becomes null), at most 5, no duplicate (compared as the normalised address, so host case and a trailing slash do not matter). Messages name the link: `Link 3 (https://exa...): <reason>`. The stored URL is the trimmed text as typed; `host` is `Uri.Host`. The `links` form field must be JSON, otherwise 400 on `links`.
* PUT is a full replace: title, body, topicId and the whole set of links. Leaving `links` out removes every link (Angular always sends the current list). Link rows are deleted and re-created, so their ids change. Files are never changed by PUT.
* GET list: newest first; files A to Z by name; links in the order they were added. Each file has `url` = `/api/courses/{courseId}/posts/{postId}/files/{fileId}`.
* GET file: `FileStreamResult` with range processing (206), our own content type, `X-Content-Type-Options: nosniff`; inline for pdf, video and image, attachment for everything else; the name is encoded with `SetHttpFileName`. The file is opened with `FileShare.Read | Delete`. A row whose file is missing on disk is a 404, not a 500.
* DELETE post and DELETE file remove the rows first, then the files. A file that cannot be deleted is logged by name only and the request still returns 204.

Stage 1c step 17 decisions (2026-12-21; Angular models and services):

* New in `web/src/app/courses/`: `topic.model.ts`, `post.model.ts`, `topic.service.ts` (`list`, `create`, `rename`, `delete`), `post.service.ts` (`list`, `create`, `update`, `delete`, `deleteFile`) and `post.utils.ts` (pure helpers). Screens call these services, never `HttpClient`. `apiOrigin` was already in both environment files.
* `PostService.create(courseId, input)` returns `Observable<PostUploadEvent>`: `{ kind: 'progress', loaded, total, percent }` events (percent is null when the total is unknown), then one `{ kind: 'done', post }`, then it completes. It sends `FormData` (`title`, `body`, `topicId`, `links` as JSON text, `files`) with `reportProgress` and `observe: 'events'`, and never sets Content-Type. Body, topic and links are left out of the form when empty. Unsubscribing cancels the request (this is Cancel). `update()` always sends `links` (leaving it out removes every link).
* `fileSrc(url)` puts `environment.apiOrigin` in front of a file's `/api/...` url. `bannerImageSrc` is unchanged.
* `checkLinks`, `checkFiles`, `formatBytes`, `fileKind`, `linkHost`, `toLibraryItems`, `filterFiles`, `sortFiles` are pure and mirror the API rules (counts, sizes, extensions). `checkFiles` reports size before type, like the API. The API stays the authority.
* The Files tab filter "Document" also matches TXT files (kind `text`), because the filter list has no Text entry.
* `toApiError`: 413 is "That upload is too large." everywhere except the banner endpoint, which keeps "The photo is too large." (stage 1b wording does not change). A 404 whose ProblemDetails title is "Topic not found", "Post not found" or "File not found" says "That topic no longer exists.", "That post no longer exists." or "That file no longer exists."; any other 404 still says "That course no longer exists." A 400 shows the first field message the server sent; the topic messages (including the duplicate) arrive under `name`.

Stage 2 decisions:

* ASP.NET Core Identity built-in API endpoints with bearer tokens under /api/auth (register, login, refresh). Verify in current docs.
* Course.OwnerId set by the server from the token, never in a DTO. Queries filter by the caller.
* Another user's course id returns 404. No token returns 401.
* Stage 2 starts only after the tag `stage-1c-complete` exists.
* Identity API endpoints with bearer tokens under `/api/auth` (`register`, `login`, `refresh`); email and password only. No roles, email confirmation, password reset or social login.
* `Course.OwnerId` (string, required, FK to the Identity user, indexed), set from the token, never in a DTO. Topics, posts, links and files belong to the course owner.
* One shared owner-aware course lookup (`DeletedAt` is null AND `OwnerId` is the caller) used by `CoursesController`, `TopicsController`, `PostsController` and the banner endpoints. Someone else's course, topic, post, file or banner is 404. No token is 401.
* Post file downloads use short-lived signed links: an owner-checked `POST /api/courses/{courseId}/posts/{postId}/files/{fileId}/link` returns `{ url }` with a token valid for 5 minutes for that one file; `GET` file accepts that token or the owner's bearer token; any other token problem is 404. Range, `nosniff`, our own content type and the attachment rules stay as they are.
* Banners stay served by unguessable file name, no token, and the README says so.
* Existing stage 1 rows: delete every course in the app first; the migration invents no owner.
* Session expiry: one refresh, then sign out with the toast `'Your session expired. Sign in again.'`
* Angular: AuthService (signals), interceptor, auth guard, guest guard. Tokens in localStorage (documented trade-off).
* Sign-in and register pages: split layout from section 10.3 of the prompt pack, no shell header on them.

Secrets: none in the repo. Local SQL Express uses Windows auth. Never commit passwords.
  Design: see section 4b.

## 4b. Design

Mood: whimsical blush bathroom: pearly square tiles, rising soap bubbles and twinkling glints; cocoa text, one plum accent, springy rounded cards and pill buttons. Playful motion, calm colour.
Taken from four reference sites (feel only, nothing copied): dusty-soft palette, pill controls and big radii, Classroom-style card (tinted band, initial badge, action footer), one strong action colour.
All tokens live in `web/src/styles.scss`. Screens and components use only these tokens and the pieces below. No raw colours, sizes or shadows.

* Colours: `--color-bg` #FBF3F1, `--color-surface` #FFFFFF, `--color-text` #3B2A2A, `--color-muted` #6B5757, `--color-accent` #7B4B6E (hover #653B5A, text on it `--color-on-accent` #FFF), `--color-danger` #B3261E (hover #8F1D17, `--color-danger-soft` #FDECEB), `--color-border` #EAD9D5, `--color-border-strong` #9A8585 (inputs), `--color-focus` \= accent, card band tints `--color-tint-1..4`, backdrop `--color-tile-a/b`, `--color-grout`, `--color-bubble`, `--color-sparkle-1..3`.
* Motion: `--ease-spring`, `--duration-fast/base/slow`. A global `prefers-reduced-motion` rule shortens all animation and transitions.
* Fonts: `--font-display` Macondo Swash Caps (Google Fonts, SIL Open Font License) for headings and the card badge letter, self-hosted from `web/public/fonts/macondo-swash-caps.woff2` via `@font-face` in `styles.scss`. One weight only (Regular), so headings use weight 400 and `font-synthesis: none`. `--font-body` Nunito Sans, still loaded by the Google Fonts link in `web/src/index.html`; `ng build` fetches that CSS to inline it, so a production build needs internet until body text is self-hosted too. No underline under the page title.
* Type scale: `--text-sm` .875rem, `--text-base` 1rem, `--text-lg` 1.125rem, `--text-xl` 1.5rem, `--text-2xl` fluid 1.75 to 2.75rem.
* Spacing: `--space-1..8` \= .25, .5, .75, 1, 1.5, 2, 3, 4 rem.
* Shape and depth: `--radius-sm/md/lg/pill` \= .5, .75, 1.25rem, 999px; `--shadow-sm`, `--shadow-md`; `--container-max` 70rem.
* Global in styles.scss: base element styles, input/textarea (use `aria-invalid="true"` and `.field-error` for errors), `.container`, `.course-grid` (auto-fill, min 17rem, one column at 360px), `.visually-hidden`, `.skip-link`.
* Pieces (`web/src/app/ui/`): `Button` (`button[appButton]` / `a[appButton]`, `variant` primary|secondary|danger|danger-outline; `danger` is the filled confirm button for dialogs, `danger-outline` is for cards and rows), `CourseCard` (inputs title, description, tone 1..4; outputs edit, delete), `Dialog` (native `<dialog>`, `[(open)]`, `heading`, footer buttons marked `dialogAction`), `EmptyState` (heading, message, projected action), `LoadingState` (skeleton grid, `count`), `ErrorBanner` (message, `retryable`, output retry), `Backdrop` (fixed bath-tile background, bubbles, glints, aria-hidden; used once in the shell), `Toasts` + `ToastService` (`show(message, 'success'|'error')`, polite live region, auto-dismiss). `Dialog` also has `dismissible` (false blocks Esc and backdrop click while a request runs). Cards take `[style.--i]` for the staggered entrance.
* Shell: skip link, rounded hero band (app name, tagline, Add course), centred `<main>`.
* Accessibility: all text pairs checked at 4.5:1 or better and UI borders at 3:1 by script; axe-core clean at 360px and 1440px; 44px minimum button height; focus ring on `:focus-visible`; motion respects `prefers-reduced-motion`.
* The temporary `/design-preview` page is deleted. The `ui/` pieces stay.

## 5. Status (2026-12-21)

* Scaffold done (`api/CourseCatalog.Api` and `web/`).
* `Course` model, `AppDbContext`, `InitialCreate` migration, and `CourseCatalogDb` database update completed and verified in SSMS (`dbo.Courses` schema confirmed).
* `CoursesController`, `CourseDto`, `CourseInputDto` (title trimmed on binding), `AngularDev` CORS policy, `docs/api-tests.http` and root `README.md` written.
* API tested by hand against SQL Express; screenshots in `docs/api-test-screenshots.md`.
* Design tokens, app shell, UI pieces and the `/design-preview` page done (section 4b). Dev build and unit tests pass; contrast and axe checks clean; looked at 360px and 1440px. Production `ng build` not run (it needs internet for the font link).
* Angular data layer done: `courses/course.model.ts`, `course.service.ts` (`@Service`, base URL from `environment.apiUrl`), `api-error.ts` (`toApiError`), `provideHttpClient()` in `app.config.ts`. Specs with `HttpTestingController` pass (15 tests total). No screen calls the API yet. Not yet run against the real API.
* Scope changed (docs only so far, no code): stage 1 now includes search, sort, toasts, a detail page and every button working; stage 1b (banners) follows; stage 2 stays last. See section 4 and Project_Plan.md.
* List page done: `courses/course-list-page.*` at `/` (loading, error with Retry, empty, no-match, search, sort), pure `filterCourses`/`sortCourses` in `courses/course-list.utils.ts`, clickable cards (stretched title link, `link` input on `CourseCard`), header Add course goes to `/courses/new`. Routes `/`, `courses/new`, `courses/:id`, `courses/:id/edit` all exist. Delete on cards does nothing yet. Dev build and 36 unit tests pass; checked in a browser against a mocked API at 360px and 1440px (axe clean, keyboard focus ring on the card, Edit and card click navigate). Not yet run against the real API.
* Add/edit form done: `courses/course-form-page.*` for `/courses/new` and `/courses/:id/edit` (reactive form, trimmed validators in `course-form.validators.ts` matching the API, messages after touch or submit, server 400 field errors under the field, Save disabled while saving, toasts "Course added" and "Changes saved", 404 shows "That course no longer exists." with a Back link). 52 unit tests pass; browser check against a mocked API at 360px and 1440px (axe clean). Not yet run against the real API.
* Delete done on the list page: Delete on a card opens the `Dialog` ("Delete <title>?" and "This cannot be undone."), Cancel and Delete are disabled while the request runs, success removes the card (exit animation, focus moves to the page heading) and toasts "Course deleted", 404 removes the card and shows the error toast "That course no longer exists.", network or server error keeps the card, closes the dialog and shows an error toast. A failure shows a banner or a toast, never both (list load error, form load error and form 404 are banner only). Backdrop changed from candy stripes to bath tiles. 64 unit tests pass; checked in a browser against a mocked API. Not yet run against the real API.
* Detail page done: `courses/course-detail-page.*` at `/courses/:id` (replaces `PlaceholderPage`, which is deleted). Banner band in the same tone as the card, badge, full title, full description with line breaks kept (`white-space: pre-line`, muted italic "No description" when empty), Edit to `/courses/:id/edit`, Delete with the same `Dialog` (success: toast "Course deleted" and back to `/`; 404: error toast and back to `/`; network or server error: stay, close dialog, error toast), Back to courses link. Loading state; 404 or a non-numeric id shows "That course no longer exists." with Back to courses; network error shows `ErrorBanner` with Retry. Load failures are banner only, no toast. 77 unit tests pass; checked in a browser against a mocked API at 1200px. Not yet run against the real API.
* Step 11 (test stage 1) done on the code side: added specs for `filterCourses`, `sortCourses` (special characters, ties, empty list, accents), the title and description rules (2, 3, 100, 101, 500, 501 and 10,000 characters), `toApiError` (string fields, null body, other statuses) and `CourseService` (404, 400 and network errors reach the caller). `ng test` passes: 103 tests (tested). `ng build --configuration development` compiles (built). API: all 11 cases passed when you ran `docs/api-tests.http` by hand (`docs/api-test-screenshots.md`); not re-run in this step because the API did not change. Results are in `docs/Test_Matrix.md`; the browser columns are still blank for you to fill in.
* Step 12 (break-it pass and clean up): found and fixed one break by reading the code: `/courses/99999999999999999999` and its `/edit` twin called the API with a number too big for `int` and showed a raw validation message. Now they show "That course no longer exists." with no API call (guard in `course-detail-page.ts` and `course-form-page.ts`, specs in both). Everything else in the break-it list is covered by code that already guards it (see `docs/Test_Matrix.md` section 4). Removed `/design-preview`: `web/src/app/pages/`, its route in `app.routes.ts`, and the Toast demo buttons that lived on that page. README rewritten (prerequisites, create the database, run the API, run Angular, run tests). Not done: walking every button in a browser, stopping the API mid-use, 360px and keyboard passes. Those need your machine.
* Production `ng build` not run (needs internet for the font link).
* Stage 1c planned (docs only, 2026-12-20): decisions for the course workspace (topics, posts, files, Files tab, toast wording, upload rules) are in section 4 and in Project_Plan.md. No code written. It starts after the `stage-1b-complete` tag.
* Step 13 (stage 1b API, 2026-12-20): written, **not compiled and not run** (no .NET SDK where I work). `Course` has `BannerColor` and `BannerImagePath`; `CourseDto` has `bannerColor` and `bannerImageUrl`; `CourseInputDto` has `bannerColor` (null or one of the six names, else 400). New `Services/UploadService.cs` and `Services/UploadRules.cs` (extension and signature checks, 2 MB, GUID save, safe delete). `PUT` and `DELETE /api/courses/{id}/banner` added to `CoursesController`; course delete also removes the file. `Program.cs` registers the service, creates `uploads/banners` and serves it read-only at `/uploads/banners`. `.gitignore` ignores the folder's contents. The migration `AddCourseBanner` is generated on your machine by the check block (not in the zip). Angular untouched.
* Step 14 (banner API tests, 2026-12-20): `docs/api-tests.http` extended with requests 12 to 29, kept small on purpose (the exercise needs CRUD plus an error state; banners are our extra). Colour: POST purple 400, POST sage 201, PUT purple 400. Photo: PNG, JPEG, WebP upload 200 (each replace removes the old file, proved by a GET on the old `/uploads/banners/...` url returning 404); rejected with 400: a text file renamed .png, a file over 2 MB, no file part, an SVG; id 99999 404; DELETE banner 204 and the file is gone; DELETE course and the file is gone. Test images in `docs/test-files/` (1.7 KB PNG, 2.8 KB JPEG, 0.8 KB WebP, a text file named .png, a tiny SVG). The image signatures were checked with a script; the requests themselves are **not run** (no .NET SDK or SQL Server where I work), so there are no real status codes yet. `docs/test-files/too-large.png` is generated on your machine (gitignored). Not covered on purpose: PUT with colour sage, DELETE banner on an unknown id, an extension/signature mismatch with an allowed extension (the same signature check as the text-renamed-png case).
* Step 15 (stage 1b browser audit, 2026-12-20): re-ran the stage 1 button audit (23 rows) and the new stage 1b rows in headless Chromium against the built dev app and a **stand-in API** (a small Node server with the same contract and upload rules as section 4; it is not the .NET API, because there is no .NET SDK where I work). New rows: swatches (add form, edit form, detail page, Clear colour), Upload photo, Remove photo (Cancel keeps it, Save removes it, removing a not-yet-saved choice sends nothing), replace a photo (PNG to JPEG to WebP, each old file gone), upload with the API stopped, too-large photo (2 MB + 1 byte refused, exactly 2 MB accepted), wrong file type (SVG, TXT, GIF refused in the browser; a text file and a JPEG named .png get past the browser and are caught by the API), and upload failing after the course saved (add form with API 500, edit form with API 500, add form with the connection dropped). 35 of 35 rows passed (tested in a browser, stand-in API); the toast text seen for each row is in `docs/Test_Matrix.md` section 5. Bug found and fixed: the photo-failed-after-save toast was missing "Try again." from Project_Plan.md section 8 (`course-form-page.ts` and its two specs). `ng test` passes: 148 tests (tested). `ng build --configuration development` compiles (built). Production `ng build` still not run to the end: here it stops only at the Google Fonts fetch, which needs internet. README now documents the uploads folder, the 2 MB limit and the accepted types. Not covered: the real API on SQL Express, and 360px, keyboard and axe passes on the new swatch and photo controls.
* Step 14 (stage 1c data model and shared upload service, 2026-12-21): written. New `Models/Topic.cs`, `Post.cs`, `PostFile.cs`, `PostLink.cs`; `Course` gains `DeletedAt`; `AppDbContext` has the four new sets, the unique case-insensitive topic name, the delete behaviours and the UTC converter (decisions above). `UploadRules`/`UploadService` extended (types carry content type and kind, `UploadRules.Post`, `UploadBatch`, `CleanDisplayName`); the banner rules and the banner endpoints' code are unchanged. New `CourseDeletionService` (hide, files, rows, start-up sweep); `CoursesController` uses it for DELETE and hides deleted courses everywhere; `Program.cs` registers it, creates `uploads/posts` and runs the sweep. `.gitignore` ignores `uploads/posts/*`. `docs/sql/step14-workspace-check.sql` added. **Tested:** `UploadRules` and `UploadService` were compiled with the .NET 10 SDK in a scratch project and run through 48 checks (all passed): the stage 1b banner cases with `docs/test-files` (png, jpg, jpeg name, webp, text named .png, svg, wrong extension, empty, 2 MB + 1, exactly 2 MB), the 10 post types, rejected html, svg, exe, zip and look-alike Office files, TXT edge cases (BOM, zero byte, UTF-16, a character split across a read chunk), batch Abort and Complete, `TryDelete`, `CleanDisplayName`. **Not compiled, not run:** the models, `AppDbContext`, `CourseDeletionService`, `CoursesController`, `Program.cs` (the EF packages cannot be restored where I work), the migration (generated on your machine), the SQL script, and the banner requests 12 to 29 (they need SQL Express). Afterwards you ran the migration and `docs/sql/step14-workspace-check.sql` on SQL Express: all four checks printed PASS (2026-12-21).
* Step 15 (topics API, 2026-12-21): written. New `Controllers/TopicsController.cs` (GET, POST, PUT, DELETE under `/api/courses/{courseId}/topics`), `Dtos/TopicDto.cs`, `Dtos/TopicInputDto.cs`; decisions in the step 15 block of section 4. `docs/api-tests.http` has requests 30 to 45 (16 requests: create with a trimmed name, duplicate in another case, blank, 1 and 61 characters, rename, rename to an existing name, list, delete with posts attached, unknown course, unknown topic, clean-up). `docs/api-test-screenshots.md` has a new Topics section (screenshots 18 to 29, placeholder images, results "Not run"). `docs/sql/step15-topic-delete-check.sql` seeds two posts and checks they survive with `TopicId` NULL, because posts cannot be created through the API until step 16. **Not compiled, not run:** the controller needs the EF packages, which cannot be restored where I work, and there is no SQL Express here, so requests 30 to 45, the SQL script and screenshots 18 to 29 have **no real results yet**; the status codes in the request titles are what the code should return.
* Step 16 (posts and files API, 2026-12-21): written. New `Controllers/PostsController.cs`, `Services/PostLinkValidator.cs`, `Dtos/PostDto.cs`, `PostCreateFormDto.cs`, `PostUpdateDto.cs` (decisions in the step 16 block of section 4). No migration, no `Program.cs` change, the upload service and rules are unchanged. `docs/api-tests.http` has requests 46 to 69 (24 requests, kept to the necessary cases: 5 refused links in one request, 4 bad files in one request). New samples in `docs/test-files/`: `sample.pdf`, `sample.mp4` (2 s, H.264 and AAC), `sample.webm` (VP8 and Vorbis), `sample.png`, `sample.docx`, `sample.txt`, and bad ones `html-renamed.pdf`, `program-renamed.pdf` (only starts with `MZ`, not a program), `archive.zip`. `docs/api-test-screenshots.md` has a new section with screenshots 30 to 37 (placeholder images, results "Not run yet"). **Tested:** the sample files only: a script that mirrors the upload rules accepts the six valid ones and rejects the four bad ones (with `icon.svg`), `ffprobe` read the MP4 and WebM, `pypdf` read the PDF. **Not compiled, not run:** all the C# (no .NET SDK or SQL Server where I work), so requests 46 to 69 and screenshots 30 to 37 have **no real results yet**; the status codes in the request titles are what the code should return. Not covered on purpose: a total over 100 MB, the 413 above 105 MB, the attachment disposition of a non-inline download, a topic deleted between the check and the save.
* Step 17 (stage 1c Angular models and services, 2026-12-21): written. New `topic.model.ts`, `post.model.ts`, `topic.service.ts`, `post.service.ts`, `post.utils.ts`; `api-error.ts` extended (decisions in the step 17 block of section 4). No screen changed, no environment file changed, no API change. **Tested:** `ng test` passes: 241 tests (148 before; new specs `topic.service.spec.ts`, `post.service.spec.ts`, `post.utils.spec.ts`, and more cases in `api-error.spec.ts`), run with the real `HttpTestingController`, including a progress event, a cancel, no Content-Type, and every 400, 404, 413 and network case. **Built:** `ng build --configuration development` compiles. **Not run:** production `ng build` (needs internet for the Google Fonts link), and nothing was run against the real API: the services and the file rules have only been checked against a mocked HTTP layer and against the API code by reading it.
* Step 18 (Posts tab, 2026-12-21): written. New `web/src/app/courses/workspace/`: `workspace` (tabs, URL hash), `posts-tab`, `topic-bar`, `post-form`, `post-fields`, `link-editor`, `post-card`, `_shared.scss`, `workspace.spec.ts` (7 specs). First `npm test` and `npm run build` on your machine failed (`PostsTab.fetch` was missing); added, not yet rebuilt. Follow-up: the card and workspace are centered, and the post form opens from a "New post" button (Close keeps the draft; a successful post closes it); not yet tested or built. On the detail page, Edit and Delete now sit behind a "Course options" (⋮) button (asked for later; list cards unchanged); not yet tested or built. `course-detail-page` shows the workspace under the card; its spec ignores the workspace requests. Files tab is a placeholder. Decisions: counts on chips come from the loaded posts; a link typed but not added is added on Post or Save; Cancel toasts "Upload cancelled."; the list is re-read quietly after every change. Two small API changes: CR LF in post text is stored as LF (multipart sends each new line as two characters), and GET file takes `?download=true` to send PDF, video or image as an attachment (the `download` attribute is ignored across origins). **Tested:** nothing. **Built:** nothing (no packages could be installed, so only a TypeScript syntax and template tag check). **Not run:** `npm test`, `npm run build`, `dotnet build`, browser, 360px, keyboard, axe.
* Step 19 (Files and links tab, 2026-12-21): written. New `workspace/files-tab.*` and `workspace/workspace-data.ts` (topics and posts, shared by both tabs; `posts-tab` now reads it). The tab is labelled "Files and links" (hash still `#files`). Files are flattened from the posts, no new endpoint, with `filterFiles` and `sortFiles`. PDF, video and image rows say Open (new tab); other files Download. "Go to post" switches tab, clears a topic chip that hides the post, scrolls and focuses it. The count "Showing X of Y files" includes links. 4 more specs in `workspace.spec.ts`. Step 18's app build compiled on your machine; its `npm test` result has not been reported. Step 19 **not tested, not built** (TypeScript syntax and member check only). **Not run:** `npm test`, `npm run build`, browser, 360px, keyboard, axe.
* Step 20 (workspace specs, matrix, README, 2026-12-21): written. `workspace.spec.ts` gains 5 specs (add a topic with a blank-name check, a disallowed file and Remove file, add and remove a link with the bad-link and duplicate messages, edit a post and Save, Files tab type filter and Largest sort), 17 in that file now. **Tested:** `npm test -- --watch=false` passes: 259 tests (254 before). **Built:** `ng build --configuration development` compiles; production `npm run build` still stops only at the Google Fonts fetch (no internet where I work), run it on your machine. `docs/Test_Matrix.md` has section 6 (28 workspace rows, each marked Tested, Read or Not run, with blank browser columns for you) and section 7 (the trimmed evidence list: 5 API tests and 5 screenshots; the full set stays in the repo). README now covers the uploads folder, allowed types, limits, links and how to try `docs/test-files`. **Not run:** a single button in a browser, the real file picker, video playback, 360px, keyboard, axe, and any API request. Rename and Delete topic, Edit Cancel and the Open and Download links are checked by reading only (no spec). Steps 15 and 16: the summary table in `docs/api-test-screenshots.md` now says Pass for every request (30 to 36) and `docs/screenshots` holds real images (I opened number 37, a real 204 response); I read that, I did not re-run any request.
* Stage 1c is done (tag `stage-1c-complete` required before starting stage 2). Stage 2 is next.
* Step 21 (stage 2 Identity API & bearer tokens, 2026-12-21): written, **not compiled and not run** (no .NET SDK or SQL Express here). Added `Microsoft.AspNetCore.Identity.EntityFrameworkCore` `10.0.*` to `CourseCatalog.Api.csproj`; `AppDbContext` derives from `IdentityDbContext<IdentityUser>` calling `base.OnModelCreating(modelBuilder)` first (preserving topic collation, unique index, delete behaviours and UTC converter); `Program.cs` registers `AddIdentityApiEndpoints<IdentityUser>()`, `AddEntityFrameworkStores<AppDbContext>()`, `UseAuthentication()` before `UseAuthorization()` after `UseCors`, maps `/api/auth`, and adds a Bearer security scheme in OpenAPI/Swagger UI. No controllers, `Course` model, or Angular files touched. Fixed `CS0234` in `Program.cs` for `Microsoft.OpenApi` v2 (`OpenApiSecuritySchemeReference`, `IOpenApiSecurityScheme`). Migration `AddIdentity` is generated on your machine.
* Step 22 (stage 2 per-user ownership & [Authorize], 2026-12-21): written, **not compiled and not run** (no .NET SDK or SQL Express here). Added `Course.OwnerId` (required FK to `IdentityUser` with `Restrict`, indexed, never in DTOs), `CourseAccessService` shared lookup (`DeletedAt == null && OwnerId == caller`), `[Authorize]` on `CoursesController`, `TopicsController`, and `PostsController`, and caller-scoped `DeleteAsync` while keeping `SweepAsync` unfiltered across all owners. `GET` file now requires the owner's bearer token (app video/download links stop working until step 24). Fixed two unescaped string literals in `PostsController.cs` (`\n` and `\"` quotes in JSON error message). Migration `AddCourseOwner` is generated locally after deleting all Stage 1 courses and confirming `SELECT COUNT(*) FROM Courses` is `0`.
* Step 23 (stage 2 signed post file links, 2026-12-21): written, **not compiled and not run** (no .NET SDK or SQL Express here). Added `Services/PostFileLinkService.cs` using `ITimeLimitedDataProtector` (5-minute lifetime, bound to `courseId|postId|fileId`), `PostFileLinkDto` in `Dtos/PostDto.cs`, `POST /api/courses/{courseId}/posts/{postId}/files/{fileId}/link` (owner-checked, returns `{ url }`), and updated `GET` file to accept either the owner's bearer token or a valid `?t=` token for that exact file (missing/expired/tampered/wrong-file -> 404; keeps Range 206, content type, `nosniff`, inline/attachment rules, and `?download=true`). Verified `Program.cs` has no `UseHttpLogging()` so query strings are not logged by default. Added requests 70 to 78 to `docs/api-tests.http`. No Angular changes.
* Step 25 (stage 2 test file fix, wrong-user tests, 2026-12-22): **docs only, nothing compiled or run** (no .NET SDK or SQL Express here). The API code was re-read and is correct; the failures came from `docs/api-tests.http`. Causes: (1) Stage 2 reused `postCourseId`, `postFilesId`, `pdfId` and `mp4Id` from Stage 1, but request 69 deletes that course, so every Stage 2 request got 404; (2) `signedPdfUrl`, `signedMp4Url`, `signedFileUrlA`, `courseAId`, `postAId` and `fileAId` were hard-coded placeholders (course 1, an all-zero file id, an empty token) and no request saved the minted url; (3) request 75 sent a bearer token, so "no token" returned 200; (4) Setup 0a-0d and requests 79-82 registered and logged in twice, and the second logins were never named. Fix: Stage 2 is now requests 70 to 95 in four parts (A fixtures: course and a post with MP4 and PDF made by User A; B signed links 72 to 79; C the five wrong-user tests 80 to 93; D expiry 94 and cleanup 95). Every id and url is saved with `# @name` and `@var = {{name.response.body...}}`. Only auth setup stays at the top of the file. Request 78 needs the token pasted into `@pdfToken` by hand (a .http file cannot split a string) and request 94 must be sent 5 minutes after 72. Test 4c adds one character to the end of a real token. `docs/api-test-screenshots.md` has the new request numbers, one run-order table, the Stage 2 summary (all "Not run") and fixed stray markup (`&#x20;`, doubled image tags, `media/` paths). Logging check: `appsettings.json` sets `Microsoft.AspNetCore` to Warning and `Program.cs` has no `UseHttpLogging()`, so the `?t=` token is not written to the API log. A reverse proxy or IIS log in front of the API would write it. Handoff: `docs/HANDOFF.md`.
* Step 26 (stage 2 Angular auth client, 2026-12-22): written. New `web/src/app/auth/`: `auth.service.ts` (`AuthService`: signals `currentUser` and `isSignedIn`; `register`, `login`, `logout`, `refresh`, plus `restore` and `accessToken`; URLs from `environment.apiOrigin` + `/api/auth`; session `{ email, accessToken, refreshToken }` saved in localStorage under `courseCatalog.session`, every read and write in try/catch; `refresh()` shares one in-flight request), `auth.interceptor.ts` (adds `Authorization: Bearer` to calls under `apiOrigin/api/` except `/api/auth/login`, `/register`, `/refresh`, never `/uploads`; on a 401 one refresh then one retry; a call that failed with an old token after another call already refreshed is just sent again; refresh failure, or a 401 on the retry, signs out, toasts `Your session expired. Sign in again.`, goes to `/login` with `returnUrl`, only once for parallel calls), `auth.guards.ts` (`authGuard` on the four course routes, `guestGuard` on `/login` and `/register`), and plain placeholder `login-page.ts` and `register-page.ts` (real pages: step 27). `app.config.ts` uses `withInterceptors([authInterceptor])` and `provideAppInitializer` to restore the session before the first navigation. `api-error.ts`: a 401 from `/api/auth/login` is `Wrong email or password.`; a 400 from `/api/auth/register` maps Identity error codes to fields (`DuplicateUserName` or `DuplicateEmail` to `email` "That email is already registered.", `InvalidEmail` to `email` "Enter a valid email address.", every `Password*` code joined under `password`). `PostService.fileLink(courseId, postId, fileId)` returns the signed link as a full URL (`apiOrigin` + the API's `url`). No page and no existing screen changed. **Tested:** `npm test -- --watch=false` passes: 319 tests in 19 files (new this step: `auth.service.spec.ts` 18, `auth.interceptor.spec.ts` 19, `auth.guards.spec.ts` 11, and more cases in `api-error.spec.ts` and `post.service.spec.ts`), with `HttpTestingController`. **Built:** `ng build --configuration development` compiles. **Not run:** production `ng build` (needs internet for the font link), a browser, and anything against the real API. **Register 400 shape is not verified:** the repo has no recorded register 400 (only the login 401, screenshot 47: ProblemDetails with `detail` "Failed"). The mapping follows the Identity API's documented behaviour (`errors` keyed by Identity error code); run a duplicate email and a weak password against `/api/auth/register` in Swagger and check the keys before step 27.

## 6. Next

* [x] Scaffold `api/` and `web/` (Swagger UI, EF packages, `.gitignore`, README skeleton).
* [x] `Course` model, `AppDbContext`, `InitialCreate` migration, update database.
* [x] `CoursesController` with DTOs, validation, CORS, `docs/api-tests.http`.
* [x] Design system and app shell (tokens, pieces, `/design-preview`).
* [x] Angular models, `CourseService`, error helper.
* [x] Stage 1, in this order, one commit each:
  * [x] List page at `/`: loading, empty, error with Retry, search, sort, no-match state, clickable cards
  * [x] Add and edit form (`/courses/new`, `/courses/:id/edit`) with toasts
  * [x] Delete confirm dialog with toast, on the list
  * [x] Detail page `/courses/:id` with Edit and Delete
  * [x] Remove `/design-preview`
  * [x] Check that every visible button works in a browser against the real API (you). API tests already pass.
  * [x] Stage 1 checklist passes, README and handoff updated, tag `stage-1-complete`
* [x] Stage 1b (banners), one commit each:
  * [x] API: model, DTOs, migration `AddCourseBanner`, banner upload and delete endpoints, `UploadService`, static files (code written, not run; you run the migration and test by hand)
  * [x] API tests: requests 12 to 29 in `docs/api-tests.http` written (not run); you run them and note the results in `docs/api-test-screenshots.md`
  * [x] Angular: model and `CourseService` banner methods (prefix the API host onto `bannerImageUrl`), form swatches and photo picker, banner on cards and detail, error states
  * [x] Stage 1b checklist passes, tag `stage-1b-complete`
* [x] Stage 1c (course workspace), decided; starts after `stage-1b-complete`. One commit each, in this order:
  * [x] Data model: Topic, Post, PostFile, PostLink, migration, one shared upload service (banners keep working; re-run the banner requests). Written; the upload service is built and tested in a scratch project, the rest is not compiled. You run the migration, the SQL check and the banner requests.
  * [x] Topics endpoints and API tests. Written, not compiled and not run; you run requests 30 to 45 and the step 15 SQL script and report the real codes.
  * [x] Posts and files endpoints (multipart upload, Range download, delete file) and API tests. Written, not compiled and not run; you run requests 46 to 69 and report the real codes.
  * [x] Angular models and services: upload with progress, file checks, byte formatting, error mapping. Written and unit-tested with a mocked HTTP layer (241 tests pass); not run against the real API.
  * [x] Workspace on the detail page: tabs, topic chips, post form, post list. Written (step 18), not compiled and not run.
  * [x] Files tab: type filter, topic filter, search, sort, delete file. Written (step 19), not yet tested or built.
  * [x] Tests, button audit with the real API, README, checklist, tag `stage-1c-complete`. Specs, matrix and README written (step 20, 259 tests pass); you walk every button in the browser, then tag.
* [ ] Stage 2 login, last, only after the stage 1c checklist passes. Steps 21 to 25 (API) and 26 (Angular auth client) written.
  * [x] Step 26: AuthService, interceptor, guards, placeholder pages, error mapping, `PostService.fileLink`.
  * [ ] You: run a register with a duplicate email and a weak password in Swagger and tell me the real 400 keys.
  * [ ] Step 27: real sign-in and register pages (split layout, no shell header on them), sign-out button, returnUrl after login.
  * [ ] Step 28 onwards: use `fileLink` for the video, image, PDF and Download links in the workspace; show the expired-link error; stage 2 checklist.

## 7. Known risks and unverified items

* Title minimum of 3 and description maximum of 500 are my assumptions, not from the exercise.
* Exact .NET and Angular versions, and Swagger UI setup, not yet verified in docs.
* SQL Express instance name not yet confirmed.
* Stages 1b and 2 widen the exercise scope. The stage 1 tag is the safe submission.
* Stage 1b writes files to disk. Uploaded files are untrusted input: the signature check, size limit, GUID names and no SVG are what make it safe. Not verifiable until the API runs on your machine.
* Stage 1 test rows have no owner and must be deleted before the stage 2 migration.
* The Angular app is not verified against the real API in a browser yet. The API itself passed its manual tests (stage 1 requests); every green Angular result is from unit tests with a mocked API, or, in step 15, from a browser run against a stand-in API written to match the contract. A real run can still differ (response headers, Kestrel multipart handling, the 413 above 30 MB).
* Toast wording is fixed: "Course added", "Changes saved", "Course deleted". Do not invent variants.
* Step 13 C# is not compiled or run: expect to paste back build errors. The migration is generated by `dotnet ef migrations add AddCourseBanner` on your machine; check it adds only the two nullable columns before `database update`.
* Bodies over Kestrel's default 30 MB limit get a 413 from the server before our 2 MB check (400) can run. Between 2 MB and 30 MB the API returns 400.
* Two uploads to the same course at the same moment can leave one orphaned file (no concurrency token). Accepted for this scope.
* `bannerImageUrl` is a relative path (`/uploads/banners/<guid>.<ext>`). Angular must prefix the API host (`environment.apiUrl`), because the page runs on port 4200.
* An old file that cannot be deleted after a successful save is only logged, so it stays on disk. A course whose row is deleted behaves the same.
* The four banner screenshots in `docs/screenshots/` (14 to 17) are placeholder images, not real results. Do not submit them as proof; replace them after running the requests.
* Step 14 expected results come from reading the code, not from running it. If a real status differs (for example request 22), the request file is right and the API is the thing to fix.
* Request 21 needs `docs/test-files/too-large.png`; create it with the PowerShell line at the top of the stage 1b section of `docs/api-tests.http`. A 2 MB file sent through the REST client may be slow or truncated by some clients; if request 21 shows a connection error instead of 400, that is the client, not the API.
* `uploads/banners/.gitkeep` is created by a PowerShell line, not shipped in the zip (zips never contain `uploads`).

* A file whose name says .png but whose bytes are not a PNG (a text file, or a JPEG renamed) passes the browser check, because the browser judges by name. After Save the API refuses it, the course is kept, and the user sees only the generic toast "Course saved, but the photo could not be uploaded. Try again." on the edit page. The API's reason ("Use a PNG, JPEG or WebP image.") is not shown. Left as is; say if you want it shown.
* If removing a photo fails after the course saved, the toast is "Course saved, but the photo could not be removed." (no "Try again."). Project_Plan.md has no wording for it, so it was not changed.

* Stage 1c links open third-party sites. The server never fetches them, the app only shows them as text and opens them in a new tab with `noopener noreferrer`; the destination is outside our control.
* Stage 1c uploads accept videos up to 50 MB. A large upload can time out or fill the disk; test with small files first, and do not commit test videos.
* Stage 1c writes files and database rows in two steps. A crash between them can leave a file with no row; the write order (files first, then rows, delete on failure) limits this but a cleanup job is out of scope.
* Stage 1c C# and Angular code is not compiled or run until you run it on your machine, so expect to paste back build errors.
* Stage 2 tests (`docs/api-tests.http` requests 70 to 95) have never been run. Rows 39 to 47 in `docs/api-test-screenshots.md` stay "Not run" until you send them and take the screenshots. Signed-link tokens come from Data Protection keys; the default key ring is per user and machine, so links minted before the keys change stop working.
* Step 14: the models, `AppDbContext`, `CourseDeletionService`, `CoursesController` and `Program.cs` are not compiled, so expect to paste back build errors. The migration `AddCourseWorkspace` is generated on your machine. Before `database update` check that it creates Topics, Posts, PostFiles and PostLinks, adds `Courses.DeletedAt`, has cascade foreign keys from Courses to Topics and to Posts and from Posts to PostFiles and PostLinks, has `NO ACTION` (not SET NULL) on `Posts.TopicId`, and has a unique index on Topics (CourseId, Name).
* A hidden course (`DeletedAt` set) whose files or row could not be deleted stays hidden, and nothing finishes it until the API is restarted (the sweep runs at start-up only). The order hide, files, rows means a failure leaves a hidden leftover, never a visible course with missing files.
* A plain delete of a topic that still has posts fails with a foreign key error (NO ACTION). `TopicsController.Delete` clears `TopicId` first, in a transaction (step 15); any other code that deletes topics must do the same.
* That SQL Server accepts deleting a course while a post still points at one of its topics (NO ACTION is checked at the end of the statement) is expected but only proved by check 4 in `docs/sql/step14-workspace-check.sql` on your machine.
* The topic screenshots in `docs/screenshots/` (18 to 29) are placeholder images, not real results, and the summary table says "Not run". Do not submit them as proof; replace them after running requests 30 to 45.
* Step 15: `TopicsController` is not compiled, so expect to paste back build errors. It uses `Microsoft.Data.SqlClient` (comes with the EF SQL Server package) for the unique-index error numbers. The topic tests have no real results until you run requests 30 to 45.
* Topic names are counted in UTF-16 characters (`string.Length`), the same unit as `nvarchar(60)`: an emoji counts as 2.
* The DOCX, PPTX and XLSX check opens the upload as a ZIP; it was tested with in-memory streams, so a real multipart upload through Kestrel is only exercised in step 16.
* Step 16: `PostsController`, `PostLinkValidator` and the new DTOs are not compiled, so expect to paste back build errors. The post requests (46 to 69) have no real results until you run them, and the eight post screenshots in `docs/screenshots/` (30 to 37) are placeholder images, not real results. Do not submit them as proof.
* Uploads are buffered by ASP.NET Core in the temp folder before our code copies them to `uploads/posts`, so a 50 MB file is written to disk twice for a moment. A body above 105 MB gets a 413 from Kestrel; some clients report that as a reset connection instead.
* A PUT with `links` left out removes every link. Anything that edits a post (Angular, step 18) must send the current links every time. Link ids change on every PUT.
* Post files and their inline PDF, video and image responses come from the API's own origin with `nosniff` and our own content type, but with no Content-Security-Policy. SVG, HTML and scripts are not accepted, which is what keeps this safe.
* Post file downloads need a bearer token or a signed link (step 23). Until the workspace uses `PostService.fileLink` (a later step), its video, image, PDF and Download links in the Angular app get 404.
* A post or file row is deleted before its file. If the file cannot be deleted, it stays on disk (logged by name) with no row pointing at it; nothing cleans these up.
* Step 17: the new services and helpers are tested only against `HttpTestingController` and by reading the API code. A real upload can still differ (Kestrel multipart handling, the 413 above 105 MB that some clients show as a reset connection, which `toApiError` reports as "Cannot reach the server. Is the API running?" because the browser gives status 0).
* Step 17: the client checks (`checkFiles`, `checkLinks`) repeat the API rules. If a limit changes in `UploadRules.Post`, `PostUploadLimits` or `PostLinkValidator`, change `post.utils.ts` too. Client-only messages that the API words differently: spaces in a link, a user name or password in a link, and an address that does not parse ("That link cannot contain spaces.", "That link cannot contain a user name or password.", "That link is not a valid address."; the API says "URL must not contain spaces." and so on). The API's own message still wins when it is the one that comes back.
* Step 17: `checkLinks` and `checkFiles` return a list of messages (a repeated message is listed once), so a screen cannot tell which link a message is about; for a per-row message call `checkLinks` on one link plus the earlier ones.
* Step 17: `toApiError` shows only the first message of a field, so a post with three bad files shows one file message (the API sends all three). `checkFiles` before upload lists every bad file.
* Step 17: the "topic, post or file no longer exists" wordings are new (Project_Plan.md section 8 only says an error toast says it is gone). Change them in `api-error.ts` if you prefer other words.
* Step 17: progress reaches 100% when the browser has sent the body, which can be a little before the API has finished checking and saving the files.
* Step 18: the Angular workspace and the two API edits are not compiled or run, so expect to paste back errors.
* Step 18: leaving the course page during an upload cancels it. Cancel at 100% may be too late to stop the API saving the post.
* Skip link (older than step 18, found by reading): with `<base href="/">`, `href="#main"` on a course page likely goes to the list page instead of the content. Not changed.
* Step 20: the workspace specs use a mocked HTTP layer and jsdom (its `<dialog>` is stubbed, the file picker is a simulated `change` event). They prove the logic and the wording, not how the page looks or how a real upload behaves. Rename topic, Delete topic, Edit Cancel and the Open and Download links have no spec.
* Step 20: in `docs/api-test-screenshots.md` the line for screenshot 27 shows the same image twice; `27.5-topic-ssms-posts-no-topic.png` exists in `docs/screenshots` and `docs/media` and is probably the intended second one. Not changed. The summary table has no row for 37, and the file for 37 shows a 204 beside requests 65 to 69, so check it is the delete you mean before you submit it.
* `web/web/` holds old copies of some source files. Angular does not build it. Not deleted; safe to remove if you do not need it.

* Step 26: the interceptor handles a 401 but the screen that made the call still shows its own error toast afterwards (`Something went wrong. Please try again.`), next to the session-expired toast. Existing screens were not changed in this step.
* Step 26: tokens in localStorage can be read by any script on this origin (accepted trade-off). `logout()` only clears this device: Identity has no sign-out endpoint, so an access token stays valid until it expires.
* Step 26: if the refresh request fails for any reason, including a dropped connection, the user is signed out (the rule as decided). A one-second network blip during a refresh therefore costs the session.
* Step 26: `register()` does not sign in. The register page (step 27) must call `login()` afterwards.
* Step 26: `AuthService` keeps the email from the sign-in form; the Identity token response has none. After a restore the email is the saved one.

## 8. Acceptance checklist

Stage 1: API starts without errors; migration creates the Courses table; all five endpoints work in Swagger or an HTTP client;
Angular loads the list; create, edit and delete update the screen without a refresh; validation blocks a blank or too-short title.
Also: search filters title and description and shows a no-match state; sort has Date added newest first, A to Z, Z to A;
toasts read "Course added", "Changes saved", "Course deleted" and every failure shows an error toast;
clicking a card opens /courses/:id and the card's own buttons do not; /courses/new is not captured by /courses/:id;
every visible button works; `/design-preview` is gone; axe clean at 360px and 1440px; usable by keyboard.
Stage 1b: migration adds the two nullable columns; PUT banner accepts PNG, JPEG, WebP up to 2 MB and returns 200 with bannerImageUrl;
rejects over 2 MB, SVG, a wrong extension and a file whose signature does not match (400), unknown id (404);
files land under a GUID name in uploads/banners and stay out of git; replace, remove and course delete remove the old file;
bannerColor outside the six values returns 400; form, cards and detail show the banner; the four new error states behave as in Project_Plan.md.
Stage 1c: migration adds Topics, Posts and PostFiles; topic create, rename and delete work (duplicate name 400; deleting a topic keeps its posts under No topic);
a post with 0 to 5 files and 0 to 5 links is created (201), edited (title, text, topic, links), and deleted (files removed from disk); links with `javascript:`, `data:`, `file:` or `ftp:`, a password in the URL, over 2000 characters, a sixth link or a duplicate are refused (400); links open in a new tab with `rel="noopener noreferrer"`; a 6th file, a file over 50 MB, a disallowed type, and a file whose signature does not match are all refused (400, or 413 for size);
PDF opens, video plays and seeks (Range 206), other files download with nosniff; deleting a file, a post or the course removes the files from disk; the Files tab filters, searches, sorts and deletes;
every new button works against the real API; axe clean at 360px and 1440px; usable by keyboard; tag `stage-1c-complete` created.
Stage 2: register and sign in work; each user sees only their own courses; /api/courses without a token returns 401;
another user's course id returns 404.

## 9. Updating this file

At the end of a session, update sections 5 to 7 and commit. Replace stale lines instead of appending.
