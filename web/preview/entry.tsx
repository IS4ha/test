import { type ComponentType, useEffect } from "react";
import { createRoot } from "react-dom/client";
import About from "@/app/about/page";
import Contact from "@/app/contact/page";
import Experiences from "@/app/experiences/page";
import Fleet from "@/app/fleet/page";
import Login from "@/app/login/page";
import NotFound from "@/app/not-found";
import Home from "@/app/page";
import Privacy from "@/app/privacy/page";
import ReservePage from "@/app/reserve/page";
import Example from "@/app/reserve/example/page";
import Terms from "@/app/terms/page";
import { ExperienceView } from "@/components/experience-view";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { StickyReserve } from "@/components/sticky-reserve";
import { VehicleView } from "@/components/vehicle-view";
import { experiences } from "@/content/experiences";
import { fleet } from "@/content/fleet";
import { usePathname } from "./shims/navigation";

const routes: Record<string, ComponentType> = {
  "/": Home, "/fleet": Fleet, "/experiences": Experiences, "/about": About, "/contact": Contact,
  "/reserve": ReservePage, "/reserve/example": Example, "/login": Login, "/privacy": Privacy, "/terms": Terms,
};
for (const v of fleet) routes[`/fleet/${v.slug}`] = () => <VehicleView vehicle={v} />;
for (const e of experiences) routes[`/experiences/${e.slug}`] = () => <ExperienceView experience={e} />;

function App() {
  const path = usePathname();
  const Page = routes[path] ?? NotFound;
  useEffect(() => { window.scrollTo({ top: 0, behavior: "instant" }); }, [path]);
  return (
    <>
      <Header />
      <main id="main" tabIndex={-1} className="outline-none"><Page key={path} /></main>
      <Footer />
      <StickyReserve />
    </>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
