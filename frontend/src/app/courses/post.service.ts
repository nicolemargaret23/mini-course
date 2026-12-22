import { HttpClient, HttpEvent, HttpEventType } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { filter, map, Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Post, PostCreateInput, PostUpdateInput, PostUploadEvent } from './post.model';
import { fileSrc } from './post.utils';

/** Posts of one course: /api/courses/{courseId}/posts. Errors reach the caller untouched; map them with toApiError(). */
@Service()
export class PostService {
  private readonly http = inject(HttpClient);

  /** Newest first, files and links included. */
  list(courseId: number): Observable<Post[]> {
    return this.http.get<Post[]>(this.url(courseId));
  }

  /**
   * Multipart upload. Emits progress events while the body is sent, then one done event with the created post, then completes.
   * Unsubscribing cancels the request (the browser aborts it, so no post and no file is left behind).
   */
  create(courseId: number, input: PostCreateInput): Observable<PostUploadEvent> {
    const body = new FormData();
    body.append('title', input.title);
    if (input.body) body.append('body', input.body);
    if (input.topicId !== null) body.append('topicId', String(input.topicId));
    // The API reads links from one text field holding JSON. Leaving it out means no links.
    if (input.links.length > 0) body.append('links', JSON.stringify(input.links));
    for (const file of input.files) body.append('files', file, file.name);

    // No Content-Type header on purpose: the browser adds multipart/form-data with the boundary.
    return this.http
      .post<Post>(this.url(courseId), body, { reportProgress: true, observe: 'events' })
      .pipe(
        map(toUploadEvent),
        filter((event): event is PostUploadEvent => event !== null),
      );
  }

  /** Full replace of title, text, topic and links (this is how a post moves to another topic). Always sends links: leaving them out removes them all. */
  update(courseId: number, postId: number, input: PostUpdateInput): Observable<void> {
    return this.http.put<void>(`${this.url(courseId)}/${postId}`, {
      title: input.title,
      body: input.body,
      topicId: input.topicId,
      links: input.links,
    });
  }

  delete(courseId: number, postId: number): Observable<void> {
    return this.http.delete<void>(`${this.url(courseId)}/${postId}`);
  }

  deleteFile(courseId: number, postId: number, fileId: string): Observable<void> {
    return this.http.delete<void>(`${this.url(courseId)}/${postId}/files/${fileId}`);
  }

  /**
   * Asks the API for a signed link to one file (valid 5 minutes) and returns it as a full URL.
   * Use it for a video, image or Download link, which cannot send a bearer token. A 404 means the file is gone.
   */
  fileLink(courseId: number, postId: number, fileId: string): Observable<string> {
    return this.http
      .post<{ url: string }>(`${this.url(courseId)}/${postId}/files/${fileId}/link`, {})
      .pipe(map((res) => fileSrc(res.url)));
  }

  private url(courseId: number): string {
    return `${environment.apiUrl}/${courseId}/posts`;
  }
}

// Sent, ResponseHeader and DownloadProgress carry nothing the screen needs.
function toUploadEvent(event: HttpEvent<Post>): PostUploadEvent | null {
  switch (event.type) {
    case HttpEventType.UploadProgress: {
      const total = event.total ?? null;
      const percent = total ? Math.min(100, Math.round((event.loaded / total) * 100)) : null;
      return { kind: 'progress', loaded: event.loaded, total, percent };
    }
    case HttpEventType.Response:
      return event.body ? { kind: 'done', post: event.body } : null;
    default:
      return null;
  }
}
