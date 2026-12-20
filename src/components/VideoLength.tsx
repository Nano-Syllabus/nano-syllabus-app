// A video's length on its picture, as on a video site (2026-12-20, user: "show video-length in thumbnail in all pages").
// Nothing when it isn't known. Inside a `relative` (or absolute) picture box.
import { duration } from '../lib/format';

export function VideoLength({ seconds, small }: { seconds: number; small?: boolean }) {
  if (!seconds) return null;
  return <span className={'absolute rounded-[5px] bg-black/80 px-[6px] font-semibold tabular-nums text-white ' + (small ? 'bottom-1 right-1 text-[11px] leading-[17px]' : 'bottom-[6px] right-[6px] text-[12px] leading-[20px]')}>{duration(seconds)}</span>;
}
