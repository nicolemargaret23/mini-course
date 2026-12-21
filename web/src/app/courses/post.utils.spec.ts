import { environment } from '../../environments/environment';
import { LibraryItem, Post } from './post.model';
import {
  ALLOWED_EXTENSIONS,
  checkFiles,
  checkLinks,
  fileKind,
  FileFilter,
  filterFiles,
  fileSrc,
  formatBytes,
  linkHost,
  MAX_FILE_BYTES,
  MAX_TOTAL_BYTES,
  sortFiles,
  toLibraryItems,
} from './post.utils';

const MB = 1024 * 1024;

/** A File that reports the size we want without allocating it. */
const fileOf = (name: string, size = 10) => {
  const file = new File([], name);
  Object.defineProperty(file, 'size', { value: size });
  return file;
};

describe('fileSrc', () => {
  it('puts the API origin in front of the /api path', () => {
    expect(fileSrc('/api/courses/1/posts/2/files/abc')).toBe(
      `${environment.apiOrigin}/api/courses/1/posts/2/files/abc`,
    );
    expect(fileSrc('/api/courses/1/posts/2/files/abc')).toBe(
      'https://localhost:7100/api/courses/1/posts/2/files/abc',
    );
  });
});

describe('checkLinks', () => {
  const ok = (url: string, label: string | null = null) => ({ url, label });

  it('accepts no links, and http and https links with or without a label', () => {
    expect(checkLinks([])).toEqual([]);
    expect(
      checkLinks([ok('http://example.com'), ok('https://example.com/a?b=1#c', 'Notes')]),
    ).toEqual([]);
  });

  it('accepts the scheme in any case and ignores spaces around the address', () => {
    expect(checkLinks([ok('HTTPS://Example.com'), ok('  http://example.org/x  ')])).toEqual([]);
  });

  it('allows exactly 5 links and refuses a sixth', () => {
    const five = [1, 2, 3, 4, 5].map((n) => ok(`https://example.com/${n}`));
    expect(checkLinks(five)).toEqual([]);
    expect(checkLinks([...five, ok('https://example.com/6')])).toEqual([
      'You can add up to 5 links.',
    ]);
  });

  it('refuses anything that does not start with http:// or https://', () => {
    const bad = [
      'javascript:alert(1)',
      'data:text/html,<b>x</b>',
      'file:///etc/passwd',
      'ftp://example.com',
      'mailto:a@b.c',
      '//example.com',
      'example.com',
      '/relative/path',
      'http:/example.com',
      '',
      '   ',
    ];
    for (const url of bad) {
      expect(checkLinks([ok(url)])).toEqual(['That link must start with http:// or https://.']);
    }
  });

  it('says it once when several links break the same rule', () => {
    expect(checkLinks([ok('ftp://a.com'), ok('ftp://b.com')])).toEqual([
      'That link must start with http:// or https://.',
    ]);
  });

  it('reports different problems in the order the links appear', () => {
    expect(checkLinks([ok('ftp://a.com'), ok('https://a.com'), ok('https://a.com')])).toEqual([
      'That link must start with http:// or https://.',
      'That link is already on this post.',
    ]);
  });

  it('allows 2000 characters and refuses 2001', () => {
    const prefix = 'https://example.com/';
    expect(checkLinks([ok(prefix + 'a'.repeat(2000 - prefix.length))])).toEqual([]);
    expect(checkLinks([ok(prefix + 'a'.repeat(2001 - prefix.length))])).toEqual([
      'A link can have at most 2000 characters.',
    ]);
  });

  it('allows a label of 100 characters and refuses 101', () => {
    expect(checkLinks([ok('https://example.com', 'x'.repeat(100))])).toEqual([]);
    expect(checkLinks([ok('https://example.com', 'x'.repeat(101))])).toEqual([
      'A label can have at most 100 characters.',
    ]);
  });

  it('counts a blank or missing label as no label', () => {
    expect(checkLinks([ok('https://example.com', '   '), { url: 'https://example.org' }])).toEqual(
      [],
    );
  });

  it('refuses a duplicate, ignoring host case and a trailing slash', () => {
    const message = ['That link is already on this post.'];
    expect(checkLinks([ok('https://example.com/a'), ok('https://example.com/a')])).toEqual(message);
    expect(checkLinks([ok('https://Example.COM'), ok('https://example.com/')])).toEqual(message);
    expect(checkLinks([ok('https://example.com/a'), ok('https://example.com/b')])).toEqual([]);
    expect(
      checkLinks([ok('https://example.com/a'), ok('https://example.com/a', 'Other label')]),
    ).toEqual(message);
  });

  it('refuses a link with spaces inside, a user name or password, or no host', () => {
    expect(checkLinks([ok('https://exa mple.com')])).toEqual(['That link cannot contain spaces.']);
    expect(checkLinks([ok('https://user:pw@example.com')])).toEqual([
      'That link cannot contain a user name or password.',
    ]);
    expect(checkLinks([ok('https://@example.com')])).toEqual([
      'That link cannot contain a user name or password.',
    ]);
    expect(checkLinks([ok('https://')])).toEqual(['That link is not a valid address.']);
  });

  it('allows an @ in the path or query', () => {
    expect(checkLinks([ok('https://example.com/@user'), ok('https://example.com/?a=b@c')])).toEqual(
      [],
    );
  });

  it('does not change the input', () => {
    const links = [ok(' https://example.com ', 'x')];
    const before = JSON.stringify(links);
    checkLinks(links);
    expect(JSON.stringify(links)).toBe(before);
  });
});

