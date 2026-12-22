/** GET /api/courses/{courseId}/topics. postCount is how many posts of the course sit in the topic. */
export interface Topic {
  id: number;
  name: string;
  postCount: number;
}

/** Body of POST and PUT on a topic. The API trims the name and checks 2 to 60 characters. */
export interface TopicInput {
  name: string;
}
