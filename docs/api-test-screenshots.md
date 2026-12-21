# API Test Screenshots

> **Run Order**: in `docs/api-tests.http`, send **Setup 0a to 0d** first (logs in User A as `loginA` and User B as `loginB`), then go top to bottom. Stage 2 (requests 70 to 95) builds its own course and post, so it does not depend on Stage 1 data.| Token needed          | Requests                                                                      |
> | :-------------------- | :---------------------------------------------------------------------------- |
> | **User A** (`loginA`) | `1–69`, `70–73`, `85`, `90`, `95`                                             |
> | **User B** (`loginB`) | `81–84`, `86–89`                                                              |
> | **None**              | `Setup 0a–0d`, static banner GETs, `74–80`, `91–94`                           |
> | **Needs you**         | `78` (paste the PDF token into `@pdfToken`), `94` (send 5 minutes after `72`) |

Manual tests of the Courses API at `https://localhost:7100`. The requests are in [`api-tests.http`](api-tests.http). Each screenshot below shows the request, the status code and the response.

## Success cases

### 1. Swagger UI

All five endpoints under `/api/courses`.

![Swagger UI](screenshots/01-swagger.png)

### 2. GET /api/courses

Expected: 200 with an array.

![List courses](screenshots/02-list-200.png)

### 3. POST /api/courses

Expected: 201, a `Location` header, and the title trimmed in the body (sent as `" Intro to Databases "`).

![Create course](screenshots/03-create-201.png)

### 4. GET /api/courses/{id}

Expected: 200 with the course created in step 3.

![Get course](screenshots/04-get-200.png)

### 5. PUT /api/courses/{id}

Expected: 204, no body.

![Update course](screenshots/05-update-204.png)

### 6. DELETE /api/courses/{id}

Expected: 204, no body.

![Delete course](screenshots/06-delete-204.png)

## Validation errors (400)

### 7. Blank title

Title is `" "`. Expected: 400 `ProblemDetails` with a Title error.

![Blank title](screenshots/07-blank-title-400.png)

### 8. Title with 2 characters

Expected: 400.

![Short title](screenshots/08-short-title-400.png)

### 9. Title with 101 characters

Expected: 400.

![Long title](screenshots/09-long-title-400.png)

## Not found (404)

### 10. GET /api/courses/99999

Expected: 404 `ProblemDetails`.

![Get missing course](screenshots/10-get-404.png)

### 11. PUT /api/courses/99999

Expected: 404 `ProblemDetails`.

![Update missing course](screenshots/11-put-404.png)

### 12. DELETE /api/courses/99999

Expected: 404 `ProblemDetails`.

![Delete missing course](screenshots/12-delete-404.png)

## Database check

### 13. dbo.Courses in SSMS

