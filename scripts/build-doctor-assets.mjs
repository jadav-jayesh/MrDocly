/**
 * Derives the doctor landing page's raster assets from the supplied asset pack.
 *
 * The pack ships no photography — the doctor avatars and the testimonial
 * portraits exist solely inside the flattened design reference
 * (`design-reference/doctor-landing-page.webp`, 864px wide). They are cut out
 * of it at the coordinates below.
 *
 * The hero photograph this script used to cut, and the two overlay cards it
 * masked out of it, are gone: the hero is now the product composition in
 * `HeroVisual.jsx`, built entirely from the doctor *hero* asset pack and live
 * DOM, with no photography in it at all.
 *
 * `public/images/doctor/hero/` is *not* produced here. Those five files are
 * copied verbatim from a second pack — MrDocly_Doctor_Hero_Assets, `icons/`
 * and `hero/dot-grid.svg` — and need no processing.
 *
 * Run with: node scripts/build-doctor-assets.mjs
 * It is a one-shot generator, not part of the build — the outputs are
 * committed under client/public/images/doctor.
 *
 * `images/doctor`, not `doctor`: a top-level `public/doctor` directory sits
 * at the same URL as the /doctor route, and `express.static` answers a
 * request for a directory with a 301 to its trailing-slash form. In
 * production every visit to /doctor took a redirect before the SPA shell was
 * served. Dev never showed it — Vite's static handler has no such rule.
 */
import { mkdir, copyFile, readdir } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const here = dirname(fileURLToPath(import.meta.url));
const PACK = "C:/Users/Groovy/Downloads/MrDocly_Doctor_Landing_Expert_Assets";
const REF = join(PACK, "design-reference/doctor-landing-page.webp");
const OUT = resolve(here, "../client/public/images/doctor");

/** Circular portraits: [outputName, centreX, centreY, radius]. */
const PORTRAITS = [
  ["avatars/doctor-1.webp", 55, 585, 13],
  ["avatars/doctor-2.webp", 83, 585, 13],
  ["avatars/doctor-3.webp", 110, 585, 13],
  ["avatars/priya-shah.webp", 294, 1550, 16],
  ["avatars/amit-verma.webp", 481, 1550, 16],
  ["avatars/neha-desai.webp", 671, 1550, 16],
];

async function portraits() {
  for (const [name, cx, cy, r] of PORTRAITS) {
    await sharp(REF)
      .extract({ left: cx - r, top: cy - r, width: r * 2, height: r * 2 })
      .resize({ width: r * 8, kernel: "lanczos3" })
      .webp({ quality: 90 })
      .toFile(join(OUT, name));
  }
}

/** Straight copies — vector and real-product assets need no processing. */
async function copyTree(from, to) {
  const dir = join(PACK, from);
  for (const file of await readdir(dir)) {
    await copyFile(join(dir, file), join(OUT, to, file));
  }
}

for (const dir of ["", "avatars", "icons", "illustrations", "brand", "product"]) {
  await mkdir(join(OUT, dir), { recursive: true });
}

await portraits();
await copyTree("icons", "icons");
await copyTree("illustrations", "illustrations");
await copyTree("brand", "brand");
await copyTree("real-product", "product");

console.log(`doctor assets written to ${OUT}`);
