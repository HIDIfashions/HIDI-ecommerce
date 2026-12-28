"use client";
import { usePathname } from "next/navigation";
import { AnnouncementTicker } from "@/components/editorial-motion";
import { BagCelebrationToast } from "@/components/bag-celebration-toast";
import { Header } from "@/components/header";
import { LoginPromptModal } from "@/components/login-prompt-modal";
import { MediaProtect } from "@/components/media-protect";
import { OfferPopup } from "@/components/offer-popup";
import { Footer } from "@/components/site-footer";
import { WhatsAppFloat } from "@/components/whatsapp-float";
export function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith("/admin");
  if (isAdmin) return <>{children}</>;
  return <><a className="skip-link" href="#main-content">Skip to main content</a><AnnouncementTicker /><Header /><BagCelebrationToast /><main id="main-content" tabIndex={-1}>{children}</main><Footer /><WhatsAppFloat /><OfferPopup /><LoginPromptModal /><MediaProtect /></>;
}
