import { Header } from "@/components/layout/Header.jsx";
import { Footer } from "@/components/layout/Footer.jsx";
import { MobileCtaBar } from "@/components/layout/MobileCtaBar.jsx";
import { Hero } from "@/components/sections/Hero.jsx";
import { TrustStrip } from "@/components/sections/TrustStrip.jsx";
import { HowItWorks } from "@/components/sections/HowItWorks.jsx";
import { TopDoctors } from "@/components/sections/TopDoctors.jsx";
import { AudiencePanels } from "@/components/sections/AudiencePanels.jsx";
import { SixMessages } from "@/components/sections/SixMessages.jsx";
import { Problem } from "@/components/sections/Problem.jsx";
import { AppointmentBothSides } from "@/components/sections/AppointmentBothSides.jsx";
import { Languages } from "@/components/sections/Languages.jsx";
import { Coverage } from "@/components/sections/Coverage.jsx";
import { Faq } from "@/components/sections/Faq.jsx";
import { FinalCta } from "@/components/sections/FinalCta.jsx";

/**
 * The patient landing page at "/".
 *
 * Section order is transcribed from the approved design (Landing.png), which
 * is the source of truth for this page — not a sequence re-derived from
 * first principles. `TopDoctors` is the one addition to it, placed directly
 * after the mechanism because "here is how it works" invites "and who would
 * I actually be seeing?" — it is also the only section on the page rendering
 * live product data rather than copy from `content.js`.
 *
 * The argument it makes: hook (hero, with the WhatsApp flow already playing)
 * → five fast reassurances (trust strip) → mechanism (how it works, six
 * steps) → who is actually on the other end (top doctors, live from the
 * product's own database) → "what's in it for me", answered twice side by
 * side (patients and doctors, the doctor panel carrying the real dashboard)
 * → proof the flow is
 * genuinely that short (six messages) → the pain it removes, before/after
 * (problem) → the same booking seen from both sides at once → three
 * languages → where it actually runs today → the objections that are left
 * (FAQ) → the ask (green band).
 *
 * Sections that existed while this page was being built but that the
 * approved design does not contain — a services grid, a features grid, a
 * standalone doctor console, a live symptom matcher and a promo bar — were
 * removed rather than left unreferenced. Their data had already been dropped
 * from `content.js`, which is what broke the page's module graph; the
 * components are preserved outside the tree if any of them is ever wanted
 * back.
 */
export default function PatientLanding() {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:text-on-brand"
      >
        Skip to content
      </a>

      <Header />

      <main id="main">
        <Hero />
        <TrustStrip />
        <HowItWorks />
        <TopDoctors />
        <AudiencePanels />
        <SixMessages />
        <Problem />
        <AppointmentBothSides />
        <Languages />
        <Coverage />
        <Faq />
        <FinalCta />
      </main>

      <Footer />
      <MobileCtaBar />
    </>
  );
}