describe('linkHost', () => {
  it('gives the host name in lower case, without scheme, port, path or user info', () => {
    expect(linkHost('https://Example.COM/a/b?c=1#d')).toBe('example.com');
    expect(linkHost('http://docs.example.org:8080/x')).toBe('docs.example.org');
    expect(linkHost('  https://www.example.com  ')).toBe('www.example.com');
  });

  it('gives null for anything that is not an http or https address', () => {
    for (const url of [
      '',
      'example.com',
      'ftp://example.com',
      'javascript:alert(1)',
      'https://',
      'not a url',
    ]) {
      expect(linkHost(url)).toBeNull();
    }
  });
});

describe('checkFiles', () => {
  it('accepts no files and every allowed extension', () => {
    expect(checkFiles([])).toEqual([]);
    for (const ext of ALLOWED_EXTENSIONS) {
      expect(checkFiles([fileOf(`a${ext}`)])).toEqual([]);
    }
    expect(ALLOWED_EXTENSIONS).toHaveLength(11);
  });

  it('ignores the case of the extension', () => {
    expect(checkFiles([fileOf('SLIDES.PPTX'), fileOf('Photo.JpG')])).toEqual([]);
  });

  it('allows 5 files and refuses a sixth', () => {
    const five = ['a', 'b', 'c', 'd', 'e'].map((n) => fileOf(`${n}.pdf`));
    expect(checkFiles(five)).toEqual([]);
    expect(checkFiles([...five, fileOf('f.pdf')])).toEqual(['You can attach up to 5 files.']);
  });

  it('names a file with a type that is not allowed', () => {
    expect(checkFiles([fileOf('lesson.exe')])).toEqual(['lesson.exe is not an allowed file type.']);
    for (const name of [
      'page.html',
      'logo.svg',
      'a.zip',
      'run.js',
      'noextension',
      '.pdf',
      'file.',
      'a.pdf.exe',
    ]) {
      expect(checkFiles([fileOf(name)])).toEqual([`${name} is not an allowed file type.`]);
    }
  });

  it('uses the last extension, so a.tar.pdf is a PDF', () => {
    expect(checkFiles([fileOf('a.tar.pdf')])).toEqual([]);
  });

  it('allows exactly 50 MB and refuses one byte more', () => {
    expect(MAX_FILE_BYTES).toBe(50 * MB);
    expect(checkFiles([fileOf('video.mp4', 50 * MB)])).toEqual([]);
    expect(checkFiles([fileOf('video.mp4', 50 * MB + 1)])).toEqual([
      'video.mp4 is larger than 50 MB.',
    ]);
  });

  it('reports size before type, like the API, and only one message per file', () => {
    expect(checkFiles([fileOf('big.exe', 51 * MB)])).toEqual(['big.exe is larger than 50 MB.']);
  });

  it('reports every bad file, in the order chosen', () => {
    expect(checkFiles([fileOf('ok.pdf'), fileOf('a.exe'), fileOf('b.mp4', 60 * MB)])).toEqual([
      'a.exe is not an allowed file type.',
      'b.mp4 is larger than 50 MB.',
    ]);
  });

  it('allows a total of exactly 100 MB and refuses one byte more', () => {
    expect(MAX_TOTAL_BYTES).toBe(100 * MB);
    expect(checkFiles([fileOf('a.mp4', 50 * MB), fileOf('b.mp4', 50 * MB)])).toEqual([]);
    expect(
      checkFiles([fileOf('a.mp4', 50 * MB), fileOf('b.mp4', 50 * MB), fileOf('c.pdf', 1)]),
    ).toEqual(['The files together must be 100 MB or smaller.']);
  });

  it('puts the count message alone when there are too many files', () => {
    const six = ['a', 'b', 'c', 'd', 'e', 'f'].map((n) => fileOf(`${n}.exe`));
    expect(checkFiles(six)).toEqual(['You can attach up to 5 files.']);
  });
});

