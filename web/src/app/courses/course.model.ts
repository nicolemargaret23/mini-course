export interface Course {
  id: number;
  title: string;
  description: string | null;
}

export interface CourseInput {
  title: string;
  description: string | null;
}
