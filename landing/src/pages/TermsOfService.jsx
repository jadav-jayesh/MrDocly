import { LegalPage } from "./LegalPage.jsx";
import { termsOfService } from "@/data/legal.js";

export default function TermsOfService() {
  return <LegalPage doc={termsOfService} />;
}
