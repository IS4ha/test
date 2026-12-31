import { Hero } from "@/components/hero";
import { ClosingCall, DetailsSection, ExperiencesSection, FleetSection, Promises, Story, WalesSection } from "@/components/sections";

export default function HomePage() {
  return (
    <>
      <Hero />
      <Story />
      <FleetSection />
      <DetailsSection />
      <ExperiencesSection />
      <WalesSection />
      <Promises />
      <ClosingCall />
    </>
  );
}
