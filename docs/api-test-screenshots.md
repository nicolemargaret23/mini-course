# API and Application Test Screenshots

This document walks through all 50 verification screenshots collected in `docs/screenshots/` for Course Catalog (`00` through `47`, plus the two continuation captures `27.5` and `36.5`). The live UI captures (`00` and `38`) were taken against the deployed site at `https://nm-coursecatalog.doasp.net`, the database schema and query checks (`13`, `27`, and `27.5`) were captured in SQL Server Management Studio against `CourseCatalogDb`, and the API checks (`01` through `12`, `14` through `26`, `28` through `37`, and `39` through `47`) were run against the local ASP.NET Core API at `https://localhost:7100` using [`api-tests.http`](api-tests.http).

For reproducibility in `docs/api-tests.http`, run Setup `0a` through `0d` first to register and sign in User A (`loginA`) and User B (`loginB`), then execute the numbered requests from top to bottom. Stage 1 requests (`1–69`) use User A's bearer token for protected routes (static banner fetches need no token), while Stage 2 (`70–95`) creates and cleans up its own course and post so it never depends on earlier data—using User A for `70–73`, `85`, `90`, and `95`, User B for cross-user checks `81–84` and `86–89`, and no token for `74–80` and `91–94` (with request `78` taking the manually pasted PDF token and request `94` sent five minutes after `72`).

---

## 1. Core App & UI

### 00. Live course list page

This screenshot captures the deployed Course Catalog home page at `https://nm-coursecatalog.doasp.net` while signed in to the demo account. It shows the rounded header bar with the Add course action, profile summary, and Sign out button, along with the search field, sort dropdown defaulting to Date added (newest first), and two stored course cards featuring Edit and Delete controls. To an outside reviewer, this proves that the Angular frontend and ASP.NET Core API are deployed together behind HTTPS, serving real user data with the full styled interface intact.

![Live course list page](screenshots/00-course-list.png)

### 01. Swagger UI endpoint overview

This screenshot opens `https://localhost:7100/swagger/index.html` in Development mode to display the generated OpenAPI v1 specification for `CourseCatalog.Api`. It lists all five core `/api/courses` operations (`GET`, `POST`, `GET/{id}`, `PUT/{id}`, and `DELETE/{id}`) alongside the `CourseDto`, `CourseInputDto`, `ProblemDetails`, and `ValidationProblemDetails` schemas. This confirms to a reviewer that the API follows a clean DTO-based REST contract with self-documenting endpoints and standard error shapes.

![Swagger UI](screenshots/01-swagger.png)

---

## 2. CRUD & Validation

### 02. List courses (`GET /api/courses`)

This request fetches the collection of courses from the running API with no route parameter. The expected response is `200 OK` containing a JSON array of `CourseDto` objects. It proves that the read-list endpoint queries SQL Server through Entity Framework Core, maps results cleanly to DTOs, and returns valid JSON ready for the Angular list screen.

![List courses](screenshots/02-list-200.png)

### 03. Create a course (`POST /api/courses`)

This request creates a new course whose title was intentionally padded with leading and trailing spaces (`" Intro to Databases "`). The expected response is `201 Created`, a `Location` header pointing to the new course URL, and a response body showing the trimmed title alongside the assigned database ID. This proves that input normalization and persistence work together on creation and that the API follows REST conventions for newly created resources.

![Create course](screenshots/03-create-201.png)

### 04. Fetch a single course (`GET /api/courses/{id}`)

This request retrieves the exact course created in step 3 by passing its returned ID in the route. The expected response is `200 OK` with the matching `CourseDto` JSON payload. It proves that newly persisted records can be queried accurately by primary key immediately after creation.

![Get course](screenshots/04-get-200.png)

### 05. Update a course (`PUT /api/courses/{id}`)

This request replaces the existing course's title and description with updated values by targeting its ID. The expected response is `204 No Content` with an empty body. It confirms that full-resource updates execute cleanly against the database without returning unnecessary payload data.

![Update course](screenshots/05-update-204.png)

### 06. Delete a course (`DELETE /api/courses/{id}`)

This request deletes the test course by ID after the read and update checks finish. The expected response is `204 No Content` with no body. It demonstrates that the API removes targeted records cleanly and completes the full create-read-update-delete cycle.

![Delete course](screenshots/06-delete-204.png)

### 07. Reject blank course title (`POST /api/courses`)

This negative validation test submits a course whose title consists only of whitespace (`" "`). The expected response is `400 Bad Request` formatted as `ProblemDetails` with a validation error attached to the `Title` field. It proves that server-side trimming runs before validation so whitespace-only titles cannot sneak into SQL Server.

