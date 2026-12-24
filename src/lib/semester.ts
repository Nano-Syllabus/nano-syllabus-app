// The learner's programme, its courses and "current semester", shared by the
// You page and Account → Study details so both always show the same semester.
import { useMemo, useState } from 'react';
import { useQueries, useQuery } from './api';
import { useAuth } from './auth';
import type { CourseCard, CourseDetail, Home } from './types';
import { subjectCourse, usePrograms, type Semester } from '../data/curriculum';

const SEM_KEY = 'ns-you-semester';
/** Another course: the semester picked in the last one says nothing about it. */
export const forgetSemester = () => { try { localStorage.removeItem(SEM_KEY); } catch { /* private mode */ } };

export const semName = (s: Semester) => (s.part === 'Subjects' ? 'Subjects' : `Semester ${s.no}`);

export function useStudy() {
  const { user } = useAuth();
  const PROGRAMS = usePrograms();
  const program = PROGRAMS.find((p) => p.slug === user?.program && !p.soon) ?? PROGRAMS.find((p) => !p.soon);
  const { data: home } = useQuery<Home>('home', '/api/me/home');
  const { data: list } = useQuery<{ courses: CourseCard[] }>('courses', '/api/courses');
  const slugs = (list?.courses ?? []).map((c) => c.slug);
  const details = useQueries<CourseDetail>(slugs.map((s) => [`course:${s}`, `/api/courses/${encodeURIComponent(s)}`]));
  const courses = useMemo(() => new Map(details.filter((d): d is CourseDetail => Boolean(d)).map((d) => [d.slug, d])), [details]);
  const loading = !list || details.some((d) => !d);
  const semesters = program?.semesters ?? [];

  const [picked, setPicked] = useState<number | null>(() => {
    const v = Number(localStorage.getItem(SEM_KEY));
    return Number.isFinite(v) && v > 0 ? v : null;
  });
  const choose = (no: number) => {
    setPicked(no);
    try { localStorage.setItem(SEM_KEY, String(no)); } catch { /* private mode */ }
  };
  // Default: the semester of the lesson they are on, else the first one.
  const currentCourse = home?.continue?.course.slug ?? home?.next?.[0]?.course.slug;
  const auto = semesters.find((s) => s.subjects.some((x) => currentCourse && subjectCourse(x, courses)?.slug === currentCourse)) ?? semesters[0];
  const semester = semesters.find((s) => s.no === picked) ?? auto;
  return { user, program, semesters, semester, choose, courses, loading, home, currentCourse };
}

/** Figma's line icons for the subject rows (537:741…537:803), picked by title. */
const SUBJECT_ICONS: [RegExp, string][] = [
  [/program|code|software|web|java|python|computer|object|data|algorithm|network/i, 'code'],
  [/chem/i, 'flask'],
  [/physic|mechanic|wave|magnet|optic/i, 'atom'],
  [/electr|circuit|machine|power|digital|logic|instrument|control|communication/i, 'bolt'],
  [/math|calculus|algebra|statistic|probab|numeric|discrete/i, 'sigma'],
];
const ROTATE = ['code', 'sigma', 'atom', 'bolt', 'flask'];
export const subjectIcon = (title: string, i: number) => SUBJECT_ICONS.find(([re]) => re.test(title))?.[1] ?? ROTATE[i % ROTATE.length];
