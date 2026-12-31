import { Hero } from "@/components/hero";
import { ClosingCall, DetailsSection, ExperiencesSection, FleetSection, JourneyFilm, Promises, Story, WalesSection } from "@/components/sections";

export default function HomePage() {
  return (
    <>
      <Hero />
      <Story />
      <JourneyFilm />
      <FleetSection />
      <DetailsSection />
      <ExperiencesSection />
      <WalesSection />
      <Promises />
      <ClosingCall />
    </>
  );
}
