import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Topic } from './topic.model';

/** Topics of one course: /api/courses/{courseId}/topics. Errors reach the caller untouched; map them with toApiError(). */
@Service()
export class TopicService {
  private readonly http = inject(HttpClient);

  list(courseId: number): Observable<Topic[]> {
    return this.http.get<Topic[]>(this.url(courseId));
  }

  /** 201 with the new topic { id, name, postCount: 0 }. A duplicate or bad name is a 400 with the message under "name". */
  create(courseId: number, name: string): Observable<Topic> {
    return this.http.post<Topic>(this.url(courseId), { name });
  }

  rename(courseId: number, topicId: number, name: string): Observable<void> {
    return this.http.put<void>(`${this.url(courseId)}/${topicId}`, { name });
  }

  /** Posts in the topic are kept and move to "No topic". */
  delete(courseId: number, topicId: number): Observable<void> {
    return this.http.delete<void>(`${this.url(courseId)}/${topicId}`);
  }

  private url(courseId: number): string {
    return `${environment.apiUrl}/${courseId}/topics`;
  }
}