\`SELECT \* FROM dbo.Courses\` after the update. The row shows the new title and description from the PUT, so the create and the update were both stored. The rejected requests (7 to 9) added no rows.

![Courses table in SSMS](screenshots/13-ssms-courses.png)

## Banner photo (stage 1b extra)

The banner is our own extra, not part of the exercise. Requests 12 to 29 in [`api-tests.http`](api-tests.http) cover the banner rules.

### 14. Upload a PNG (api-tests.http request 15)

Expected: 200 and a `bannerImageUrl` ending in `.png`.

![Upload banner](screenshots/14-banner-upload-200.png)

### 15. Replacing a photo removes the old file (request 18)

Request 17 uploaded a JPEG over the PNG. Then GET on the first PNG url. Expected: 404.

![Old photo gone](screenshots/15-banner-replace-old-404.png)

### 16. A wrong file is rejected (request 20)

A text file renamed to `.png`, sent as `image/png`. Expected: 400 `ProblemDetails` with an error under `file`.

![Bad file rejected](screenshots/16-banner-bad-file-400.png)

### 17. Deleting the photo removes the file (request 26)

Request 25 (DELETE banner) returned 204. Then GET on the WebP url. Expected: 404.

![File gone after delete](screenshots/17-banner-delete-file-gone-404.png)

## Topics (stage 1c)

The topic rules are covered by requests 30 to 45 in [`api-tests.http`](api-tests.http).

### 18. Create a topic (request 31)

Expected: 201, body `name` "Week 1" (the spaces are trimmed), `postCount` 0, and a `Location` header ending in `/topics/<id>`.

![Create a topic](screenshots/18-topic-create-201.png)

### 19. Same name in a different case (request 32)

`WEEK 1` after `Week 1`. Expected: 400 with the error under `name`: "A topic with that name already exists."

![Same name in a different case](screenshots/19-topic-duplicate-400.png)

### 20. Blank name (request 33)

Spaces only. Expected: 400 with "Name is required." under `name`.

![Blank name](screenshots/20-topic-blank-400.png)

### 21. One character (request 34)

`a`. Expected: 400 with "Name must be 2 to 60 characters." under `name`.

![One character](screenshots/21-topic-one-char-400.png)

### 22. 61 characters (request 35)

Expected: 400 with "Name must be 2 to 60 characters." under `name`.

![61 characters](screenshots/22-topic-61-chars-400.png)

### 23. Rename a topic (request 37)

"Week 1" to "Week One". Expected: 204.

![Rename a topic](screenshots/23-topic-rename-204.png)

### 24. Rename to a name that already exists (request 38)

"Week 2" to `WEEK ONE`. Expected: 400 with "A topic with that name already exists." under `name`.

![Rename to a name that already exists](screenshots/24-topic-rename-existing-400.png)

### 25. List topics with posts attached (request 40)

After Part A of `docs/sql/step15-topic-delete-check.sql` added two posts under "Delete me". Expected: 200, A to Z, "Delete me" has `postCount` 2.

![List topics with posts attached](screenshots/25-topic-list-with-posts-200.png)

### 26. Delete a topic that has posts (request 41)

Expected: 204.

![Delete a topic that has posts](screenshots/26-topic-delete-with-posts-204.png)

### 27. The posts survive in SSMS (Part B)

Output of Part B of `docs/sql/step15-topic-delete-check.sql`. Expected: both seeded posts still exist with `TopicId` NULL, and the lines PASS B1, B2 and B3.

![The posts survive in SSMS](screenshots/27-topic-ssms-posts-no-topic.png)

![The posts survive in SSMS, continued](screenshots/27.5-topic-ssms-posts-no-topic.png)

### 28. Unknown course (request 43)

`GET /api/courses/99999/topics`. Expected: 404 `ProblemDetails`, title "Course not found".

![Unknown course](screenshots/28-topic-unknown-course-404.png)

### 29. Unknown topic (request 44)

`DELETE` topic 99999. Expected: 404 `ProblemDetails`, title "Topic not found".

![Unknown topic](screenshots/29-topic-unknown-topic-404.png)

## Posts, files and links (stage 1c, step 16)

The post rules are covered by requests 46 to 69 in [`api-tests.http`](api-tests.http). Eight screenshots are enough to show them.

### 30. A post with a link and no files (request 49)

Expected: 201, `files` is empty, `links[0].host` is `example.com`, `topicId` is the Week 1 topic, and a `Location` header ending in `/posts/<id>`.

![Post with a link](screenshots/30-post-link-no-files-201.png)

### 31. Refused links (request 50)

`javascript:`, `data:`, `file:`, `ftp:` and a URL with a password, all in one post. Expected: 400 with five messages under `links`, each starting with `Link n (` and the start of the URL.

![Refused links](screenshots/31-post-bad-links-400.png)

### 32. A post with a PDF and an MP4 (request 54)

Expected: 201, two files (`lecture.mp4` and `notes.pdf`), each with `kind`, `contentType` and a `url` under `/api/courses/.../files/...`.

![PDF and MP4](screenshots/32-post-pdf-mp4-201.png)

### 33. Refused files (request 57)

HTML named `.pdf`, a program named `.pdf`, a ZIP and an SVG, all in one post. Expected: 400 with four messages under `files`, each starting with its file name.

![Refused files](screenshots/33-post-bad-files-400.png)

### 34. Download a PDF (request 65)

Expected: 200, `Content-Type: application/pdf`, `X-Content-Type-Options: nosniff`, `Content-Disposition: inline`.

![Download PDF](screenshots/34-post-download-pdf-200.png)

### 35. Range request (request 66)

`Range: bytes=0-99` on the MP4. Expected: 206, `Content-Range: bytes 0-99/<size>`, `Content-Length: 100`.

![Range request](screenshots/35-post-range-206.png)

### 36. Move a post and replace its links (requests 63 and 64)

After the `PUT`, the list shows the edited post under Week 2 with exactly the two new links (the `example.com` link is gone), newest post first.

![Post list after update](screenshots/36-post-update-list-200.png)

![Post list after update, continued](screenshots/36.5-post-update-list-200.png)

### 37. Deleting a post removes its files (request 68)

Expected: 204, and `uploads\posts` goes from 5 files to 1 (screenshot the PowerShell count or File Explorer).

![Files gone after delete](screenshots/37-post-delete-files-gone-204.png)

## Workspace (stage 1c)

Captured manually in the browser against the running API (`https://localhost:7100`) and Angular app (`http://localhost:4200`) after walking section 6 of `Test_Matrix.md`, showing at least one topic chip and a post with an attached file.

![Workspace with topic chip and post file](screenshots/38-workspace.png)

## Summary (Stage 1)

| #  | Test                       | Expected       | Result |
| -- | -------------------------- | -------------- | ------ |
| 2  | List                       | 200            | Pass   |
| 3  | Create                     | 201 + Location | Pass   |
| 4  | Get by id                  | 200            | Pass   |
| 5  | Update                     | 204            | Pass   |
| 6  | Delete                     | 204            | Pass   |
| 7  | Blank title                | 400            | Pass   |
| 8  | 2-char title               | 400            | Pass   |
| 9  | 101-char title             | 400            | Pass   |
| 10 | GET 99999                  | 404            | Pass   |
| 11 | PUT 99999                  | 404            | Pass   |
| 12 | DELETE 99999               | 404            | Pass   |
| 14 | Banner upload (PNG)        | 200            | Pass   |
| 15 | Old photo after replace    | 404            | Pass   |
| 16 | Text file renamed .png     | 400            | Pass   |
| 17 | Photo file after delete    | 404            | Pass   |
| 18 | Create topic               | 201 + Location | Pass   |
| 19 | Duplicate name, other case | 400            | Pass   |
| 20 | Blank name                 | 400            | Pass   |
| 21 | 1-char name                | 400            | Pass   |
| 22 | 61-char name               | 400            | Pass   |
| 23 | Rename                     | 204            | Pass   |
| 24 | Rename to existing name    | 400            | Pass   |
| 25 | List, postCount 2          | 200            | Pass   |
| 26 | Delete topic with posts    | 204            | Pass   |
| 27 | Posts kept, TopicId NULL   | 3 x PASS       | Pass   |
| 28 | Topics of course 99999     | 404            | Pass   |
| 29 | DELETE topic 99999         | 404            | Pass   |
| 30 | Post with link, no files   | 201 + Location | Pass   |
| 31 | Five refused links         | 400            | Pass   |
| 32 | Post with PDF and MP4      | 201            | Pass   |
| 33 | Four refused files         | 400            | Pass   |
| 34 | Download PDF               | 200, nosniff   | Pass   |
| 35 | Range request              | 206            | Pass   |
| 36 | Move post, replace links   | 204, then 200  | Pass   |
| 37 | Delete post, files gone    | 204            | Pass   |

## Signed post file links (stage 2)

Requests `70–79` cover the course and post that Stage 2 builds for itself, minting 5-minute signed URLs, streaming and downloads, and token rejections. Each numbered entry below uses one screenshot; the remaining checks are rolled into the summary and linked tests.

### 39. Mint signed link (`POST .../link`, request 72)

Expected: 200 with `{ url }` containing `?t=<token>` (requires User A's token). Feeds `74` (PDF), `75` (MP4 range), `76` (`&download=true`) and `94` (expired token). Request 73 mints the MP4 link the same way.

![Mint signed link](screenshots/39-signed-link-mint-200.png)

### 40. Range request on MP4 via signed link (`GET ...?t=<token>`, request 75)

Expected: 206 (`Range: bytes=0-99`, `video/mp4`, `nosniff`) with no `Authorization` header. Pairs with `74` (PDF) and `76` (`&download=true`), and mirrors `Test 4b` (request 91).

![Range request on MP4 via signed link](screenshots/40-signed-link-range-206.png)

### 41. Tampered token rejected (`GET .../files/{id}?t=tampered-token`, request 77)

Expected: 404 (`File not found`). Connects to `78` (wrong-file token), `79` (no token, no `Authorization` header), `94` (expired token) and `Test 4c` (request 92, one character added to a real token).

![Tampered token 404](screenshots/41-signed-link-bad-token-404.png)

## Hostile-UI & Ownership (stage 2)

Auth setup is **Setup 0a–0d** at the top of `docs/api-tests.http`. Request `70` (Test 2a) then creates User A's course, and `71` adds a post with an MP4 and a PDF to it. Every check below uses those ids, so nothing is hard-coded.

### 42. Login User A (`POST /api/auth/login`, Setup 0b / `loginA`)

Expected: 200 with `accessToken`. Setup 0a–0d are required before everything in Stage 2.

![Login User A](screenshots/42-login-user-a-200.png)

### 43. No token on GET /api/courses (`GET /api/courses`, Test 1 / request 80)

Expected: 401 Unauthorized. Sets the auth boundary before `Tests 2b–2f` (owner isolation).

![No token on GET /api/courses](screenshots/43-no-token-401.png)

### 44. Cross-user PUT on User A's course (`PUT /api/courses/{courseAId}`, Test 2d / request 83)

Expected: 404 Not Found. Part of the course-ownership chain with `Test 2a` (request 70: create, spoofed `ownerId` ignored), `Tests 2b–2c` (requests 81–82: list, GET) and `Tests 2e–2f` (requests 84–85: DELETE, then User A's course is unchanged).

![Cross-user PUT on User A's course](screenshots/44-cross-user-put-404.png)

### 45. Cross-user banner upload on User A's course (`PUT /api/courses/{courseAId}/banner`, Test 3d / request 89)

Expected: 404 Not Found. Pairs with the sub-resource isolation checks in `Tests 3a–3c` (requests 86–88: topics, posts, file link).

![Cross-user banner upload on User A's course](screenshots/45-cross-user-banner-404.png)

### 46. Signed file link with one character added (`GET .../files/{id}?t=<token>x`, Test 4c / request 92)

Expected: 404 Not Found. Follows `Test 4a` (request 90, mint link) and `Test 4b` (request 91, `Range` 206), and reinforces the signed-link rejection checks in `77–79` and `94`.

![Signed file link with one character added](screenshots/46-signed-link-mutated-404.png)

### 47. Wrong password on login (`POST /api/auth/login`, Test 5 / request 93)

Expected: 401 Unauthorized. Negative auth check after the setup logins.

![Wrong password on login](screenshots/47-wrong-password.png)

Request `95` deletes the Stage 2 course when you are done (204), which also removes its two uploaded files.

## Summary (Stage 2)

| #  | Test & Request                               | Expected               | Result |
| -- | -------------------------------------------- | ---------------------- | ------ |
| 39 | Mint signed link (req 72)                    | 200 (`?t=<token>`)     | Pass   |
| 40 | MP4 Range via signed link (req 75)           | 206 (`bytes=0-99`)     | Pass   |
| 41 | Tampered token rejected (req 77)             | 404 (`File not found`) | Pass   |
| 42 | Login User A (Setup 0b)                      | 200 (`accessToken`)    | Pass   |
| 43 | No token GET /api/courses (Test 1 / req 80)  | 401                    | Pass   |
| 44 | Cross-user PUT course A (Test 2d / req 83)   | 404                    | Pass   |
| 45 | Cross-user banner A (Test 3d / req 89)       | 404                    | Pass   |
| 46 | Signed link, 1 char added (Test 4c / req 92) | 404                    | Pass   |
| 47 | Wrong password login (Test 5 / req 93)       | 401                    | Pass   |

Requests `73`, `76`, `78`, `79`, `81` to `88`, `90`, `91` and `94` are run and checked but have no screenshot. Their expected status codes are written next to each request in `api-tests.http`.