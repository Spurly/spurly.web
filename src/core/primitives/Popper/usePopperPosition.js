import { useCallback, useLayoutEffect, useState } from 'react';

/**
 * Positioning geometry for every floating surface in the app — tooltips,
 * dropdowns, popovers, the command palette.
 *
 * Written in-house on purpose. The three things that actually matter, and that
 * naive `position: absolute` gets wrong:
 *
 *   1. FLIP — if the floating element would overflow the viewport on its
 *      preferred side, put it on the opposite side instead.
 *   2. SHIFT — slide it along the cross axis so it stays inside the viewport,
 *      without detaching from the trigger.
 *   3. SCROLL — the table has a sticky header and an internal scroll container.
 *      Anything anchored with `absolute` inside it gets clipped or drifts. We
 *      position with `fixed` against viewport coordinates and recompute on
 *      scroll, which is immune to every ancestor's overflow.
 *
 * Returns viewport coordinates for a `position: fixed` element.
 */

/** Room (px) on the preferred side that is enough to stay there, for fitHeight panels. */
const COMFORTABLE_ROOM = 240;

const OPPOSITE = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };

/** 'bottom-end' → { side: 'bottom', align: 'end' }. A bare side centres, as before. */
function parsePlacement(placement) {
  const [side, align = 'center'] = String(placement).split('-');
  return { side, align };
}

function computeCoords(anchor, floating, placement, offset, align = 'center') {
  const centreX = anchor.left + anchor.width / 2 - floating.width / 2;
  const centreY = anchor.top + anchor.height / 2 - floating.height / 2;
  // Vertical placements align along x; horizontal ones along y.
  const alignX = align === 'start' ? anchor.left : align === 'end' ? anchor.right - floating.width : centreX;
  const alignY = align === 'start' ? anchor.top : align === 'end' ? anchor.bottom - floating.height : centreY;

  switch (placement) {
    case 'top':
      return { x: alignX, y: anchor.top - floating.height - offset };
    case 'bottom':
      return { x: alignX, y: anchor.bottom + offset };
    case 'left':
      return { x: anchor.left - floating.width - offset, y: alignY };
    case 'right':
      return { x: anchor.right + offset, y: alignY };
    default:
      return { x: alignX, y: anchor.bottom + offset };
  }
}

function overflows(coords, floating, padding) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  return (
    coords.x < padding ||
    coords.y < padding ||
    coords.x + floating.width > vw - padding ||
    coords.y + floating.height > vh - padding
  );
}

function clamp(coords, floating, padding, axis) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const next = { ...coords };

  if (axis === 'x') {
    next.x = Math.min(Math.max(padding, next.x), vw - floating.width - padding);
  } else {
    next.y = Math.min(Math.max(padding, next.y), vh - floating.height - padding);
  }
  return next;
}

export function usePopperPosition({
  anchorRef,
  floatingRef,
  placement = 'top',
  offset = 6,
  padding = 8,
  open = false,
  /* Panels (filters, pickers) that can be taller than the room on either side: pick the side with
     the room, report it as `maxHeight`, and let the panel scroll inside itself. The caller applies
     maxHeight; nothing is ever pushed over its own trigger or off-screen. Vertical placements only. */
  fitHeight = false,
  /* Optional element whose left/right edges the floating element must stay between (the page's content area),
     instead of only the viewport's. Horizontal clamp only. */
  boundaryRef = null,
}) {
  const [position, setPosition] = useState({ x: 0, y: 0, placement, maxHeight: null, ready: false });

  const update = useCallback(() => {
    const anchorEl = anchorRef?.current;
    const floatingEl = floatingRef?.current;
    if (!anchorEl || !floatingEl) return;

    const anchor = anchorEl.getBoundingClientRect();
    const floating = {
      width: floatingEl.offsetWidth,
      height: floatingEl.offsetHeight,
    };

    const { side, align } = parsePlacement(placement);

    if (fitHeight && (side === 'bottom' || side === 'top')) {
      const vh = window.innerHeight;
      const below = Math.max(0, vh - anchor.bottom - offset - padding);
      const above = Math.max(0, anchor.top - offset - padding);
      const preferred = side === 'bottom' ? below : above;
      const other = side === 'bottom' ? above : below;
      /* Stay on the preferred side when it has comfortable room (or at least as much as the other side); otherwise
         flip. Judged on the room alone, not on the panel's current height: a list measured before its results load
         is a few px tall and "fits" anywhere, then gets capped to that sliver and never re-checks. */
      const active = preferred >= COMFORTABLE_ROOM || preferred >= other ? side : OPPOSITE[side];
      const room = active === 'bottom' ? below : above;
      const height = Math.min(floating.height, room);
      let coords = computeCoords(anchor, { ...floating, height }, active, offset, align);
      coords = clamp(coords, floating, padding, 'x');
      const boundaryEl = boundaryRef ? boundaryRef.current : null;
      if (boundaryEl) {
        const bound = boundaryEl.getBoundingClientRect();
        // Right edge first, then left, so a panel wider than the boundary still starts at its left edge.
        coords.x = Math.min(coords.x, bound.right - floating.width);
        coords.x = Math.max(coords.x, bound.left);
      }
      setPosition({ x: Math.round(coords.x), y: Math.round(coords.y), placement: active, maxHeight: Math.floor(room), ready: true });
      return;
    }

    let active = side;
    let coords = computeCoords(anchor, floating, active, offset, align);

    /* 1. Flip to the opposite side if the preferred one overflows, but only if
          the flipped side is actually better — otherwise we'd trade one
          overflow for another. */
    if (overflows(coords, floating, padding)) {
      const flipped = OPPOSITE[active] || active;
      const flippedCoords = computeCoords(anchor, floating, flipped, offset, align);
      if (!overflows(flippedCoords, floating, padding)) {
        active = flipped;
        coords = flippedCoords;
      }
    }

    /* 2. Shift along the cross axis. Vertical placements slide horizontally
          and vice versa, so the element never detaches from its anchor. */
    const crossAxis = active === 'top' || active === 'bottom' ? 'x' : 'y';
    coords = clamp(coords, floating, padding, crossAxis);

    /* 3. Clamp the main axis too. Flipping only helps when the OPPOSITE side
          has room; when the floating element is taller than the space
          available on both sides of a short/cramped viewport (e.g. opened
          near the bottom of a short page), step 1 leaves it at the original
          side and it renders partially off-screen. Clamping here is a no-op
          whenever it already fits, and only kicks in for that cramped case. */
    const mainAxis = crossAxis === 'x' ? 'y' : 'x';
    coords = clamp(coords, floating, padding, mainAxis);

    setPosition({ x: Math.round(coords.x), y: Math.round(coords.y), placement: active, maxHeight: null, ready: true });
  }, [anchorRef, floatingRef, placement, offset, padding, fitHeight, boundaryRef]);

  useLayoutEffect(() => {
    /* No reset on close: the floating element unmounts, so clearing `ready`
       here would only queue a render for a subtree that is going away — and it
       cascades, because the state change re-runs this effect. Callers mount the
       element fresh on the next open, and `ready` is false until the first
       measurement lands. */
    if (!open) return undefined;

    update();

    /* 3. Capture-phase scroll listening catches scroll events from every
          ancestor container, not just the window — which is what makes this
          work inside the table's own scroll area. */
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);

    let observer;
    if (typeof ResizeObserver !== 'undefined' && floatingRef?.current) {
      observer = new ResizeObserver(update);
      observer.observe(floatingRef.current);
    }

    return () => {
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
      observer?.disconnect();
    };
  }, [open, update, floatingRef]);

  return position;
}
