/** What the API calls a file's kind. TXT is "text"; DOCX, PPTX and XLSX are "document". */
export type FileKind = 'pdf' | 'video' | 'image' | 'document' | 'text';

export interface PostFile {
  /** Guid. */
  id: string;
  name: string;
  sizeBytes: number;
  kind: FileKind;
  contentType: string;
  /** Download path under /api, e.g. /api/courses/1/posts/2/files/<guid>. Run it through fileSrc() before using it as a link or media source. */
  url: string;
}

export interface PostLink {
  id: number;
  url: string;
  label: string | null;
  /** Host name worked out by the server, for display. */
  host: string;
}

export interface Post {
  id: number;
  courseId: number;
  /** null means "No topic". */
  topicId: number | null;
  title: string;
  /** Plain text, never HTML. */
  body: string | null;
  /** UTC, ends in Z. */
  createdAt: string;
  files: PostFile[];
  links: PostLink[];
}

/** One link as the form holds it and the API receives it. */
export interface LinkInput {
  url: string;
  label?: string | null;
}

/** What the post form hands to PostService.create(). Files are sent as the multipart field "files". */
export interface PostCreateInput {
  title: string;
  body: string | null;
  topicId: number | null;
  links: readonly LinkInput[];
  files: readonly File[];
}

/** Body of PUT on a post. A full replace of title, text, topic and the whole set of links; files are not touched. */
export interface PostUpdateInput {
  title: string;
  body: string | null;
  topicId: number | null;
  links: readonly LinkInput[];
}

/** What PostService.create() emits: any number of progress events, then one done event with the new post. */
export type PostUploadEvent =
  | {
      kind: 'progress';
      loaded: number;
      /** null when the browser does not know the total. */
      total: number | null;
      /** 0 to 100, whole number, or null when the total is unknown. */
      percent: number | null;
    }
  | { kind: 'done'; post: Post };

/** One row of the Files and links tab: a file or a link, flattened out of a post. */
export interface LibraryItem {
  /** Unique across the list: "file:<guid>" or "link:<id>". */
  key: string;
  type: 'file' | 'link';
  /** The file's kind, or "link". */
  kind: FileKind | 'link';
  /** File name; for a link the label, or the address when there is no label. */
  name: string;
  /** Link label as saved (null for files and unlabelled links). */
  label: string | null;
  /** Link host; null for files. */
  host: string | null;
  /** Download path for a file (not yet run through fileSrc), the address for a link. */
  url: string;
  /** 0 for links, so they sort as the smallest. */
  sizeBytes: number;
  /** Set for files, so a row can delete or open one. */
  fileId: string | null;
  postId: number;
  postTitle: string;
  topicId: number | null;
  createdAt: string;
}
