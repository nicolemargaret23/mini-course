import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Course, CourseInput } from './course.model';

@Service()
export class CourseService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  list(): Observable<Course[]> {
    return this.http.get<Course[]>(this.baseUrl);
  }

  get(id: number): Observable<Course> {
    return this.http.get<Course>(`${this.baseUrl}/${id}`);
  }

  create(input: CourseInput): Observable<Course> {
    return this.http.post<Course>(this.baseUrl, input);
  }

  update(id: number, input: CourseInput): Observable<void> {
    return this.http.put<void>(`${this.baseUrl}/${id}`, input);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  /** Sets or replaces the course photo. Multipart field "file"; the API returns the updated course. */
  uploadBanner(id: number, file: File): Observable<Course> {
    const body = new FormData();
    body.append('file', file);
    // No Content-Type header on purpose: the browser adds multipart/form-data with the boundary.
    return this.http.put<Course>(`${this.baseUrl}/${id}/banner`, body);
  }

  /** Removes the course photo. The colour, if any, stays as the fallback. */
  removeBanner(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}/banner`);
  }
}