![Blank title](screenshots/07-blank-title-400.png)

### 08. Reject too-short course title (`POST /api/courses`)

This request submits a two-character course title, sitting just below the three-character minimum rule. The expected response is `400 Bad Request` with a clear field-level validation error. It verifies that lower-boundary length enforcement works on the server independently of any client-side checks.

![Short title](screenshots/08-short-title-400.png)

### 09. Reject too-long course title (`POST /api/courses`)

This request submits a 101-character course title, sitting just above the 100-character maximum rule. The expected response is `400 Bad Request` explaining that the title exceeds the limit. It confirms that upper-boundary checks prevent oversized strings from reaching the database column constraint.

![Long title](screenshots/09-long-title-400.png)

### 10. Fetch missing course (`GET /api/courses/99999`)

This request asks for a non-existent course ID (`99999`) to verify missing-record handling. The expected response is `404 Not Found` returning a `ProblemDetails` payload rather than a `500` error or an empty `200`. It shows reviewers that invalid lookups fail gracefully and consistently.

![Get missing course](screenshots/10-get-404.png)

### 11. Update missing course (`PUT /api/courses/99999`)

This request attempts to update course ID `99999`, which does not exist in the database. The expected response is `404 Not Found` with `ProblemDetails`. It proves that the update endpoint checks for the record before modifying anything and never silently inserts a stray row.

![Update missing course](screenshots/11-put-404.png)

### 12. Delete missing course (`DELETE /api/courses/99999`)

This request attempts to delete course ID `99999`. The expected response is `404 Not Found` with `ProblemDetails`. It confirms that the delete path reports missing targets clearly rather than pretending a deletion succeeded.

![Delete missing course](screenshots/12-delete-404.png)

### 13. SQL Server schema and data check in SSMS

This SQL Server Management Studio capture inspects `CourseCatalogDb` directly, expanding `dbo.__EFMigrationsHistory` and `dbo.Courses` (`Id` primary key `int`, `Title` `nvarchar(100) not null`, and `Description` `nvarchar(500) null`) while running `SELECT * FROM dbo.Courses;`. The single returned row shows `Databases 101` with its updated description. This proves that EF Core migrations created the intended schema, that create and update operations truly persisted, and that the rejected validation requests (`07–09`) inserted no corrupt rows.

![Courses table in SSMS](screenshots/13-ssms-courses.png)

---

## 3. Banner Uploads

### 14. Upload a valid PNG banner (`PUT /api/courses/{id}/banner`, request 15)

This multipart request uploads a valid PNG file to the banner endpoint for an existing course. The expected response is `200 OK` returning the updated `CourseDto` with a `bannerImageUrl` pointing to `/uploads/banners/<guid>.png`. It proves that safe image uploads succeed, are renamed to unguessable GUID filenames, and return a path the frontend can display.

![Upload banner](screenshots/14-banner-upload-200.png)

### 15. Confirm replaced banner file is removed (`GET` old banner URL, request 18)

After request 17 replaced the initial PNG banner with a JPEG image, this follow-up `GET` targets the original PNG URL directly. The expected response is `404 Not Found`. It proves that replacing a course banner deletes the previous file from disk instead of leaving orphaned images behind.

![Old photo gone](screenshots/15-banner-replace-old-404.png)

### 16. Reject disguised non-image banner (request 20)

This request uploads a plain text file renamed to `.png` and declared with an `image/png` content type. The expected response is `400 Bad Request` with `ProblemDetails` reporting the error under the `file` field. It proves that the server validates real file signatures (magic bytes) against extensions rather than trusting client-supplied filenames or MIME headers.

![Bad file rejected](screenshots/16-banner-bad-file-400.png)

### 17. Confirm deleted banner file is removed (`GET` old WebP URL, request 26)

Following request 25 (`DELETE /api/courses/{id}/banner`, which returned `204 No Content`), this `GET` requests the previously stored WebP banner URL. The expected response is `404 Not Found`. It demonstrates that removing a banner deletes the underlying disk file while leaving the course itself intact.

![File gone after delete](screenshots/17-banner-delete-file-gone-404.png)

---

## 4. Workspace Topics, Posts & Files

### 18. Create a topic (`POST /api/courses/{courseId}/topics`, request 31)

This request creates a new topic inside a course with surrounding spaces around `"Week 1"`. The expected response is `201 Created` with a `Location` header ending in `/topics/<id>`, the trimmed name `"Week 1"`, and `postCount` set to `0`. It confirms that workspace topics are scoped to their parent course and normalized on creation.

![Create a topic](screenshots/18-topic-create-201.png)

