import {
  BadgeCheck,
  CalendarCheck,
  CalendarDays,
  CircleCheck,
  ClipboardX,
  CreditCard,
  Languages,
  LayoutDashboard,
  ListChecks,
  Lock,
  LogOut,
  MessageCircleMore,
  Settings,
  ShieldCheck,
  Smartphone,
  Stethoscope,
  UserX,
  Users,
  Wallet,
  Zap,
} from "lucide-react";
import { WhatsAppGlyph } from "@/components/layout/WhatsAppGlyph.jsx";

/**
 * Named icon lookup, so content data can reference an icon by string without
 * every section file importing from lucide directly.
 *
 * An explicit map rather than a dynamic import: it keeps the bundle to the
 * icons this page actually renders instead of shipping the set. It is also
 * kept trimmed to what is genuinely reachable — an unused entry here is not
 * free, it is a lucide import that lands in the icons chunk.
 *
 * One entry is not a lucide icon at all: `whatsapp` is the brand glyph
 * lucide does not ship, drawn locally and looked up through the same map so
 * content data never has to know which is which.
 */
const ICONS = {
  BadgeCheck,
  CalendarCheck,
  CalendarDays,
  CircleCheck,
  ClipboardX,
  CreditCard,
  Languages,
  LayoutDashboard,
  ListChecks,
  Lock,
  LogOut,
  MessageCircleMore,
  Settings,
  ShieldCheck,
  Smartphone,
  Stethoscope,
  UserX,
  Users,
  Wallet,
  Zap,
  whatsapp: WhatsAppGlyph,
};

/** This one draws its own fill and takes no `strokeWidth`. */
const FILLED = new Set(["whatsapp"]);

export function Icon({ name, className = "size-5", strokeWidth = 1.8 }) {
  const Component = ICONS[name];
  if (!Component) return null;
  // Decorative by default — every call site pairs the icon with a heading
  // that already carries the meaning, so announcing it would just be noise.
  if (FILLED.has(name)) return <Component className={className} />;
  return <Component aria-hidden className={className} strokeWidth={strokeWidth} />;
}
