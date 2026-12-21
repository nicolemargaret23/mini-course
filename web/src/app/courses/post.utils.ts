import { environment } from '../../environments/environment';
import { FileKind, LibraryItem, LinkInput, Post } from './post.model';

/** Same limits as the API (PostLinkValidator, UploadRules.Post, PostUploadLimits). The API stays the authority. */
export const MAX_LINKS = 5;
export const MAX_URL_LENGTH = 2000;
export const MAX_LABEL_LENGTH = 100;
export const MAX_FILES = 5;
export const MAX_FILE_BYTES = 50 * 1024 * 1024;
export const MAX_TOTAL_BYTES = 100 * 1024 * 1024;

/** Allowed extensions, lower case, with the dot. */
export const ALLOWED_EXTENSIONS: readonly string[] = [
  '.pdf',
  '.mp4',
  '.webm',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.docx',
  '.pptx',
  '.xlsx',
  '.txt',
];

const KIND_BY_EXTENSION: Readonly<Record<string, FileKind>> = {
  '.pdf': 'pdf',
  '.mp4': 'video',
  '.webm': 'video',
  '.png': 'image',
  '.jpg': 'image',
  '.jpeg': 'image',
  '.webp': 'image',
  '.docx': 'document',
  '.pptx': 'document',
  '.xlsx': 'document',
  '.txt': 'text',
};

/** Turns the API's /api/... path into a full URL for <a href>, <video src> or <img src>. The page runs on port 4200, the API does not. */
export function fileSrc(url: string): string {
  return `${environment.apiOrigin}${url}`;
}

// ---------- links ----------

/**
 * Checks the links of one post before sending. Returns the messages to show under the link list, or an empty list when all is fine.
 * Same rules as the API; a message that would repeat is shown once. The address is judged as typed after trimming.
 */
export function checkLinks(links: readonly LinkInput[]): string[] {
  if (links.length > MAX_LINKS) return [`You can add up to ${MAX_LINKS} links.`];

  const messages: string[] = [];
  const seen = new Set<string>();
  for (const link of links) {
    const message = checkLink(link, seen);
    if (message && !messages.includes(message)) messages.push(message);
  }
  return messages;
}