### 19. Reject duplicate topic name regardless of case (request 32)

This request attempts to create `"WEEK 1"` inside the same course where `"Week 1"` already exists. The expected response is `400 Bad Request` with the message `"A topic with that name already exists."` under the `name` field. It proves that case-insensitive uniqueness is enforced both by API validation and the database index collation.

![Same name in a different case](screenshots/19-topic-duplicate-400.png)

### 20. Reject blank topic name (request 33)

This request sends a topic name containing only spaces. The expected response is `400 Bad Request` with `"Name is required."` under `name`. It confirms that trimming runs before validation so empty folder names cannot be created.

![Blank name](screenshots/20-topic-blank-400.png)

### 21. Reject one-character topic name (request 34)

This request submits the single-character name `"a"`, falling below the two-character minimum. The expected response is `400 Bad Request` with `"Name must be 2 to 60 characters."` under `name`. It verifies lower-boundary validation on topic names.

![One character](screenshots/21-topic-one-char-400.png)

### 22. Reject 61-character topic name (request 35)

This request submits a 61-character topic name, exceeding the 60-character maximum by one character. The expected response is `400 Bad Request` with `"Name must be 2 to 60 characters."` under `name`. It confirms that upper-boundary rules match the database column length cleanly.

![61 characters](screenshots/22-topic-61-chars-400.png)

### 23. Rename an existing topic (`PUT /api/courses/{courseId}/topics/{topicId}`, request 37)

This request renames `"Week 1"` to `"Week One"`. The expected response is `204 No Content`. It proves that existing topics can be updated cleanly without disturbing posts assigned to them.

![Rename a topic](screenshots/23-topic-rename-204.png)

### 24. Reject renaming a topic to an existing name (request 38)

This request tries to rename `"Week 2"` to `"WEEK ONE"`, colliding case-insensitively with `"Week One"`. The expected response is `400 Bad Request` with `"A topic with that name already exists."` under `name`. It proves that duplicate-name protection applies during edits as well as creation.

![Rename to a name that already exists](screenshots/24-topic-rename-existing-400.png)

### 25. List topics with accurate post counts (request 40)

After Part A of `docs/sql/step15-topic-delete-check.sql` seeded two posts under `"Delete me"`, this `GET` lists all topics in the course. The expected response is `200 OK`, sorted alphabetically from A to Z, showing `"Delete me"` with `postCount: 2`. It confirms that topic listings aggregate attached post counts accurately.

![List topics with posts attached](screenshots/25-topic-list-with-posts-200.png)

### 26. Delete a topic that still has posts (request 41)

This request sends `DELETE` for the `"Delete me"` topic while two seeded posts still reference it. The expected response is `204 No Content`. Because SQL Server uses `NO ACTION` here to avoid multiple cascade paths, this confirms the controller's transactional delete clears `TopicId` first and removes the topic cleanly.

![Delete a topic that has posts](screenshots/26-topic-delete-with-posts-204.png)

### 27. Verify posts survived topic deletion in SSMS — Results grid (Part B)

This SSMS screenshot executes Part B of `docs/sql/step15-topic-delete-check.sql` immediately after request 41 and displays the Results grid. Both seeded rows (`Seeded post 1` and `Seeded post 2`) are still present with `TopicId` set to `NULL`. This proves directly inside SQL Server that deleting a topic never deletes its posts and instead moves them safely to "No topic."

![The posts survive in SSMS — Results grid](screenshots/27-topic-ssms-posts-no-topic.png)

### 27.5. Verify posts survived topic deletion in SSMS — Messages output (continuation)

As a continuation of screenshot 27, this capture switches to the SSMS Messages pane for the exact same Part B verification query. All three assertions print `PASS B1` (both posts survived), `PASS B2` (both posts have `TopicId NULL`), and `PASS B3` (the `"Delete me"` topic is gone). Together with screenshot 27, it gives complete automated database proof of the safe topic-deletion rule.

![The posts survive in SSMS — Messages output (continuation)](screenshots/27.5-topic-ssms-posts-no-topic.png)

### 28. List topics for an unknown course (request 43)

This request sends `GET /api/courses/99999/topics`. The expected response is `404 Not Found` with `ProblemDetails` titled `"Course not found"`. It verifies that sub-resource endpoints validate parent course existence before querying child rows.

![Unknown course](screenshots/28-topic-unknown-course-404.png)

### 29. Delete an unknown topic (request 44)

This request sends `DELETE` for topic ID `99999` under an existing course. The expected response is `404 Not Found` with `ProblemDetails` titled `"Topic not found"`. It confirms that missing topic IDs produce distinct, descriptive error titles so the Angular app can report the right message.

