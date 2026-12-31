import { type ComponentType, useEffect } from "react";
import { createRoot } from "react-dom/client";
import About from "@/app/about/page";
import Contact from "@/app/contact/page";
import Experiences from "@/app/experiences/page";
import Fleet from "@/app/fleet/page";
import { LoginView } from "@/features/account/login-view";
import NotFound from "@/app/not-found";
import Home from "@/app/page";
import { PrivacyView } from "@/components/privacy-view";
import Example from "@/app/reserve/example/page";
import Terms from "@/app/terms/page";
import { ExperienceView } from "@/components/experience-view";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { PageFade } from "@/components/page-fade";
import { SmoothWheel } from "@/components/smooth-wheel";
import { StickyReserve } from "@/components/sticky-reserve";
import { VehicleView } from "@/components/vehicle-view";
import { Reserve } from "@/features/booking/reserve";
import { experiences } from "@/content/experiences";
import { fleet } from "@/content/fleet";
import { usePathname } from "./shims/navigation";

const ReservePage = () => <div className="wrap pt-28 pb-24 md:pt-36 md:pb-32"><Reserve /></div>;
const routes: Record<string, ComponentType> = {
  "/": Home, "/fleet": Fleet, "/experiences": Experiences, "/about": About, "/contact": Contact,
  "/reserve": ReservePage, "/reserve/example": Example, "/login": () => <LoginView />, "/privacy": () => <PrivacyView open={false} />, "/terms": Terms,
};
for (const v of fleet) routes[`/fleet/${v.slug}`] = () => <VehicleView vehicle={v} />;
for (const e of experiences) routes[`/experiences/${e.slug}`] = () => <ExperienceView experience={e} />;

function App() {
  const path = usePathname();
  const Page = routes[path] ?? NotFound;
  useEffect(() => { window.scrollTo({ top: 0, behavior: "instant" }); }, [path]);
  return (
    <>
      <p role="note" className="preview-note">Preview only. Not taking bookings yet.</p>
      <Header />
      <main id="main" tabIndex={-1} className="outline-none"><PageFade><Page /></PageFade></main>
      <Footer />
      <StickyReserve />
      <SmoothWheel />
    </>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
