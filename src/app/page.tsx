import { auth } from "@/lib/auth";
import { Navbar } from "@/components/landing/navbar";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Features } from "@/components/landing/features";
import { RecoverySpotlight } from "@/components/landing/recovery-spotlight";
import { ChallengesPreview } from "@/components/landing/challenges-preview";
import { Testimonials } from "@/components/landing/testimonials";
import { Pricing } from "@/components/landing/pricing";
import { FAQ } from "@/components/landing/faq";
import { Footer } from "@/components/landing/footer";

export default async function LandingPage() {
  const session = await auth();

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar signedIn={!!session?.user} />
      <Hero />
      <HowItWorks />
      <Features />
      <RecoverySpotlight />
      <ChallengesPreview />
      <Testimonials />
      <Pricing />
      <FAQ />
      <Footer />
    </div>
  );
}
