import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { invalidate, useQuery } from '../lib/api';
import { SITE, useSeo } from '../lib/seo';
import type { CourseDetail } from '../lib/types';

const COPY = {
  paid: { title: 'Payment successful', body: 'The course is open now.' },
  pending: { title: 'Payment is being confirmed', body: "We couldn't confirm it with the gateway yet. Refresh in a minute; you won't be charged twice." },
  cancelled: { title: 'Payment cancelled', body: 'Nothing was charged. You can try again any time.' },
  failed: { title: "Payment didn't go through", body: 'Nothing was unlocked. If money left your wallet, it will be refunded by the gateway.' },
} as const;

export default function PaymentResult() {
  const [params] = useSearchParams();
  const status = (params.get('status') ?? 'failed') as keyof typeof COPY;
  const slug = params.get('course') ?? '';
  const copy = COPY[status] ?? COPY.failed;
  useSeo({ title: `${copy.title} · ${SITE}`, noindex: true });
  const { data: course } = useQuery<CourseDetail>(slug ? `course:${slug}` : null, `/api/courses/${encodeURIComponent(slug)}`);

  // A paid course changes what the home page and course page show.
  useEffect(() => {
    if (status === 'paid' && slug) {
      invalidate('home', `course:${slug}`, `subject:${slug}/`);
    }
  }, [status, slug]);

  const first = course?.subjects.find((s) => s.lessonCount > 0);

  return (
    <main className="mx-auto flex w-[min(520px,100%-32px)] flex-col gap-3 py-16 max-sm:py-10">
      <h1 className="ns-title">{copy.title}</h1>
      <p role="status" className="m-0 text-[16px] leading-6 text-text-secondary">{copy.body}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        {status === 'paid' && course && first && (
          <Link className="ns-btn" to={`/app/courses/${course.slug}/${first.slug}`}>Start {course.title}</Link>
        )}
        {status !== 'paid' && slug && <Link className="ns-btn" to={`/app/checkout/${slug}`}>Try again</Link>}
        {status === 'pending' && <button type="button" className="ns-btn ns-btn-outline" onClick={() => location.reload()}>Refresh</button>}
        <Link className="ns-btn ns-btn-outline" to="/app/topics">My topics</Link>
      </div>
    </main>
  );
}