![Unknown topic](screenshots/29-topic-unknown-topic-404.png)

### 30. Create a post with a link and no files (request 49)

This multipart request creates a post assigned to the Week 1 topic with one valid `https://` link and zero uploaded files. The expected response is `201 Created` with a `Location` header ending in `/posts/<id>`, an empty `files` array, `links[0].host` parsed as `example.com`, and the matching `topicId`. It proves that file attachments are optional and that links are validated and parsed on the server.

![Post with a link](screenshots/30-post-link-no-files-201.png)

### 31. Reject five unsafe or disallowed links in one request (request 50)

This request attempts to attach five bad links in a single post: `javascript:`, `data:`, `file:`, `ftp:`, and an `https://` URL containing embedded credentials. The expected response is `400 Bad Request` returning five distinct messages under `links`, each naming the offending link index and URL prefix. It proves that `PostLinkValidator` blocks unsafe URI schemes and credential-bearing URLs in one pass.

![Refused links](screenshots/31-post-bad-links-400.png)

### 32. Create a post with a PDF and an MP4 attached (request 54)

This multipart request uploads both a valid PDF document and a valid MP4 video onto a single post. The expected response is `201 Created` returning metadata for both files (`notes.pdf` and `lecture.mp4`), each with our server-assigned `kind`, `contentType`, and protected `/api/courses/.../files/...` download URL. It confirms that multi-file uploads persist both metadata rows and disk files cleanly.

![PDF and MP4](screenshots/32-post-pdf-mp4-201.png)

### 33. Reject four disallowed or disguised files in one request (request 57)

This request submits an HTML file renamed `.pdf`, an executable signature renamed `.pdf`, a `.zip` archive, and an `.svg` image in the same post. The expected response is `400 Bad Request` with four separate error messages under `files`, each naming the rejected file. It proves that the shared upload validator catches both disallowed extensions and spoofed file signatures across all attachments.

![Refused files](screenshots/33-post-bad-files-400.png)

### 34. Download a post PDF through the API (request 65)

This request downloads the PDF attachment through the controlled file endpoint rather than a static folder. The expected response is `200 OK` with `Content-Type: application/pdf`, `X-Content-Type-Options: nosniff`, and `Content-Disposition: inline`. It confirms that private post files are served with strict content headers and safe browser handling.

![Download PDF](screenshots/34-post-download-pdf-200.png)

### 35. Stream video bytes with HTTP Range support (request 66)

This request sends `Range: bytes=0-99` against the uploaded MP4 attachment. The expected response is `206 Partial Content` with `Content-Range: bytes 0-99/<size>` and `Content-Length: 100`. It proves that browser video seeking works properly through the API controller rather than requiring the full file to download first.

![Range request](screenshots/35-post-range-206.png)

### 36. Move a post to another topic and replace its links (`PUT`, request 63)

This request sends `PUT /api/courses/{courseId}/posts/{postId}` to edit the post's title and body, move it from Week 1 to Week 2, and replace its original `example.com` link with MDN and Microsoft Learn links. The expected response is `204 No Content`. It confirms that editing a post updates its topic assignment and atomically replaces the full link collection.

![Move post and replace links](screenshots/36-post-update-list-200.png)

### 36.5. Verify updated post list order and attachments (`GET`, continuation, request 64)

As a continuation of screenshot 36, this capture shows the follow-up `GET /api/courses/{courseId}/posts` call returning `200 OK`. Posts appear newest first, starting with `"Other file types"` and its attached `clip.webm` and `photo.png` files (with server-assigned `kind`, `contentType`, and `/api/courses/...` URLs). Paired with screenshot 36, this proves that post mutations save accurately and list responses serialize complete attachment metadata in newest-first order.

![Post list after update (continuation)](screenshots/36.5-post-update-list-200.png)

### 37. Delete a post and clean up attachments (`DELETE`, request 68)

This capture shows the VS Code REST Client receiving `HTTP/1.1 204 No Content` from the delete call inside requests `65–69`, where request 68 deletes the `"Other file types"` post so its associated files are removed from `uploads/posts` (dropping from 5 files to 1 before course cleanup in request 69). It confirms that the delete endpoint succeeds cleanly without returning stray body data.

![Files gone after delete](screenshots/37-post-delete-files-gone-204.png)

### 38. Live course workspace in the browser

This screenshot captures the deployed course workspace at `https://nm-coursecatalog.doasp.net/courses/1#posts`. It displays the `Web Development` course banner card, the `Posts` and `Files and links` tabs, topic filter chips with live counts (`All (3)`, `Lessons (2)`, `No topic (1)`), the `+ New topic` and `+ New post` actions, and a published lesson post with an attached PDF (`Client-Server Architecture.pdf`, 1.5 MB). To a reviewer, this connects all the backend workspace endpoints directly to the finished, live Angular user experience.