describe('formatBytes', () => {
  it('shows plain bytes under 1 KB', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1)).toBe('1 B');
    expect(formatBytes(1023)).toBe('1023 B');
  });

  it('shows KB, MB and GB with one decimal and no trailing .0', () => {
    expect(formatBytes(1024)).toBe('1 KB');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(Math.round(1.4 * MB))).toBe('1.4 MB');
    expect(formatBytes(50 * MB)).toBe('50 MB');
    expect(formatBytes(100 * MB)).toBe('100 MB');
    expect(formatBytes(1024 * MB)).toBe('1 GB');
    expect(formatBytes(2.5 * 1024 * MB)).toBe('2.5 GB');
  });

  it('rolls up instead of showing 1024 of the smaller unit', () => {
    expect(formatBytes(MB - 1)).toBe('1 MB');
    expect(formatBytes(1024 * MB - 1)).toBe('1 GB');
  });

  it('gives "0 B" for negative or not-a-number values', () => {
    for (const n of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(formatBytes(n)).toBe('0 B');
    }
  });
});

describe('fileKind', () => {
  it('maps each allowed extension to the API kind', () => {
    expect(fileKind('a.pdf')).toBe('pdf');
    expect(fileKind('a.mp4')).toBe('video');
    expect(fileKind('a.webm')).toBe('video');
    for (const name of ['a.png', 'a.jpg', 'a.jpeg', 'a.webp']) expect(fileKind(name)).toBe('image');
    for (const name of ['a.docx', 'a.pptx', 'a.xlsx']) expect(fileKind(name)).toBe('document');
    expect(fileKind('a.txt')).toBe('text');
  });

  it('ignores case and uses the last extension', () => {
    expect(fileKind('REPORT.PDF')).toBe('pdf');
    expect(fileKind('movie.final.WebM')).toBe('video');
  });

  it('calls an unknown or missing extension a document, like the API', () => {
    expect(fileKind('a.exe')).toBe('document');
    expect(fileKind('noextension')).toBe('document');
    expect(fileKind('')).toBe('document');
  });
});

// ---------- Files and links tab ----------

const FILE_A = 'aaaaaaaa-0000-4000-8000-000000000001';
const FILE_B = 'bbbbbbbb-0000-4000-8000-000000000002';
const FILE_C = 'cccccccc-0000-4000-8000-000000000003';
const FILE_D = 'dddddddd-0000-4000-8000-000000000004';

const posts: Post[] = [
  {
    id: 3,
    courseId: 1,
    topicId: 10,
    title: 'Week 2',
    body: null,
    createdAt: '2026-12-21T10:00:00Z',
    files: [
      {
        id: FILE_A,
        name: 'Slides.pptx',
        sizeBytes: 5 * MB,
        kind: 'document',
        contentType: 'x',
        url: '/a',
      },
      {
        id: FILE_B,
        name: 'lecture.mp4',
        sizeBytes: 40 * MB,
        kind: 'video',
        contentType: 'x',
        url: '/b',
      },
    ],
    links: [
      {
        id: 1,
        url: 'https://docs.example.org/guide',
        label: 'Study Guide',
        host: 'docs.example.org',
      },
    ],
  },
  {
    id: 2,
    courseId: 1,
    topicId: null,
    title: 'Week 1',
    body: null,
    createdAt: '2026-12-20T10:00:00Z',
    files: [
      { id: FILE_C, name: 'Notes.txt', sizeBytes: 2048, kind: 'text', contentType: 'x', url: '/c' },
      {
        id: FILE_D,
        name: 'syllabus.pdf',
        sizeBytes: 1 * MB,
        kind: 'pdf',
        contentType: 'x',
        url: '/d',
      },
    ],
    links: [{ id: 2, url: 'https://example.com/x', label: null, host: 'example.com' }],
  },
];

