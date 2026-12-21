-- Step 15: proves that deleting a topic keeps its posts and moves them to "No topic" (TopicId = NULL).
-- Posts cannot be created through the API yet, so this script adds them directly.
--
-- How to use it (SSMS, database CourseCatalogDb):
--   1. In docs/api-tests.http send requests 30 to 39 (this creates the topic "Delete me" in "Topics test course A").
--   2. Select ONLY Part A below and press Execute. Then send requests 40 and 41 in api-tests.http (41 deletes the topic).
--   3. Select ONLY Part B below and press Execute. Every line it prints should start with PASS.
--   4. Carry on with request 42 and the rest. Request 45 deletes the test course, and its posts go with it.
-- Do not run the whole file at once: Part B must run after the DELETE in request 41.

USE CourseCatalogDb;
GO

-- ===== PART A: add two posts under the topic "Delete me" =====
DECLARE @c int = (SELECT TOP 1 Id FROM Courses WHERE Title = N'Topics test course A' AND DeletedAt IS NULL ORDER BY Id DESC);
DECLARE @t int = (SELECT Id FROM Topics WHERE CourseId = @c AND Name = N'Delete me');

IF @c IS NULL OR @t IS NULL
    PRINT 'Not ready: send requests 30 to 39 in docs/api-tests.http first.';
ELSE
BEGIN
    INSERT Posts (CourseId, TopicId, Title, CreatedAt) VALUES
        (@c, @t, N'Seeded post 1', SYSUTCDATETIME()),
        (@c, @t, N'Seeded post 2', SYSUTCDATETIME());

    SELECT Id, Title, TopicId FROM Posts WHERE CourseId = @c ORDER BY Id;
    PRINT 'Part A done: 2 posts now sit under the topic "Delete me" (TopicId ' + CAST(@t AS varchar(10)) + ').';
END
GO

-- ===== PART B: run after request 41 (DELETE topic) =====
DECLARE @c int = (SELECT TOP 1 Id FROM Courses WHERE Title = N'Topics test course A' AND DeletedAt IS NULL ORDER BY Id DESC);
DECLARE @posts int = (SELECT COUNT(*) FROM Posts WHERE CourseId = @c AND Title LIKE N'Seeded post %');
DECLARE @orphaned int = (SELECT COUNT(*) FROM Posts WHERE CourseId = @c AND Title LIKE N'Seeded post %' AND TopicId IS NULL);
DECLARE @topic int = (SELECT COUNT(*) FROM Topics WHERE CourseId = @c AND Name = N'Delete me');

SELECT Id, Title, TopicId FROM Posts WHERE CourseId = @c ORDER BY Id;

PRINT CASE WHEN @posts = 2 THEN 'PASS B1: both posts survived the topic delete'
           ELSE 'FAIL B1: expected 2 seeded posts, found ' + CAST(@posts AS varchar(10)) END;
PRINT CASE WHEN @orphaned = 2 THEN 'PASS B2: both posts have TopicId NULL (No topic)'
           ELSE 'FAIL B2: expected 2 posts with TopicId NULL, found ' + CAST(@orphaned AS varchar(10)) END;
PRINT CASE WHEN @topic = 0 THEN 'PASS B3: the topic "Delete me" is gone'
           ELSE 'FAIL B3: the topic is still there' END;
GO
