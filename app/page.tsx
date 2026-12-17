import { Audience } from "@/components/landing/audience";
import { Faq } from "@/components/landing/faq";
import { Features } from "@/components/landing/features";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Pricing } from "@/components/landing/pricing";
import { SegmentsMarquee } from "@/components/landing/segments-marquee";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <Hero />
        <SegmentsMarquee />
        <HowItWorks />
        <Features />
        <Audience />
        <Pricing />
        <Faq />
      </main>
      <SiteFooter />
    </>
  );
}
