import { Course } from './course.model';
import { filterCourses, sortCourses } from './course-list.utils';

const c = (id: number, title: string, description: string | null = null): Course => ({
  id,
  title,
  description,
});

const sample = [
  c(1, 'banana basics', 'Fruit and SQL'),
  c(2, 'Apple Pie', null),
  c(3, 'cherry', 'Networking with Packet Tracer'),
];

describe('filterCourses', () => {
  it('returns everything for empty or blank text', () => {
    expect(filterCourses(sample, '')).toHaveLength(3);
    expect(filterCourses(sample, '   ')).toHaveLength(3);
  });

  it('matches the title, ignoring case', () => {
    expect(filterCourses(sample, 'APPLE').map((x) => x.id)).toEqual([2]);
  });

  it('matches the description', () => {
    expect(filterCourses(sample, 'packet').map((x) => x.id)).toEqual([3]);
  });

  it('trims spaces around the text', () => {
    expect(filterCourses(sample, '  cherry  ').map((x) => x.id)).toEqual([3]);
  });

  it('handles a null description and no matches', () => {
    expect(filterCourses(sample, 'zzz')).toEqual([]);
  });

  it('does not change the input', () => {
    const before = [...sample];
    filterCourses(sample, 'a');
    expect(sample).toEqual(before);
  });
});

describe('sortCourses', () => {
  it('newest puts the highest Id first', () => {
    expect(sortCourses(sample, 'newest').map((x) => x.id)).toEqual([3, 2, 1]);
  });

  it('az sorts titles case-insensitively', () => {
    expect(sortCourses(sample, 'az').map((x) => x.title)).toEqual([
      'Apple Pie',
      'banana basics',
      'cherry',
    ]);
  });

  it('za is the reverse of az', () => {
    expect(sortCourses(sample, 'za').map((x) => x.title)).toEqual([
      'cherry',
      'banana basics',
      'Apple Pie',
    ]);
  });

  it('breaks title ties by Id so the order is stable', () => {
    const tied = [c(5, 'Same'), c(2, 'same')];
    expect(sortCourses(tied, 'az').map((x) => x.id)).toEqual([2, 5]);
    expect(sortCourses(tied, 'za').map((x) => x.id)).toEqual([2, 5]);
  });

  it('does not change the input', () => {
    const before = sample.map((x) => x.id);
    sortCourses(sample, 'za');
    expect(sample.map((x) => x.id)).toEqual(before);
  });
});
