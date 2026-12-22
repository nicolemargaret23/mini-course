import { HttpErrorResponse } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { catchError, EMPTY, finalize, map, Observable, tap, throwError } from 'rxjs';
import { ToastService } from '../../ui/toast/toast.service';
import { toApiError } from '../api-error';
import { PostService } from '../post.service';

export const POPUP_BLOCKED_MESSAGE = 'Allow pop-ups for this site and try again.';

/** Open and Download for a post file. Every call asks for a fresh signed link. */
@Service()
export class FileActions {
  private readonly posts = inject(PostService);
  private readonly toasts = inject(ToastService);

  /** Must be called straight from a click: the tab opens now, before the request, so it is not blocked. */
  open(courseId: number, postId: number, fileId: string): Observable<void> {
    const tab = window.open('', '_blank');
    if (!tab) {
      this.toasts.show(POPUP_BLOCKED_MESSAGE, 'error');
      return EMPTY;
    }
    tab.opener = null;
    tab.document.title = 'Opening file…';
    let sent = false;
    return this.link(courseId, postId, fileId).pipe(
      tap((url) => {
        sent = true;
        tab.location.replace(url);
      }),
      map(() => undefined),
      // An error, or leaving the page first (sign out), must not leave a blank tab behind.
      finalize(() => {
        if (!sent) tab.close();
      }),
    );
  }

  download(courseId: number, postId: number, fileId: string): Observable<void> {
    return this.link(courseId, postId, fileId).pipe(
      map((url) => {
        const anchor = document.createElement('a');
        // The signed link already has ?t=, so this is a second parameter.
        anchor.href = `${url}&download=true`;
        anchor.click();
      }),
    );
  }

  private link(courseId: number, postId: number, fileId: string): Observable<string> {
    return this.posts.fileLink(courseId, postId, fileId).pipe(
      catchError((err: HttpErrorResponse) => {
        this.toasts.show(toApiError(err).message, 'error');
        return throwError(() => err);
      }),
    );
  }
}
