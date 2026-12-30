import { Hero } from "@/components/hero";
import { ClosingCall, ExperiencesSection, FleetSection, Promises, Story } from "@/components/sections";

export default function HomePage() {
  return (
    <>
      <Hero />
      <Story />
      <FleetSection />
      <ExperiencesSection />
      <Promises />
      <ClosingCall />
    </>
  );
}
