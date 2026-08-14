import { useCallback, useEffect, useRef, useState } from "react";

function prefersReducedMotion() {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// A click is a pointerdown immediately followed by a pointerup — below this
// threshold it never counts as a hold, so picking a step never so much as
// flickers the demo. Only a press that outlasts a real click pauses it.
const HOLD_DELAY_MS = 180;

/**
 * Drives a self-advancing sequence (the WhatsApp demo).
 *
 * Rules, all of them about not fighting the visitor:
 *  - it only runs while on screen, so a demo doesn't silently finish in a
 *    section nobody scrolled to;
 *  - pressing and holding (mouse/touch) or focusing a step pauses it —
 *    someone reading step 3 should not be yanked to step 4 mid-sentence.
 *    Both are temporary: release, or move focus away, and it resumes. A bare
 *    hover does NOT pause — on a wide layout the pointer sits over the demo
 *    just passing through.
 *  - picking a step (click, or arrow/Home/End while focused) jumps straight
 *    there and keeps playing from it — it is navigation, not a stop. The
 *    advance timer restarts on every index change, manual or automatic, so
 *    the step you just landed on always gets a full, un-truncated dwell
 *    before it moves on.
 *  - `prefers-reduced-motion` disables auto-advance entirely and parks it on
 *    the final step, which is the complete story rather than an arbitrary one.
 */
export function useAutoStep(count, intervalMs = 3600) {
  const reduced = typeof window !== "undefined" && prefersReducedMotion();

  const ref = useRef(null);
  const [index, setIndex] = useState(reduced ? count - 1 : 0);
  const [paused, setPaused] = useState(reduced);
  const [onScreen, setOnScreen] = useState(false);
  // Two independent, temporary reasons to be paused — a pointer hold and
  // keyboard focus can overlap, so `paused` only clears once both are gone.
  const holdingRef = useRef(false);
  const focusedRef = useRef(false);
  const holdTimerRef = useRef(null);

  useEffect(() => () => clearTimeout(holdTimerRef.current), []);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setOnScreen(true);
      return;
    }
    // 0.15, not the more typical 0.3 — the hero's phone mock is taller than
    // most viewports at its current size (by design: it's meant to feel
    // like a real device, not a thumbnail), so requiring 30% visible meant
    // the demo sat frozen on first load for anyone without an unusually
    // tall screen. 15% is still enough to mean "the visitor is actually
    // looking at this," not "it's technically in the DOM."
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), {
      threshold: 0.15,
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (paused || !onScreen || reduced) return;
    const timer = setInterval(() => setIndex((current) => (current + 1) % count), intervalMs);
    return () => clearInterval(timer);
    // `index` is a dependency on purpose: a manual jump restarts this timer
    // just like a natural advance does, so the newly-selected step always
    // gets the full interval rather than whatever time happened to be left
    // on the clock it interrupted.
  }, [paused, onScreen, reduced, count, intervalMs, index]);

  const goTo = useCallback((next) => setIndex(next), []);

  const release = useCallback(() => {
    if (!holdingRef.current && !focusedRef.current) setPaused(false);
  }, []);

  const startHold = useCallback(() => {
    // Deliberately no `setPointerCapture` here: capturing on this container
    // retargets the matching pointerup (and the mouseup/click derived from
    // it) to the container itself instead of whatever was actually pressed —
    // which silently ate every click on a step tab. A synthetic
    // `element.click()` skips the pointer pipeline entirely, so that bug was
    // invisible to a scripted click and only showed up on a real one.
    //
    // Pausing is deferred behind `HOLD_DELAY_MS` rather than firing on
    // pointerdown itself — a click is a pointerdown immediately followed by
    // a pointerup, so pausing immediately meant every click paused and
    // instantly un-paused the demo, a visible flicker for something that is
    // navigation, not a hold.
    clearTimeout(holdTimerRef.current);
    holdTimerRef.current = setTimeout(() => {
      holdingRef.current = true;
      setPaused(true);
    }, HOLD_DELAY_MS);
  }, []);

  const endHold = useCallback(() => {
    clearTimeout(holdTimerRef.current); // released before the delay elapsed: it was a click, never a hold
    if (holdingRef.current) {
      holdingRef.current = false;
      release();
    }
  }, [release]);

  const onFocus = useCallback((event) => {
    // `:focus-visible` is false for a focus a click/tap left behind (Chromium
    // focuses a <button> on click) and true for a real keyboard Tab. Without
    // this check every click pauses the demo via focus right after `endHold`
    // had already correctly decided not to — and unlike a hold, nothing ever
    // blurs a clicked-and-left-alone tab, so it stayed paused forever.
    if (!event.target.matches?.(":focus-visible")) return;
    focusedRef.current = true;
    setPaused(true);
  }, []);

  const onBlur = useCallback(() => {
    focusedRef.current = false;
    release();
  }, [release]);

  const handlers = {
    onPointerDown: startHold,
    onPointerUp: endHold,
    onPointerLeave: endHold,
    onPointerCancel: endHold,
    onFocusCapture: onFocus,
    onBlurCapture: onBlur,
  };

  // `onScreen` is exported so a caller can render a progress indicator that
  // tracks the same clock this hook runs on. The interval is suspended while
  // the demo is scrolled out of view, so an indicator that kept animating
  // would report time the sequence never actually spent.
  return { ref, index, goTo, paused, reduced, onScreen, handlers };
}
