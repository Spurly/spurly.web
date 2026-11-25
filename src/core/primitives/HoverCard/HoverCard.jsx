import { useCallback, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePopperPosition } from '../Popper';

/**
 * A rich popover that opens from a trigger on hover, focus or click — the "tooltip with a body".
 *
 * Tooltip is for one short line. This is for a titled panel: a list, an explanation. The caller draws the trigger
 * (`renderTrigger` receives the props to spread on it and whether the card is open), so a "+3" pill and an info chip
 * can both use it. The panel is portalled with fixed positioning to escape the table's scroll container, stays open
 * while the pointer is on it, and fades and rises in.
 *
 *   title    heading in the tinted header strip
 *   badge    optional small pill beside the title (a count)
 *   tone     'accent' (default) | 'warning' — the strip and edge colour
 */
const OPEN_DELAY = 120;
const CLOSE_DELAY = 140;
const EXIT_MS = 160;

const TONES = {
  accent: {
    border: 'var(--ui-accent-border)',
    edge: 'linear-gradient(90deg, var(--ui-accent) 0%, var(--ui-accent-glow) 100%)',
    header: 'linear-gradient(135deg, var(--ui-accent-tint) 0%, var(--ui-accent-wash) 100%)',
    title: 'var(--ui-accent-fg)',
    badgeBg: 'var(--ui-accent)',
    badgeFg: 'var(--ui-accent-on)',
    shadow: '0 20px 48px -12px rgba(59,91,219,0.32), 0 2px 8px rgba(25,35,95,0.08)',
  },
  warning: {
    border: 'var(--ui-warning-border)',
    edge: 'linear-gradient(90deg, var(--ui-warning) 0%, var(--ui-warning-dot) 100%)',
    header: 'linear-gradient(135deg, var(--ui-warning-tint) 0%, var(--ui-surface-raised) 100%)',
    title: 'var(--ui-warning-fg)',
    badgeBg: 'var(--ui-warning)',
    badgeFg: '#fff',
    shadow: '0 20px 48px -12px rgba(217,130,43,0.30), 0 2px 8px rgba(25,35,95,0.08)',
  },
};

export function HoverCard({ renderTrigger, title = '', badge = null, tone = 'accent', width = 360, label, children }) {
  const [mounted, setMounted] = useState(false); // in the DOM (stays true during the fade-out)
  const [shown, setShown] = useState(false); // logically open
  const anchorRef = useRef(null);
  const floatingRef = useRef(null);
  const timer = useRef(null);
  const exitTimer = useRef(null);
  const id = useId();
  const t = TONES[tone] || TONES.accent;

  const position = usePopperPosition({ anchorRef, floatingRef, placement: 'bottom', offset: 8, open: mounted });

  const cancel = () => {
    clearTimeout(timer.current);
    clearTimeout(exitTimer.current);
  };

  const openSoon = useCallback((delay = OPEN_DELAY) => {
    cancel();
    timer.current = setTimeout(() => {
      setMounted(true);
      setShown(true);
    }, delay);
  }, []);

  const closeSoon = useCallback((delay = CLOSE_DELAY) => {
    cancel();
    timer.current = setTimeout(() => {
      setShown(false);
      exitTimer.current = setTimeout(() => setMounted(false), EXIT_MS);
    }, delay);
  }, []);

  const triggerProps = {
    ref: anchorRef,
    'aria-haspopup': 'dialog',
    'aria-expanded': shown,
    'aria-controls': mounted ? id : undefined,
    onMouseEnter: () => openSoon(),
    onMouseLeave: () => closeSoon(),
    onFocus: () => openSoon(0),
    onBlur: () => closeSoon(0),
    // A row click opens the lead drawer; the trigger must not.
    onClick: (e) => {
      e.stopPropagation();
      if (shown) closeSoon(0);
      else openSoon(0);
    },
  };

  const visible = shown && position.ready;

  return (
    <>
      {renderTrigger({ triggerProps, shown })}
      {mounted &&
        createPortal(
          <div
            ref={floatingRef}
            id={id}
            role="dialog"
            aria-label={label || title || undefined}
            onMouseEnter={() => cancel()}
            onMouseLeave={() => closeSoon()}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              left: position.x,
              top: position.y,
              zIndex: 'var(--ui-z-popover)',
              width,
              maxWidth: 'calc(100vw - 16px)',
              opacity: visible ? 1 : 0,
              transform: visible ? 'translateY(0) scale(1)' : 'translateY(-6px) scale(0.98)',
              transformOrigin: 'top center',
              transition: `opacity ${EXIT_MS}ms var(--ui-ease), transform ${EXIT_MS}ms var(--ui-ease)`,
              pointerEvents: shown ? 'auto' : 'none',
              borderColor: t.border,
              boxShadow: t.shadow,
            }}
            className="rounded-[var(--ui-radius-md)] border bg-[var(--ui-surface-raised)] overflow-hidden"
          >
            {/* A brand-coloured edge and a tinted header, so the card reads as part of the app rather than a grey box. */}
            <div aria-hidden="true" className="h-[3px]" style={{ background: t.edge }} />
            {title && (
              <div className="flex items-center justify-between px-3.5 h-10 border-b" style={{ background: t.header, borderColor: t.border }}>
                <span className="text-[length:var(--ui-t-label)] font-semibold" style={{ color: t.title }}>{title}</span>
                {badge != null && (
                  <span
                    className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-[var(--ui-radius-pill)] text-[length:var(--ui-t-meta)] tabular-nums"
                    style={{ fontFamily: 'var(--ui-font-mono)', background: t.badgeBg, color: t.badgeFg }}
                  >
                    {badge}
                  </span>
                )}
              </div>
            )}
            <div className="max-h-[340px] overflow-y-auto">{children}</div>
          </div>,
          document.body,
        )}
    </>
  );
}
