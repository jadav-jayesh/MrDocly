import { Suspense, lazy, useEffect, useRef } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import PatientLanding from "@/pages/PatientLanding.jsx";

/**
 * Routes.
 *
 * Two pages, both statically rendered marketing: "/" is the patient landing
 * page, "/doctor" the doctor acquisition page. Trailing slashes need no
 * special handling — React Router normalises "/doctor/" onto the "/doctor"
 * route — and the Express server already falls back to index.html for every
 * non-/api path, so a hard refresh or a direct link to /doctor is served the
 * SPA rather than a 404.
 *
 * The doctor page is code-split. It is a second full page of markup, its own
 * stylesheet scope and its own icon set; loading it eagerly would grow the
 * bundle every visitor to "/" downloads in exchange for a page most of them
 * will never open.
 */
const DoctorLanding = lazy(() => import("@/pages/DoctorLanding.jsx"));
// Lazy for the same reason as the doctor page: most visitors book straight
// from the homepage and never open the full directory.
const DoctorsDirectory = lazy(() => import("@/pages/DoctorsDirectory.jsx"));
// Same reasoning again: a single doctor's profile is only reached by clicking
// a card, so it should not weigh down the first load.
const DoctorProfile = lazy(() => import("@/pages/DoctorProfile.jsx"));
// Reached from footer and menu links rather than the main flow, so it should
// not sit in the bundle every visitor downloads to book an appointment.
const ContactPage = lazy(() => import("@/pages/ContactPage.jsx"));
// Legal pages: rarely opened, so they should not sit in the bundle every
// visitor downloads to book an appointment.
const PrivacyPolicy = lazy(() => import("@/pages/PrivacyPolicy.jsx"));
const TermsOfService = lazy(() => import("@/pages/TermsOfService.jsx"));

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<PatientLanding />} />
        <Route
          path="/privacy"
          element={
            <Suspense fallback={<RouteFallback />}>
              <PrivacyPolicy />
            </Suspense>
          }
        />
        <Route
          path="/terms"
          element={
            <Suspense fallback={<RouteFallback />}>
              <TermsOfService />
            </Suspense>
          }
        />
        <Route
          path="/doctors"
          element={
            <Suspense fallback={<RouteFallback />}>
              <DoctorsDirectory />
            </Suspense>
          }
        />
        <Route
          path="/doctors/:id"
          element={
            <Suspense fallback={<RouteFallback />}>
              <DoctorProfile />
            </Suspense>
          }
        />
        <Route
          path="/contact"
          element={
            <Suspense fallback={<RouteFallback />}>
              <ContactPage />
            </Suspense>
          }
        />
        <Route
          path="/doctor"
          element={
            <Suspense fallback={<RouteFallback />}>
              <DoctorLanding />
            </Suspense>
          }
        />
        {/* Anything else is a mistyped marketing link, not a real 404 target —
            the patient page is the right place to land. */}
        <Route path="*" element={<PatientLanding />} />
      </Routes>
    </>
  );
}

/**
 * Scroll position across route changes.
 *
 * Three cases, and they want three different answers:
 *
 * 1. A plain route change ("For Doctors" → /doctor). A client-side navigation
 *    does not reset scroll the way a real one does, so following the link
 *    from halfway down the patient page would open /doctor halfway down.
 *    Reset to the top.
 * 2. A hash change on the page already open (`#for-patients` clicked on "/").
 *    The browser's own anchor handling covers this, smooth scroll and
 *    `scroll-padding-top` included. Do nothing — re-driving it from JS would
 *    only fight it.
 * 3. A hash arriving *with* a route change ("/#for-patients" from the shared
 *    header on /doctor). No browser anchor scroll happens for a pushState,
 *    and the target does not exist until the destination page has mounted.
 *    So: wait for it across a few frames, land on it instantly — a visitor
 *    following a cross-page link expects to arrive, not to watch two
 *    thousand pixels of scroll animation — then hold the alignment for a
 *    beat, because sections above the target (TopDoctors, which renders live
 *    data) change height as they resolve and would otherwise leave the
 *    landing spot drifted down the viewport.
 */
function ScrollToTop() {
  const { pathname, hash } = useLocation();
  const previousPathname = useRef(null);

  useEffect(() => {
    const changedRoute = previousPathname.current !== pathname;
    previousPathname.current = pathname;

    if (!hash) {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      return;
    }

    if (!changedRoute) return;

    let frame;
    let elapsed = 0;
    const align = () => {
      const target = document.querySelector(hash);
      if (target) {
        const offset = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
        const drift = target.getBoundingClientRect().top - offset;
        if (Math.abs(drift) > 1) window.scrollBy({ top: drift, behavior: "instant" });
      }
      // ~1.5s at 60fps: past the point where a fetch-backed section above the
      // target has resolved, and long before a visitor has begun to scroll.
      if (elapsed++ < 90) frame = requestAnimationFrame(align);
    };
    frame = requestAnimationFrame(align);

    return () => cancelAnimationFrame(frame);
  }, [pathname, hash]);

  return null;
}

/** Holds the viewport height while the split chunk arrives, so the header
 *  does not flash against a collapsed page. */
function RouteFallback() {
  return <div className="min-h-screen bg-white" aria-busy="true" />;
}
