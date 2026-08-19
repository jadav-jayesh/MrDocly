import { useEffect, useState } from "react";
import { platformStats } from "@/lib/api.js";

/**
 * How doctors rate MrDocly, how many of them there are, and the ones who
 * agreed to be quoted.
 *
 * Served on the doctor listing response rather than from an endpoint of its
 * own — see the `platform` block in the product's /api/public/doctors route
 * for why. `limit=1` because only the `platform` field is wanted here and the
 * aggregate is computed across every verified doctor regardless of the page
 * size, so asking for one row costs the smallest possible payload.
 *
 * A field arrives null when there is not yet enough data to state it
 * publicly; the threshold lives in the product, not here, so the marketing
 * page cannot accidentally out-claim it. Callers render nothing for a null —
 * never a zero, never a placeholder.
 *
 * Returns null while loading and on failure alike: the difference matters to
 * nobody reading a marketing page, and a stat that flickers in late is worse
 * than one that never appears.
 */
export function usePlatformStats() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    platformStats({ signal: controller.signal })
      .then((result) => {
        if (cancelled) return;
        if (!result.ok || !result.data) return;
        setStats({
          ...result.data.platform,
          // Real doctors who ticked the consent box; empty until someone has.
          testimonials: Array.isArray(result.data.testimonials) ? result.data.testimonials : [],
        });
      })
      .catch((error) => {
        // AbortError is this effect cleaning up after itself, not a failure.
        if (error.name !== "AbortError") console.error("Platform stats unavailable:", error);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  return stats;
}
