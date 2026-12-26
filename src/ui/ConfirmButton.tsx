// A button that asks once more in its own place (2026-12-25), instead of a browser box on top of the page or of a
// dialog: the first press turns it into the question, the second does it. It turns back by itself.
import { useEffect, useState, type ReactNode } from 'react';

export function ConfirmButton({ ask, onConfirm, className, disabled, children }: { ask: string; onConfirm: () => void; className: string; disabled?: boolean; children: ReactNode }) {
  const [asked, setAsked] = useState(0);
  useEffect(() => {
    if (!asked) return;
    const t = setTimeout(() => setAsked(0), 6000);
    return () => clearTimeout(t);
  }, [asked]);
  return (
    <button
      type="button"
      className={className}
      disabled={disabled}
      aria-live="polite"
      onClick={() => {
        if (!asked) return setAsked(Date.now());
        if (Date.now() - asked < 500) return; // a double click is not an answer
        setAsked(0);
        onConfirm();
      }}
    >
      {asked ? ask : children}
    </button>
  );
}
