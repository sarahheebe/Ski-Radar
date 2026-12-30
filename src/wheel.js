// What a hand is doing when a wheel event arrives. Browsers send the same event for a mouse wheel, two fingers sliding over a trackpad, and a pinch.
//  - a pinch on a trackpad arrives with the control key set
//  - a wheel with notches: whole lines in Firefox, steps of 120 in Chrome and on Windows, multiples of 4.000244 on a Mac
//  - anything finer is fingers on a trackpad, or on the back of a Magic Mouse
const NOTCH = 4.000244140625, whole = (v, n) => v !== 0 && Math.abs(v / n - Math.round(v / n)) < 1e-4;
export function hand() {
  let was = null, at = -1e9;
  /** 'pinch', 'fingers' or 'wheel'. A stream of events keeps its kind until the hand rests. */
  return (e, now = performance.now()) => {
    const lines = e.deltaMode !== 0, dx = e.deltaX, dy = e.deltaY;   /* read in this order, Firefox tells the truth about lines */ if (e.ctrlKey) return 'pinch'; const fresh = now - at > 260; at = now;
    if (lines) return (was = 'wheel'); if (!fresh && was === 'fingers') return was; const w = e.wheelDeltaY ?? 0, notched = dx === 0 && (whole(w, 120) || (!Number.isInteger(dy) && whole(dy, NOTCH))); if (!fresh && was === 'wheel' && (notched || dx === 0)) return was; return (was = notched ? 'wheel' : 'fingers');
  };
}
