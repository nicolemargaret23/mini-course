# API Test Screenshots

Manual tests of the Courses API at `https://localhost:7100`. The requests are in [`api-tests.http`](https://claude.ai/chat/api-tests.http). Each screenshot below shows the request, the status code and the response.

## Success cases

### 1. Swagger UI

All five endpoints under `/api/courses`.

[Swagger UI](https://claude.ai/chat/screenshots/01-swagger.png)

### 2. GET /api/courses

Expected: 200 with an array.

[List courses](https://claude.ai/chat/screenshots/02-list-200.png)

### 3. POST /api/courses

Expected: 201, a `Location` header, and the title trimmed in the body (sent as `" Intro to Databases "`).

[Create course](https://claude.ai/chat/screenshots/03-create-201.png)

### 4. GET /api/courses/{id}

Expected: 200 with the course created in step 3.

[Get course](https://claude.ai/chat/screenshots/04-get-200.png)

### 5. PUT /api/courses/{id}

Expected: 204, no body.

[Update course](https://claude.ai/chat/screenshots/05-update-204.png)

### 6. DELETE /api/courses/{id}

Expected: 204, no body.

[Delete course](https://claude.ai/chat/screenshots/06-delete-204.png)

## Validation errors (400)

### 7. Blank title

Title is `" "`. Expected: 400 `ProblemDetails` with a Title error.

[Blank title](https://claude.ai/chat/screenshots/07-blank-title-400.png)

### 8. Title with 2 characters

Expected: 400.

[Short title](https://claude.ai/chat/screenshots/08-short-title-400.png)

### 9. Title with 101 characters

Expected: 400.

[Long title](https://claude.ai/chat/screenshots/09-long-title-400.png)

## Not found (404)

### 10. GET /api/courses/99999

Expected: 404 `ProblemDetails`.

[Get missing course](https://claude.ai/chat/screenshots/10-get-404.png)

### 11. PUT /api/courses/99999

Expected: 404 `ProblemDetails`.

[Update missing course](https://claude.ai/chat/screenshots/11-put-404.png)

### 12. DELETE /api/courses/99999

Expected: 404 `ProblemDetails`.

[Delete missing course](https://claude.ai/chat/screenshots/12-delete-404.png)

## Database check

### 13. dbo.Courses in SSMS

```
`SELECT * FROM dbo.Courses` after the update. The row shows the new title and description from the PUT, so the create and the update were both stored. The rejected requests (7 to 9) added no rows.
```

[Courses table in SSMS](https://claude.ai/chat/screenshots/13-ssms-courses.png)

## Summary

| #  | Test           | Expected       | Result |
| -- | -------------- | -------------- | ------ |
| 2  | List           | 200            | Pass   |
| 3  | Create         | 201 + Location | Pass   |
| 4  | Get by id      | 200            | Pass   |
| 5  | Update         | 204            | Pass   |
| 6  | Delete         | 204            | Pass   |
| 7  | Blank title    | 400            | Pass   |
| 8  | 2-char title   | 400            | Pass   |
| 9  | 101-char title | 400            | Pass   |
| 10 | GET 99999      | 404            | Pass   |
| 11 | PUT 99999      | 404            | Pass   |
| 12 | DELETE 99999   | 404            | Pass   |