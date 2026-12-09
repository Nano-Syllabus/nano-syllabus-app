// /demo (2026-12-07): the site's "Demo lesson" buttons land here and are sent
// to a demo lesson that is live right now (a topic the studio marked as a
// preview), so no button can point at a course that no longer exists.
// Courses in the order given by DEMO_ORDER come first, then the rest of the catalogue.
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { CourseCard, CourseDetail } from '../lib/types';

// The site-wide 3-minute demo (2026-12-07): Energy stored in a capacitor, from the studio's NanoSyllabus Demo course.
const DEMO_ORDER: string[] = ['nanosyllabus-demo'];

export default function Demo() {
  const navigate = useNavigate();
  const { user } = useAuth();
  useEffect(() => {
    let off = false;
    void (async () => {
      try {
        const { courses } = await api<{ courses: CourseCard[] }>('/api/courses');
        const rank = (s: string) => (DEMO_ORDER.includes(s) ? DEMO_ORDER.indexOf(s) : DEMO_ORDER.length);
        for (const c of [...courses].sort((a, b) => rank(a.slug) - rank(b.slug))) {
          const d = await api<CourseDetail>(`/api/courses/${encodeURIComponent(c.slug)}`);
          const t = (d.subjects ?? []).flatMap((u) => u.topics ?? []).find((x) => x.preview && x.lesson);
          if (t?.lesson) {
            if (!off) navigate(user ? `/app/watch/${t.lesson}` : `/preview/${t.lesson}`, { replace: true });
            return;
          }
        }
      } catch {
        /* fall through */
      }
      if (!off) navigate('/courses', { replace: true });
    })();
    return () => {
      off = true;
    };
  }, [navigate, user]);
  return <div className="min-h-[calc(100dvh/var(--z,1))]" />;
}
