import { Hero } from "@/components/hero";
import { ClosingCall, ExperiencesSection, FleetSection, Promises, Story, WalesSection } from "@/components/sections";

export default function HomePage() {
  return (
    <>
      <Hero />
      <Story />
      <FleetSection />
      <ExperiencesSection />
      <WalesSection />
      <Promises />
      <ClosingCall />
    </>
  );
}
