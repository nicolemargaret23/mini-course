import { Course } from './course.model';
import { filterCourses, sortCourses } from './course-list.utils';

const c = (id: number, title: string, description: string | null = null): Course => ({
  id,
  title,
  description,
  bannerColor: null,
  bannerImageUrl: null,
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

  it('matches text that appears in both fields once, not twice', () => {
    const both = [c(1, 'SQL basics', 'More SQL')];
    expect(filterCourses(both, 'sql')).toHaveLength(1);
  });

  it('keeps spaces inside the text', () => {
    expect(filterCourses(sample, 'banana basics').map((x) => x.id)).toEqual([1]);
    expect(filterCourses(sample, 'banana  basics')).toEqual([]);
  });

  it('treats special characters as plain text, not as a pattern', () => {
    const odd = [
      c(1, 'R&D <intro>', "Student's guide; part 1"),
      c(2, 'Regex (.*) [a-z] \\d+', null),
      c(3, 'Plain', null),
    ];
    for (const text of ['<', '&', "'", ';', '<intro>', '(.*)', '[a-z]', '\\d+', '.*']) {
      expect(() => filterCourses(odd, text)).not.toThrow();
    }
    expect(filterCourses(odd, '<').map((x) => x.id)).toEqual([1]);
    expect(filterCourses(odd, 'r&d').map((x) => x.id)).toEqual([1]);
    expect(filterCourses(odd, "student's").map((x) => x.id)).toEqual([1]);
    expect(filterCourses(odd, ';').map((x) => x.id)).toEqual([1]);
    expect(filterCourses(odd, '(.*)').map((x) => x.id)).toEqual([2]);
    expect(filterCourses(odd, '.*').map((x) => x.id)).toEqual([2]);
  });

  it('returns an empty list for an empty list', () => {
    expect(filterCourses([], 'a')).toEqual([]);
    expect(filterCourses([], '')).toEqual([]);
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

  it('az and za ignore accents and case when comparing titles', () => {
    const mixed = [c(1, 'zebra'), c(2, 'Éclair'), c(3, 'apple')];
    expect(sortCourses(mixed, 'az').map((x) => x.title)).toEqual(['apple', 'Éclair', 'zebra']);
    expect(sortCourses(mixed, 'za').map((x) => x.title)).toEqual(['zebra', 'Éclair', 'apple']);
  });

  it('sorts an empty list and a single course without error', () => {
    for (const key of ['newest', 'az', 'za'] as const) {
      expect(sortCourses([], key)).toEqual([]);
      expect(sortCourses([c(1, 'Only')], key).map((x) => x.id)).toEqual([1]);
    }
  });

  it('sorts ids as numbers, not text', () => {
    const ids = [c(2, 'b'), c(10, 'a'), c(9, 'c')];
    expect(sortCourses(ids, 'newest').map((x) => x.id)).toEqual([10, 9, 2]);
  });

  it('does not change the input', () => {
    const before = sample.map((x) => x.id);
    sortCourses(sample, 'za');
    expect(sample.map((x) => x.id)).toEqual(before);
  });
});
