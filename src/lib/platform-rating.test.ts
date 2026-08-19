import { describe, expect, it } from "vitest";
import {
  MIN_DOCTORS_TO_PUBLISH,
  MIN_RATINGS_TO_PUBLISH,
  publishablePlatformStats,
} from "./platform-rating";

const base = { averageRating: 4.8, ratingCount: 50, doctorCount: 60 };

describe("publishablePlatformStats", () => {
  it("publishes both stats once each is backed by enough data", () => {
    const stats = publishablePlatformStats(base);
    expect(stats.averageRating).toBe(4.8);
    expect(stats.doctorCount).toBe(60);
  });

  it("withholds the average below the threshold rather than shrinking it", () => {
    // The failure mode that matters: a perfect score over three responses is
    // not a better number than no number, it is a less trustworthy one.
    const stats = publishablePlatformStats({ averageRating: 5, ratingCount: 3, doctorCount: 60 });
    expect(stats.averageRating).toBeNull();
    // The count still goes out — it is the sample size for a stat that is
    // now hidden, and the consumer decides what to do with it.
    expect(stats.ratingCount).toBe(3);
  });

  it("publishes at exactly the threshold, not one past it", () => {
    expect(
      publishablePlatformStats({ ...base, ratingCount: MIN_RATINGS_TO_PUBLISH }).averageRating,
    ).toBe(4.8);
    expect(
      publishablePlatformStats({ ...base, ratingCount: MIN_RATINGS_TO_PUBLISH - 1 }).averageRating,
    ).toBeNull();
    expect(
      publishablePlatformStats({ ...base, doctorCount: MIN_DOCTORS_TO_PUBLISH }).doctorCount,
    ).toBe(MIN_DOCTORS_TO_PUBLISH);
    expect(
      publishablePlatformStats({ ...base, doctorCount: MIN_DOCTORS_TO_PUBLISH - 1 }).doctorCount,
    ).toBeNull();
  });

  it("withholds the doctor count while the roster is a pilot", () => {
    // The exact case this ships into: six seeded doctors must not become a
    // public "6 doctors trust MrDocly".
    expect(publishablePlatformStats({ ...base, doctorCount: 6 }).doctorCount).toBeNull();
  });

  it("never invents an average out of no ratings at all", () => {
    const stats = publishablePlatformStats({ averageRating: null, ratingCount: 0, doctorCount: 60 });
    expect(stats.averageRating).toBeNull();
    expect(stats.ratingCount).toBe(0);
  });

  it("rounds to one decimal, and only at the edge", () => {
    expect(publishablePlatformStats({ ...base, averageRating: 4.8333333 }).averageRating).toBe(4.8);
    expect(publishablePlatformStats({ ...base, averageRating: 4.25 }).averageRating).toBe(4.3);
  });

  it("does not emit a fractional or negative sample size", () => {
    expect(publishablePlatformStats({ ...base, ratingCount: -5 }).ratingCount).toBe(0);
  });

  it("honours thresholds passed by the caller over the defaults", () => {
    // The defaults are unreachable on a small roster — a doctor holds at most
    // one rating, so 20 responses needs 20 verified doctors. A deployment
    // lowers these via PLATFORM_MIN_RATINGS / PLATFORM_MIN_DOCTORS.
    const small = { averageRating: 4.5, ratingCount: 3, doctorCount: 6 };
    expect(publishablePlatformStats(small).averageRating).toBeNull();

    const relaxed = publishablePlatformStats(small, { minRatings: 3, minDoctors: 5 });
    expect(relaxed.averageRating).toBe(4.5);
    expect(relaxed.doctorCount).toBe(6);
  });
});