function checkLink(link: LinkInput, seen: Set<string>): string | null {
  const url = link.url.trim();

  if (url.length > MAX_URL_LENGTH) return `A link can have at most ${MAX_URL_LENGTH} characters.`;
  if (/\s/.test(url) && /^https?:\/\//i.test(url)) return 'That link cannot contain spaces.';
  if (!/^https?:\/\//i.test(url)) return 'That link must start with http:// or https://.';

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return 'That link is not a valid address.';
  }
  if (!parsed.hostname) return 'That link is not a valid address.';

  // The text between :// and the first / ? or # holds any user name or password. "https://@host" has empty user info, so look at the raw text too.
  const authority = url.slice(url.indexOf('://') + 3).split(/[/?#]/, 1)[0];
  if (authority.includes('@')) return 'That link cannot contain a user name or password.';

  if ((link.label?.trim().length ?? 0) > MAX_LABEL_LENGTH) {
    return `A label can have at most ${MAX_LABEL_LENGTH} characters.`;
  }

  // Host case and a trailing slash do not make a different link.
  if (seen.has(parsed.href)) return 'That link is already on this post.';
  seen.add(parsed.href);
  return null;
}

/** The host name of an http or https link, lower case, for display. Anything else gives null. */
export function linkHost(url: string): string | null {
  const text = url.trim();
  if (!/^https?:\/\//i.test(text)) return null;
  try {
    return new URL(text).hostname || null;
  } catch {
    return null;
  }
}

// ---------- files ----------

/** The extension with its dot, lower case. A name with no dot, or only a leading dot, gives an empty text. */
function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot).toLowerCase() : '';
}

/**
 * Checks the files chosen for one post before upload. Returns the messages to show under the file list, or an empty list when all is fine.
 * Same order as the API: the count first, then each file (size before type), then the total.
 */
export function checkFiles(files: readonly File[]): string[] {
  if (files.length > MAX_FILES) return [`You can attach up to ${MAX_FILES} files.`];

  const messages: string[] = [];
  for (const file of files) {
    if (file.size > MAX_FILE_BYTES) {
      messages.push(`${file.name} is larger than ${MAX_FILE_BYTES / (1024 * 1024)} MB.`);
    } else if (!ALLOWED_EXTENSIONS.includes(extensionOf(file.name))) {
      messages.push(`${file.name} is not an allowed file type.`);
    }
  }

  const total = files.reduce((sum, file) => sum + file.size, 0);
  if (total > MAX_TOTAL_BYTES) {
    messages.push(`The files together must be ${MAX_TOTAL_BYTES / (1024 * 1024)} MB or smaller.`);
  }
  return messages;
}

/** 1024-based, one decimal, no trailing ".0": 512 gives "512 B", 1.4 MB gives "1.4 MB", 50 MB gives "50 MB". */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;

  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;
  // Round first, so 1023.96 KB reads "1 MB" and not "1024 KB".
  while (Math.round(value * 10) / 10 >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${(Math.round(value * 10) / 10).toString()} ${units[unit]}`;
}

/** The kind the API would give a file with this name (pdf, video, image, document or text). Unknown extensions count as document, like the API. */
export function fileKind(name: string): FileKind {
  return KIND_BY_EXTENSION[extensionOf(name)] ?? 'document';
}

// ---------- Files and links tab ----------

export type FileFilterType = 'all' | 'pdf' | 'video' | 'image' | 'document' | 'link';

/** 'all' topics, 'none' for posts with no topic, or a topic id. */
export type FileTopicFilter = 'all' | 'none' | number;

export interface FileFilter {
  type: FileFilterType;
  topic: FileTopicFilter;
  text: string;
}

export type FileSortKey = 'newest' | 'name' | 'largest';

/** Every file and every link of the course, flattened from its posts (any order; sort afterwards). */
export function toLibraryItems(posts: readonly Post[]): LibraryItem[] {
  const items: LibraryItem[] = [];
  for (const post of posts) {
    const common = {
      postId: post.id,
      postTitle: post.title,
      topicId: post.topicId,
      createdAt: post.createdAt,
    };
    for (const file of post.files) {
      items.push({
        ...common,
        key: `file:${file.id}`,
        type: 'file',
        kind: file.kind,
        name: file.name,
        label: null,
        host: null,
        url: file.url,
        sizeBytes: file.sizeBytes,
        fileId: file.id,
      });
    }
    for (const link of post.links) {
      items.push({
        ...common,
        key: `link:${link.id}`,
        type: 'link',
        kind: 'link',
        name: link.label || link.url,
        label: link.label,
        host: link.host,
        url: link.url,
        sizeBytes: 0,
        fileId: null,
      });
    }
  }
  return items;
}

/**
 * Keeps the rows that pass the type, the topic and the search text. The text is trimmed, case-insensitive and matches
 * a file's name, or a link's label or host. "Document" also covers TXT files (kind "text"), which have no filter of their own.
 */
export function filterFiles(items: readonly LibraryItem[], filter: FileFilter): LibraryItem[] {
  const needle = filter.text.trim().toLowerCase();
  return items.filter((item) => {
    if (!matchesType(item, filter.type)) return false;
    if (filter.topic === 'none' && item.topicId !== null) return false;
    if (typeof filter.topic === 'number' && item.topicId !== filter.topic) return false;
    if (!needle) return true;
    const haystack = item.type === 'file' ? [item.name] : [item.label ?? '', item.host ?? ''];
    return haystack.some((text) => text.toLowerCase().includes(needle));
  });
}

function matchesType(item: LibraryItem, type: FileFilterType): boolean {
  switch (type) {
    case 'all':
      return true;
    case 'document':
      return item.kind === 'document' || item.kind === 'text';
    default:
      return item.kind === type;
  }
}

/**
 * Returns a sorted copy. newest: the post's date, latest first. name: A to Z ignoring case and accents. largest: biggest first,
 * links count as size 0. Ties fall back to the name, then the key, so the order never jumps around.
 */
export function sortFiles(items: readonly LibraryItem[], key: FileSortKey): LibraryItem[] {
  const byName = (a: LibraryItem, b: LibraryItem) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || a.key.localeCompare(b.key);
  const time = (item: LibraryItem) => Date.parse(item.createdAt) || 0;

  const copy = [...items];
  switch (key) {
    case 'newest':
      return copy.sort((a, b) => time(b) - time(a) || b.postId - a.postId || byName(a, b));
    case 'name':
      return copy.sort(byName);
    case 'largest':
      return copy.sort((a, b) => b.sizeBytes - a.sizeBytes || byName(a, b));
  }
}
