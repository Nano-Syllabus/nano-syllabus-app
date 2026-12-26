// The one placeholder of the app (2026-12-25): a soft block with a slow pulse (`.skeleton`, styles.css; still when
// motion is reduced). Give it the size of what it stands for, so nothing moves when the real thing arrives.
export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden className={'skeleton ' + className} />;
}

/** The same block a few times, for a list whose length isn't known yet. */
export function SkeletonRows({ n, className }: { n: number; className: string }) {
  return <>{Array.from({ length: n }, (_, i) => <Skeleton key={i} className={className} />)}</>;
}
