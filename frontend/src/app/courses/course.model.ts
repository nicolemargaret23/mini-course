export interface Course {
  id: number;
  title: string;
  description: string | null;
  bannerColor: string | null;
  /** Path on the API, e.g. /uploads/banners/<guid>.png. Run it through bannerImageSrc() before using it as an image source. */
  bannerImageUrl: string | null;
}

export interface CourseInput {
  title: string;
  description: string | null;
  bannerColor: string | null;
}
