import type { StaticImageData } from "next/image";
import saloon from "@/assets/saloon.webp";
import supercar from "@/assets/supercar.webp";
import suv from "@/assets/suv.webp";

export type Vehicle = {
  slug: "supercars" | "luxury-suvs" | "luxury-saloons";
  category: string;
  /** Used in links, for example "View supercars". */
  plural: string;
  name: string;
  summary: string;
  description: string[];
  /** Seats after the chauffeur's own. */
  passengers: number;
  luggage: string;
  /** Large cases that fit. A soft bag does not count. */
  cases: number;
  suits: string[];
  goodToKnow: string;
  image: StaticImageData;
  alt: string;
  isDemo: boolean;
};

/** Examples only, until the owner confirms real vehicles. */
export const fleet: Vehicle[] = [
  {
    slug: "supercars",
    category: "Supercars",
    plural: "supercars",
    name: "Example supercar",
    summary: "Low, loud and unmistakable. For the arrival people remember.",
    description: [
      "Two seats, one of them yours. Your chauffeur drives and you take in the view.",
      "This is a car for an entrance: a wedding, a birthday, a premiere. For a long journey or more luggage, one of our SUVs or saloons will be kinder.",
    ],
    passengers: 1,
    luggage: "1 soft bag",
    cases: 0,
    suits: ["Weddings", "Special occasions"],
    goodToKnow:
      "There is one passenger seat beside the chauffeur. Where a supercar can be used depends on local licensing, so we confirm each request by hand.",
    image: supercar,
    alt: "A dark grey two-door supercar, side on, against a sunlit concrete wall",
    isDemo: true,
  },
  {
    slug: "luxury-suvs",
    category: "Luxury SUVs",
    plural: "SUVs",
    name: "Example luxury SUV",
    summary: "Height, space and quiet. Room for everyone and everything.",
    description: [
      "A high seat, a wide door and space for the bags. Easy to step into in a dress or a suit.",
      "The natural choice for families, airport runs with luggage and roads that leave the city behind.",
    ],
    passengers: 4,
    luggage: "4 cases",
    cases: 4,
    suits: ["Airport transfers", "Long journeys", "Weddings"],
    goodToKnow: "Travelling with children? Tell us their ages in your request so seats can be discussed.",
    image: suv,
    alt: "A dark grey luxury SUV, side on, against a sunlit concrete wall",
    isDemo: true,
  },
  {
    slug: "luxury-saloons",
    category: "Luxury Saloons",
    plural: "saloons",
    name: "Example luxury saloon",
    summary: "Long, calm and discreet. The day continues in the back seat.",
    description: [
      "The classic chauffeur car. Generous legroom, a quiet cabin and nothing to prove.",
      "Made for meetings, evening events and anyone who would rather arrive without a fuss.",
    ],
    passengers: 3,
    luggage: "3 cases",
    cases: 3,
    suits: ["Corporate travel", "Airport transfers", "Hourly hire"],
    goodToKnow: "The most comfortable choice for two people. A third passenger takes the middle seat.",
    image: saloon,
    alt: "A dark grey luxury saloon, side on, against a sunlit concrete wall",
    isDemo: true,
  },
];

export const seats = (n: number) => (n === 1 ? "1 passenger" : `Up to ${n} passengers`);