const all = () => toLibraryItems(posts);
const keys = (items: readonly LibraryItem[]) => items.map((i) => i.key);
const noFilter: FileFilter = { type: 'all', topic: 'all', text: '' };

describe('toLibraryItems', () => {
  it('flattens every file and link of every post', () => {
    expect(keys(all())).toEqual([
      `file:${FILE_A}`,
      `file:${FILE_B}`,
      'link:1',
      `file:${FILE_C}`,
      `file:${FILE_D}`,
      'link:2',
    ]);
  });

  it('carries the post, topic and date on each row', () => {
    const row = all().find((i) => i.key === `file:${FILE_C}`);
    expect(row).toMatchObject({
      type: 'file',
      kind: 'text',
      name: 'Notes.txt',
      sizeBytes: 2048,
      fileId: FILE_C,
      host: null,
      postId: 2,
      postTitle: 'Week 1',
      topicId: null,
      createdAt: '2026-12-20T10:00:00Z',
    });
  });

  it('shows a link by its label, or by its address when it has none, and gives it size 0', () => {
    const [labelled, bare] = all().filter((i) => i.type === 'link');
    expect(labelled).toMatchObject({
      kind: 'link',
      name: 'Study Guide',
      label: 'Study Guide',
      host: 'docs.example.org',
      sizeBytes: 0,
      fileId: null,
    });
    expect(bare).toMatchObject({ name: 'https://example.com/x', label: null, host: 'example.com' });
  });

  it('gives an empty list for no posts and for posts with nothing attached', () => {
    expect(toLibraryItems([])).toEqual([]);
    expect(toLibraryItems([{ ...posts[0], files: [], links: [] }])).toEqual([]);
  });
});

describe('filterFiles', () => {
  it('keeps everything for All, all topics and no text', () => {
    expect(filterFiles(all(), noFilter)).toHaveLength(6);
  });

  it('filters by type', () => {
    expect(keys(filterFiles(all(), { ...noFilter, type: 'pdf' }))).toEqual([`file:${FILE_D}`]);
    expect(keys(filterFiles(all(), { ...noFilter, type: 'video' }))).toEqual([`file:${FILE_B}`]);
    expect(filterFiles(all(), { ...noFilter, type: 'image' })).toEqual([]);
    expect(keys(filterFiles(all(), { ...noFilter, type: 'link' }))).toEqual(['link:1', 'link:2']);
  });

  it('Document covers Office files and TXT files', () => {
    expect(keys(filterFiles(all(), { ...noFilter, type: 'document' }))).toEqual([
      `file:${FILE_A}`,
      `file:${FILE_C}`,
    ]);
  });

  it('filters by topic, and "none" means posts with no topic', () => {
    expect(keys(filterFiles(all(), { ...noFilter, topic: 10 }))).toEqual([
      `file:${FILE_A}`,
      `file:${FILE_B}`,
      'link:1',
    ]);
    expect(keys(filterFiles(all(), { ...noFilter, topic: 'none' }))).toEqual([
      `file:${FILE_C}`,
      `file:${FILE_D}`,
      'link:2',
    ]);
    expect(filterFiles(all(), { ...noFilter, topic: 99 })).toEqual([]);
  });

  it('searches file names, ignoring case and outer spaces', () => {
    expect(keys(filterFiles(all(), { ...noFilter, text: '  SLIDES ' }))).toEqual([
      `file:${FILE_A}`,
    ]);
    expect(keys(filterFiles(all(), { ...noFilter, text: '.mp4' }))).toEqual([`file:${FILE_B}`]);
  });

  it('searches link labels and hosts', () => {
    expect(keys(filterFiles(all(), { ...noFilter, text: 'study' }))).toEqual(['link:1']);
    expect(keys(filterFiles(all(), { ...noFilter, text: 'docs.example' }))).toEqual(['link:1']);
    expect(keys(filterFiles(all(), { ...noFilter, text: 'example.com' }))).toEqual(['link:2']);
  });

  it('does not search the address path or the scheme of a link, only its label and host', () => {
    expect(filterFiles(all(), { ...noFilter, text: 'https' })).toEqual([]);
    expect(filterFiles(all(), { ...noFilter, text: '/guide' })).toEqual([]);
  });

  it('does not search a file name through its post title or its download path', () => {
    expect(filterFiles(all(), { ...noFilter, text: 'week' })).toEqual([]);
  });

  it('combines type, topic and text', () => {
    expect(keys(filterFiles(all(), { type: 'document', topic: 'none', text: 'notes' }))).toEqual([
      `file:${FILE_C}`,
    ]);
    expect(filterFiles(all(), { type: 'video', topic: 'none', text: '' })).toEqual([]);
  });

  it('treats special characters as plain text, not as a pattern', () => {
    for (const text of ['(', '[a-z]', '.*', '\\', '<b>']) {
      expect(() => filterFiles(all(), { ...noFilter, text })).not.toThrow();
    }
    expect(filterFiles(all(), { ...noFilter, text: '.*' })).toEqual([]);
  });

  it('handles an empty list and does not change the input', () => {
    expect(filterFiles([], noFilter)).toEqual([]);
    const items = all();
    const before = keys(items);
    filterFiles(items, { ...noFilter, text: 'a' });
    expect(keys(items)).toEqual(before);
  });
});

