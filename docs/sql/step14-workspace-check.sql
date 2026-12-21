-- Step 14 check: run in SSMS against CourseCatalogDb AFTER `dotnet ef database update`.
-- It adds test rows, checks the new tables, and ROLLS EVERYTHING BACK at the end, so nothing is kept.
-- Expected: every line printed starts with PASS. Any FAIL (or an error line) means tell me the output.

USE CourseCatalogDb;
SET NOCOUNT ON;
SET XACT_ABORT OFF;

BEGIN TRANSACTION;
BEGIN TRY
    DECLARE @c int, @t1 int, @t2 int, @p1 int, @p2 int, @n int;

    INSERT Courses (Title) VALUES (N'STEP14 CHECK');
    SET @c = SCOPE_IDENTITY();
    INSERT Topics (CourseId, Name) VALUES (@c, N'Week 1');
    SET @t1 = SCOPE_IDENTITY();
    INSERT Posts (CourseId, TopicId, Title, CreatedAt) VALUES (@c, @t1, N'Post in a topic', SYSUTCDATETIME());
    SET @p1 = SCOPE_IDENTITY();
    INSERT Posts (CourseId, TopicId, Title, CreatedAt) VALUES (@c, NULL, N'Post with no topic', SYSUTCDATETIME());
    SET @p2 = SCOPE_IDENTITY();
    INSERT PostFiles (Id, PostId, OriginalName, StoredName, ContentType, SizeBytes)
        VALUES (NEWID(), @p1, N'notes.pdf', N'00000000-0000-0000-0000-000000000000.pdf', N'application/pdf', 1);
    INSERT PostLinks (PostId, Url, Label) VALUES (@p1, N'https://example.com', NULL);

    -- 1. Same topic name in the same course, different case: must be refused (unique index, case-insensitive).
    BEGIN TRY
        INSERT Topics (CourseId, Name) VALUES (@c, N'WEEK 1');
        PRINT 'FAIL 1: a topic named WEEK 1 was accepted next to Week 1';
    END TRY
    BEGIN CATCH
        PRINT 'PASS 1: duplicate topic name (different case) refused, error ' + CAST(ERROR_NUMBER() AS varchar(10));
    END CATCH;

    -- 2. Deleting a topic that still has posts is blocked by the database (NO ACTION). The API nulls TopicId first.
    BEGIN TRY
        DELETE FROM Topics WHERE Id = @t1;
        PRINT 'FAIL 2: topic with posts was deleted without clearing TopicId';
    END TRY
    BEGIN CATCH
        PRINT 'PASS 2: topic with posts cannot be deleted directly, error ' + CAST(ERROR_NUMBER() AS varchar(10));
    END CATCH;

    -- 3. The API's order: clear TopicId, then delete the topic. Both posts must survive.
    UPDATE Posts SET TopicId = NULL WHERE TopicId = @t1;
    DELETE FROM Topics WHERE Id = @t1;
    SELECT @n = COUNT(*) FROM Posts WHERE CourseId = @c AND TopicId IS NULL;
    PRINT CASE WHEN @n = 2 THEN 'PASS 3: both posts survive and sit under No topic'
               ELSE 'FAIL 3: expected 2 posts with no topic, found ' + CAST(@n AS varchar(10)) END;

    -- 4. Deleting a course removes its topics, posts, files and links (also when a post still points at a topic).
    INSERT Topics (CourseId, Name) VALUES (@c, N'Week 2');
    SET @t2 = SCOPE_IDENTITY();
    UPDATE Posts SET TopicId = @t2 WHERE Id = @p2;
    DELETE FROM Courses WHERE Id = @c;

    SELECT @n = (SELECT COUNT(*) FROM Topics WHERE CourseId = @c)
              + (SELECT COUNT(*) FROM Posts WHERE CourseId = @c)
              + (SELECT COUNT(*) FROM PostFiles WHERE PostId IN (@p1, @p2))
              + (SELECT COUNT(*) FROM PostLinks WHERE PostId IN (@p1, @p2));
    PRINT CASE WHEN @n = 0 THEN 'PASS 4: deleting the course removed its topics, posts, files and links'
               ELSE 'FAIL 4: ' + CAST(@n AS varchar(10)) + ' child rows are left' END;
END TRY
BEGIN CATCH
    PRINT 'ERROR (script stopped): ' + ERROR_MESSAGE();
END CATCH;

IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
PRINT 'Rolled back. Nothing was kept.';
