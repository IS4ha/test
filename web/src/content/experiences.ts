import type { StaticImageData } from "next/image";
import airport from "@/assets/airport.webp";
import corporate from "@/assets/corporate.webp";
import hourly from "@/assets/hourly.webp";
import occasion from "@/assets/occasion.webp";
import road from "@/assets/road.webp";
import wedding from "@/assets/wedding.webp";
import type { JourneyType } from "@/features/booking/schema";
import type { Vehicle } from "./fleet";

export type Experience = {
  slug: string;
  title: string;
  summary: string;
  intro: string;
  points: { title: string; text: string }[];
  vehicles: Vehicle["slug"][];
  /** Chosen for the customer when they start a request from this page. */
  journeyType: JourneyType;
  image: StaticImageData;
  alt: string;
  /** Which part of the picture to keep when it is cropped. */
  focus?: string;
};

/** Service wording is a draft until the owner confirms what is offered. */
export const experiences: Experience[] = [
  {
    slug: "airport-transfers",
    title: "Airport Transfers",
    summary: "From the front door to departures, or from arrivals to home.",
    intro: "The journey starts at your door, not at the gate.",
    points: [
      { title: "Send your flight details", text: "Add the flight number to your request so your pickup can be planned around it." },
      { title: "Space for the luggage", text: "Tell us how many cases you have and we suggest a car that takes them all." },
      { title: "Both directions", text: "Ask for the return in the same request and both are dealt with together." },
    ],
    vehicles: ["luxury-suvs", "luxury-saloons"],
    journeyType: "airport",
    image: airport,
    alt: "A black saloon with its boot open outside an airport terminal in the rain, two leather suitcases beside it",
  },
  {
    slug: "corporate-travel",
    title: "Corporate Travel",
    summary: "Quiet, punctual travel between meetings, for you or your guests.",
    intro: "Arrive with your thoughts in order.",
    points: [
      { title: "One car, a full day", text: "Keep the same chauffeur between meetings with hourly hire." },
      { title: "For your visitors", text: "Request a car on someone else's behalf and tell us who to look for." },
      { title: "Clear records", text: "Every journey is written down, with the price agreed before you travel." },
    ],
    vehicles: ["luxury-saloons", "luxury-suvs"],
    journeyType: "corporate",
    image: corporate,
    alt: "A black saloon outside a glass office building at night, its rear door open on a cream leather cabin",
    focus: "40% 60%",
  },
  {
    slug: "weddings",
    title: "Weddings",
    summary: "The first photograph of the day, and the quiet minutes after it.",
    intro: "Two arrivals you will remember: one alone, one together.",
    points: [
      { title: "Choose the entrance", text: "A supercar for the surprise, a saloon for the classic picture, an SUV for the dress." },
      { title: "Time to breathe", text: "Tell us the ceremony time and we plan backwards from it." },
      { title: "More than one car", text: "Ask for several vehicles in one request and we look at them together." },
    ],
    vehicles: ["supercars", "luxury-saloons", "luxury-suvs"],
    journeyType: "wedding",
    image: wedding,
    alt: "A black saloon with ivory ribbons and white roses outside a stone country house at sunset",
  },
  {
    slug: "special-occasions",
    title: "Special Occasions",
    summary: "Birthdays, anniversaries, proms and nights that deserve an entrance.",
    intro: "Some evenings begin before you get there.",
    points: [
      { title: "Make it a surprise", text: "Tell us it is a secret and we will only contact you." },
      { title: "There and back", text: "Request the journey home at the same time." },
      { title: "Say what matters", text: "A route past the sea, a stop for photographs: put it in your notes." },
    ],
    vehicles: ["supercars", "luxury-suvs", "luxury-saloons"],
    journeyType: "occasion",
    image: occasion,
    alt: "A black supercar with its headlights on at the foot of theatre steps, hundreds of lights above it",
    focus: "35% 60%",
  },
  {
    slug: "hourly-hire",
    title: "Hourly Hire",
    summary: "A car and chauffeur for as long as the day needs.",
    intro: "Your plans can change. The car stays.",
    points: [
      { title: "No fixed route", text: "Set the start, and decide the rest as you go." },
      { title: "The same chauffeur", text: "One person who knows your day, from the first stop to the last." },
      { title: "Agreed in advance", text: "The hours and the price are confirmed before you pay." },
    ],
    vehicles: ["luxury-saloons", "luxury-suvs"],
    journeyType: "hourly",
    image: hourly,
    alt: "The front of a rain-covered black saloon on a cobbled street in the evening",
  },
  {
    slug: "long-journeys",
    title: "Long Journeys",
    summary: "Across Wales and beyond, without changing trains.",
    intro: "Distance feels different from the back seat.",
    points: [
      { title: "Door to door", text: "No changes, no connections, no parking." },
      { title: "Stop when you like", text: "Add stops to your request and we include them in the quote." },
      { title: "Room to rest", text: "Sleep, work or watch the mountains go by." },
    ],
    vehicles: ["luxury-suvs", "luxury-saloons"],
    journeyType: "long-distance",
    image: road,
    alt: "A dark SUV on a mountain road beside a lake, first light on the ridge",
    focus: "84% 60%",
  },
];