describe('sortFiles', () => {
  it('newest puts the latest post first, then the post id, then the name', () => {
    expect(sortFiles(all(), 'newest').map((i) => i.name)).toEqual([
      'lecture.mp4',
      'Slides.pptx',
      'Study Guide',
      'https://example.com/x',
      'Notes.txt',
      'syllabus.pdf',
    ]);
  });

  it('name sorts A to Z ignoring case', () => {
    expect(sortFiles(all(), 'name').map((i) => i.name)).toEqual([
      'https://example.com/x',
      'lecture.mp4',
      'Notes.txt',
      'Slides.pptx',
      'Study Guide',
      'syllabus.pdf',
    ]);
  });

  it('largest puts the biggest first and links last (size 0)', () => {
    const sorted = sortFiles(all(), 'largest');
    expect(sorted.map((i) => i.sizeBytes)).toEqual([40 * MB, 5 * MB, 1 * MB, 2048, 0, 0]);
    expect(keys(sorted).slice(-2)).toEqual(['link:2', 'link:1']);
  });

  it('breaks ties by name, then by key, so the order is stable', () => {
    const twins: LibraryItem[] = [
      { ...all()[0], key: 'file:z', name: 'same.pdf', sizeBytes: 5, postId: 1 },
      { ...all()[0], key: 'file:a', name: 'Same.pdf', sizeBytes: 5, postId: 1 },
    ];
    expect(keys(sortFiles(twins, 'name'))).toEqual(['file:a', 'file:z']);
    expect(keys(sortFiles(twins, 'largest'))).toEqual(['file:a', 'file:z']);
    expect(keys(sortFiles(twins, 'newest'))).toEqual(['file:a', 'file:z']);
  });

  it('ignores accents and case when sorting names', () => {
    const [base] = all();
    const rows: LibraryItem[] = [
      { ...base, key: 'file:1', name: 'zebra.pdf' },
      { ...base, key: 'file:2', name: 'Éclair.pdf' },
      { ...base, key: 'file:3', name: 'apple.pdf' },
    ];
    expect(sortFiles(rows, 'name').map((i) => i.name)).toEqual([
      'apple.pdf',
      'Éclair.pdf',
      'zebra.pdf',
    ]);
  });

  it('newest treats an unreadable date as the oldest', () => {
    const [base] = all();
    const rows: LibraryItem[] = [
      { ...base, key: 'file:1', name: 'a', createdAt: 'not a date', postId: 9 },
      { ...base, key: 'file:2', name: 'b', createdAt: '2026-01-01T00:00:00Z', postId: 1 },
    ];
    expect(keys(sortFiles(rows, 'newest'))).toEqual(['file:2', 'file:1']);
  });

  it('sorts an empty list and a single row without error', () => {
    for (const key of ['newest', 'name', 'largest'] as const) {
      expect(sortFiles([], key)).toEqual([]);
      expect(sortFiles([all()[0]], key)).toHaveLength(1);
    }
  });

  it('does not change the input', () => {
    const items = all();
    const before = keys(items);
    sortFiles(items, 'largest');
    expect(keys(items)).toEqual(before);
  });
});
