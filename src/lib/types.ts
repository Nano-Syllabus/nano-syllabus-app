// Shapes returned by nano-syllabus-server (internal/store).

export type User = {
  id: number;
  email: string;
  name: string;
  role?: 'student' | 'teacher' | 'admin';
  /** false until the onboarding step is done (name + answer language). */
  onboarded?: boolean;
  languagePref?: 'EN' | 'RN';
  /** The program picked on Explore Courses ("bei"), or "" before that. */
  program?: string;
};

export type CourseCard = {
  slug: string;
  title: string;
  tagline: string;
  coverUrl: string;
  level: string;
  pricePaisa: number;
  subjectCount: number;
  lessonCount: number;
  /** Seconds of video across the course (measured from published lessons) and its interactive exercises. */
  durationSeconds?: number;
  exerciseCount?: number;
};

/** One syllabus topic of a unit; soon = no lesson yet. */
/** lesson / preview: the topic's lesson and whether it is a demo lesson (open to anyone signed in), from /api/courses/:slug. */
export type Topic = { id: string; title: string; soon?: boolean; lesson?: number; preview?: boolean };

export type SubjectSummary = { slug: string; title: string; description: string; lessonCount: number; done: number; topics?: Topic[] };

export type CourseDetail = CourseCard & {
  description: string;
  updatedAt: string;
  subjects: SubjectSummary[];
  owned: boolean;
};

export type LessonKind = 'video' | 'interactive' | 'article';

export type LessonSummary = {
  id: number;
  slug: string;
  title: string;
  kind: LessonKind;
  durationSeconds: number;
  isPreview: boolean;
  completed: boolean;
  positionSeconds: number;
  /** The syllabus topic it covers ("4.1"), for courses made in the toolkit. */
  topic?: string;
  /** The studio made a Red Pen game for it (the URL comes with the lesson, to whoever can open it). */
  hasGame?: boolean;
  /** About how many minutes that game takes (the server's estimate). */
  gameMinutes?: number;
  /** The video's segments by name, in play order; /app/watch/:id?part=<id> opens the player there. */
  /** `model`: a model-question segment, its title the question itself (builds from 2026-12-17; older ones say "Model Question 1"). */
  parts?: { id: string; title: string; model?: boolean; poster?: string; seconds?: number }[]; // seconds = how long it plays (2026-12-20); poster = the video's first slide (studio publishes since 2026-12-17)
  /** A picture of the lesson, when it has one (the course page's thumbnails). */
  posterUrl?: string;
};

export type Ref = { slug: string; title: string };

export type SubjectDetail = {
  slug: string;
  title: string;
  description: string;
  course: Ref;
  owned: boolean;
  lessons: LessonSummary[];
};

export type Lesson = LessonSummary & {
  description: string;
  videoUrl?: string;
  posterUrl?: string;
  contentRef?: string;
  /** Interactive lesson from a content release: an ES module (see src/content/host.ts). */
  moduleUrl?: string;
  /** Article lesson: pre-rendered HTML. */
  htmlUrl?: string;
  cssUrls?: string[];
  /** Its Red Pen game (JSON: { format, title, rounds }); only when the viewer may open the lesson. */
  gameUrl?: string;
  locked: boolean;
  course: Ref;
  subject: Ref;
  prevId: number | null;
  nextId: number | null;
  /** Timestamped key points (seconds or "m:ss"). Not sent by the API yet; the
   *  player keeps the Key Points panel's place until it is. */
  keyPoints?: { at: number | string; text: string }[];
};

export type NextLesson = {
  lessonId: number;
  title: string;
  kind: LessonKind;
  durationSeconds: number;
  started: boolean;
  course: Ref;
  subject: Ref;
  subjectDone: number;
  subjectTotal: number;
};

export type Home = {
  courses: (CourseCard & { done: number })[];
  streak: number;
  completedToday: number;
  completedTotal: number;
  next: NextLesson[];
  continue: {
    lessonId: number;
    title: string;
    kind: LessonKind;
    positionSeconds: number;
    durationSeconds: number;
    course: Ref;
    subject: Ref;
  } | null;
};

export type Checkout = {
  provider: 'esewa' | 'khalti';
  method: 'POST' | 'GET';
  url: string;
  fields?: Record<string, string>;
  orderId: string;
};

// ---- teachers (nano-syllabus-server internal/store/teach.go) ----

export type Role = 'student' | 'teacher' | 'admin';

export type Problem = { file: string; level: 'error' | 'warning'; message: string };

export type SubmissionStatus = 'building' | 'failed' | 'review' | 'approved' | 'rejected' | 'superseded';

export type Submission = {
  id: number;
  teacher: Ref; // slug = email, title = name
  courseSlug: string;
  courseTitle: string;
  status: SubmissionStatus;
  via: 'cli' | 'mcp' | 'rebuild';
  note: string;
  bytes: number;
  lessons: number;
  report: { ok?: boolean; errors?: Problem[]; warnings?: Problem[]; lessons?: { id: string; title: string; kind: LessonKind }[] } | null;
  reviewNote: string;
  reviewedBy: string;
  reviewedAt: string | null;
  builtAt: string | null;
  createdAt: string;
  previewUrl?: string;
  liveUrl?: string;
};

export type CourseVersion = {
  version: number;
  submissionId: number;
  live: boolean;
  lessons: number;
  note: string;
  via: string;
  toolkit: string;
  publishedBy: string;
  publishedAt: string;
};

export type VersionedCourse = { slug: string; title: string; liveVersion: number; waiting: number; versions: CourseVersion[] };

export type ApiToken = { id: number; name: string; hint: string; createdAt: string; lastUsedAt: string | null };

export type TeacherCourse = { slug: string; title: string; published: boolean; lessons: number; updatedAt: string };

export type TeachMe = { user: User; courses: TeacherCourse[]; submissions: Submission[]; site: string };

export type StaffMember = User & { courses: number; submissions: number; lastPush: string | null };

/** A built course as the server previews it (seed.Course). */
export type PreviewCourse = {
  slug: string;
  title: string;
  tagline: string;
  description: string;
  level: string;
  subjects: {
    slug: string;
    title: string;
    description: string;
    lessons: {
      slug: string;
      title: string;
      description: string;
      kind: LessonKind;
      videoUrl: string;
      posterUrl: string;
      moduleUrl: string;
      htmlUrl: string;
      cssUrls: string[] | null;
      durationSeconds: number;
    }[];
  }[];
};
