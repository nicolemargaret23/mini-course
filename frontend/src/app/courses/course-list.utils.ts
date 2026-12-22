import { Course } from './course.model';

export type SortKey = 'newest' | 'az' | 'za';

/** Keeps courses whose title or description contains the text. Case-insensitive, ignores outer spaces. */
export function filterCourses(courses: readonly Course[], text: string): Course[] {
  const needle = text.trim().toLowerCase();
  if (!needle) return [...courses];
  return courses.filter(
    (c) =>
      c.title.toLowerCase().includes(needle) ||
      (c.description ?? '').toLowerCase().includes(needle),
  );
}

/** Returns a sorted copy. newest = Id descending; az and za compare titles case-insensitively. */
export function sortCourses(courses: readonly Course[], key: SortKey): Course[] {
  const compareTitles = (a: Course, b: Course) =>
    a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
  const copy = [...courses];
  switch (key) {
    case 'newest':
      return copy.sort((a, b) => b.id - a.id);
    case 'az':
      return copy.sort((a, b) => compareTitles(a, b) || a.id - b.id);
    case 'za':
      return copy.sort((a, b) => compareTitles(b, a) || a.id - b.id);
  }
}
