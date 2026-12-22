// /demo: the site's own demo lesson (2026-12-22, user: "demo lesson should be separate … the best content"). It is made
// by hand in src/demo/, not a studio lesson, and stays up whether or not any course is open.
import { Link } from 'react-router-dom';
import Player from '../demo/Player';
import { useAuth } from '../lib/auth';
import { demoSeo } from '../lib/pages';
import { useSeo } from '../lib/seo';
import '../demo/demo.css';

export default function Demo() {
  useSeo(demoSeo());
  const { user } = useAuth();
  const start = user ? { to: '/app/topics', label: 'Go to my topics' } : { to: '/login?next=%2Fapp%2Ftopics', label: 'Start learning' };
  return (
    <main className="dl-page">
      <h1 className="sr-only">Demo lesson: projectile motion</h1>
      <div className="dl-top">
        <a href="/"><img src="/nanologo-76.png" alt="" width="34" height="34" />Nano Syllabus</a>
        <Link to={start.to} className="ns-btn ns-btn-sm">{start.label}</Link>
      </div>
      <Player start={start} />
    </main>
  );
}