![Workspace with topic chip and post file](screenshots/38-workspace.png)

---

## 5. Auth & Cross-User Security

### 39. Mint a 5-minute signed file link (`POST .../link`, request 72)

Using User A's bearer token, this request calls `POST /api/courses/{courseId}/posts/{postId}/files/{fileId}/link` on the Stage 2 test post. The expected response is `200 OK` with `{ url }` containing a time-limited `?t=<token>` query string. It proves that owners can generate short-lived links so browser media tags and new tabs can load private files without exposing the user's bearer token.

![Mint signed link](screenshots/39-signed-link-mint-200.png)

### 40. Stream an MP4 using a signed link without an Authorization header (request 75)

This request replays the minted `?t=<token>` URL with `Range: bytes=0-99` and intentionally omits the `Authorization` header. The expected response is `206 Partial Content` with `video/mp4` and `X-Content-Type-Options: nosniff`. It demonstrates that signed links genuinely empower native HTML video playback and seeking while keeping the underlying file endpoint closed to anonymous callers.

![Range request on MP4 via signed link](screenshots/40-signed-link-range-206.png)

### 41. Reject a tampered signed-link token (request 77)

This request calls the file download endpoint with `?t=tampered-token` and no bearer token. The expected response is `404 Not Found` titled `"File not found"`. Returning `404` instead of leaking details confirms that forged or corrupted Data Protection tokens fail closed and reveal nothing about whether the file exists.

![Tampered token 404](screenshots/41-signed-link-bad-token-404.png)

### 42. Sign in as User A (`POST /api/auth/login`, Setup 0b)

This setup request authenticates the test account `user-a@example.com` through ASP.NET Core Identity's `/api/auth/login` endpoint. The expected response is `200 OK` containing a bearer `accessToken` and refresh token. It proves that Identity token authentication is wired up and provides the session context used by the ownership checks that follow.

![Login User A](screenshots/42-login-user-a-200.png)

### 43. Block anonymous requests to protected routes (`GET /api/courses`, request 80)

This request calls `GET /api/courses` with no `Authorization` header. The expected response is `401 Unauthorized`. It establishes the core authentication boundary, proving that unauthenticated callers cannot read any user's courses.

![No token on GET /api/courses](screenshots/43-no-token-401.png)

### 44. Block cross-user course modification (`PUT /api/courses/{courseAId}`, request 83)

Authenticated as User B, this request attempts to update a course owned by User A. The expected response is `404 Not Found` rather than `204` or even `403`. Returning `404` confirms that the shared owner-aware lookup both blocks unauthorized writes and prevents User B from probing whether User A's course ID exists.

![Cross-user PUT on User A's course](screenshots/44-cross-user-put-404.png)

### 45. Block cross-user banner upload (`PUT /api/courses/{courseAId}/banner`, request 89)

Authenticated as User B, this request tries to overwrite the banner photo on User A's course. The expected response is `404 Not Found`. It proves that ownership enforcement protects sub-resource upload endpoints just as strictly as top-level course routes.

![Cross-user banner upload on User A's course](screenshots/45-cross-user-banner-404.png)

### 46. Reject a real signed token mutated by one character (request 92)

This hostile test appends a single extra character (`x`) to an otherwise valid signed file URL and sends it with no bearer token. The expected response is `404 Not Found`. It proves that even a minimal modification invalidates the cryptographic signature enforced by `ITimeLimitedDataProtector`.

![Signed file link with one character added](screenshots/46-signed-link-mutated-404.png)

### 47. Reject login with a wrong password (`POST /api/auth/login`, request 93)

This negative authentication check attempts to sign in as `user-a@example.com` with an intentionally incorrect password (`WrongPassword999!`). The expected response is `401 Unauthorized` returning `ProblemDetails` with `detail: "Failed"`. It confirms that Identity rejects bad credentials cleanly without revealing whether the failure was the email or the password.

![Wrong password on login](screenshots/47-wrong-password.png)

---

**Additional verified checks without separate screenshots:** In `docs/api-tests.http`, requests `73`, `76`, `78`, `79`, `81–88`, `90`, `91`, and `94` cover minting the MP4 link, forced `?download=true` attachments, wrong-file token reuse, missing-token downloads, User B list/get/delete/topic/post/link isolation, and 5-minute token expiry. Request `95` deletes the Stage 2 test course (`204 No Content`) along with its uploaded files to leave the database clean.
