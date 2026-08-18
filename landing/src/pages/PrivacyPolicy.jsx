import { LegalPage } from "./LegalPage.jsx";
import { privacyPolicy } from "@/data/legal.js";

export default function PrivacyPolicy() {
  return <LegalPage doc={privacyPolicy} />;
}
