import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePopperPosition } from '../Popper';

/**
 * The floating panel under a toolbar control — filter menus, pickers, anything richer than a Dropdown's option list.
 *
 * Why it exists: a panel drawn with `position: absolute` inside the page lives inside every ancestor that clips
 * (the page card, the table's scroll area), so it gets cut off at the card's edge. This one is portalled to <body>
 * and positioned with `fixed` viewport coordinates, so nothing on the page can clip it, and:
 *   - it opens on the side of the trigger that has room, and its height is capped to that room — the body scrolls
 *     inside the panel, the panel itself never runs off-screen or over its own trigger;
 *   - it slides sideways to stay inside the viewport, and never grows wider than the viewport;
 *   - it closes on a click outside (trigger and panel both count as inside), on Escape, and hands focus back to the
 *     trigger when Escape closes it, so keyboard users land where they started.
 *
 *   open / onClose   controlled by the caller, which also draws the trigger and passes its ref as `anchorRef`
 *   placement        'bottom-start' | 'bottom-end' | 'bottom' (centred) … — the side to try first
 *   width            any CSS width; it is always capped at the viewport minus a margin
 *   maxHeight        upper bound on the height, in px, on top of the room-on-screen cap
 *   initialFocusRef  focused when the panel opens (a search box, the first field)
 *
 * Popovers nest: a suggestion list opened from a field inside a filter panel is its own Popover. Clicks in the child
 * count as inside the parent, and Escape closes only the innermost open one.
 *
 *   matchAnchorWidth  the panel takes the trigger's width (a combobox's list under its input)
 *   returnFocus       hand focus back to the trigger on Escape (default true; off for a list under an input)
 *   boundary          CSS selector of an ancestor of the trigger (e.g. 'main') the panel must stay inside, left to right:
 *                     its width is capped to that element and it slides to stay between its edges, so a wide panel
 *                     never runs over the app sidebar
 */
const ParentContext = createContext(null);

/** Is `node` inside the popover `id`, or inside any popover opened from it (however deep)? */
function insideTree(node, id) {
  let el = node?.closest?.('[data-popover-id]');
  while (el) {
    if (el.getAttribute('data-popover-id') === id) return true;
    const parent = el.getAttribute('data-popover-parent');
    el = parent ? document.querySelector(`[data-popover-id="${CSS.escape(parent)}"]`) : null;
  }
  return false;
}

export function Popover({
  open,
  onClose,
  anchorRef,
  placement = 'bottom-start',
  offset = 6,
  width,
  minWidth,
  maxHeight = 560,
  initialFocusRef,
  role = 'dialog',
  ariaLabel,
  className = '',
  matchAnchorWidth = false,
  returnFocus = true,
  boundary = null,
  children,
}) {
  const id = useId();
  const parentId = useContext(ParentContext);
  const floatingRef = useRef(null);
  const boundaryRef = useRef(null);
  const [anchorW, setAnchorW] = useState(null);
  const [boundW, setBoundW] = useState(null);
  useLayoutEffect(() => {
    if (!open || !boundary || !anchorRef?.current) return undefined;
    const el = anchorRef.current.closest(boundary);
    boundaryRef.current = el;
    if (!el) return undefined;
    const measure = () => setBoundW(el.getBoundingClientRect().width);
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [open, boundary, anchorRef]);
  useLayoutEffect(() => {
    if (!open || !matchAnchorWidth || !anchorRef?.current) return undefined;
    const el = anchorRef.current;
    const measure = () => setAnchorW(el.offsetWidth);
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [open, matchAnchorWidth, anchorRef]);
  const position = usePopperPosition({ anchorRef, floatingRef, placement, offset, padding: 12, open, fitHeight: true, boundaryRef });

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (anchorRef?.current?.contains(e.target) || insideTree(e.target, id)) return;
      onClose?.();
    };
    const onKey = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      // A popover opened from this one is still up: Escape is its to handle, not ours.
      if (document.querySelector(`[data-popover-parent="${CSS.escape(id)}"]`)) return;
      e.preventDefault();
      onClose?.();
      if (!returnFocus) return;
      // Escape is a keyboard path: put focus back on the control that opened the panel.
      const trigger = anchorRef?.current?.querySelector?.('button, [tabindex]') ?? anchorRef?.current;
      trigger?.focus?.();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    const focus = initialFocusRef ? setTimeout(() => initialFocusRef.current?.focus({ preventScroll: true }), 0) : null;
    return () => {
      clearTimeout(focus);
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null;

  const cap = position.maxHeight == null ? maxHeight : Math.min(maxHeight, position.maxHeight);

  return createPortal(
    <div
      ref={floatingRef}
      role={role}
      aria-label={ariaLabel}
      data-placement={position.placement}
      data-popover-id={id}
      data-popover-parent={parentId ?? undefined}
      style={{
        zIndex: 'var(--ui-z-popover)',
        left: position.x,
        top: position.y,
        width: matchAnchorWidth ? (anchorW ?? undefined) : width,
        minWidth,
        maxWidth: boundW ? Math.min(boundW, window.innerWidth - 24) : 'calc(100vw - 24px)',
        maxHeight: cap,
        visibility: position.ready ? 'visible' : 'hidden',
      }}
      className={[
        'fixed flex flex-col overflow-hidden rounded-[var(--ui-radius-md)] border border-[var(--ui-border)] bg-[var(--ui-surface-card)] shadow-[var(--ui-shadow-popover)] sp-pop',
        className,
      ].join(' ')}
    >
      <ParentContext.Provider value={id}>{children}</ParentContext.Provider>
    </div>,
    document.body,
  );
}
