// The phone's screen stays on while a lesson plays (2026-12-24, user: "video play bhairakhda, screen off hunna khojxa").
// A lesson's sound is <audio>, so the phone does not see a video and dims as if nobody were there. The page asks, not
// the lesson frame: the sandbox may not. Phones without the call (iPhone before iOS 16.4) keep their own timer.
const REST = 60_000; // a pause or a question may take this long before the phone's own timer counts again

export function keepAwake() {
  let lock: WakeLockSentinel | null = null;
  let asking = false;
  let over = false;
  let rest = 0;
  const letGo = () => { clearTimeout(rest); void lock?.release().catch(() => {}); lock = null; };
  return {
    /** Called about once a second while the video plays. */
    playing() {
      clearTimeout(rest);
      rest = window.setTimeout(letGo, REST);
      // the browser takes the lock back whenever the page is hidden; it is asked for again at the next second played
      if (asking || (lock && !lock.released) || document.visibilityState !== 'visible' || !navigator.wakeLock) return;
      asking = true;
      navigator.wakeLock.request('screen')
        .then((l) => { lock = l; if (over) letGo(); }, () => { /* battery saver: the phone decides */ })
        .finally(() => { asking = false; });
    },
    stop() { over = true; letGo(); },
  };
}
