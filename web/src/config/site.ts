/**
 * Everything about the company that may change lives here.
 * Text in [square brackets] is missing information, never a real detail.
 */
export const site = {
  name: "SuperTaxi",
  wordmark: "SUPERTAXI",
  tagline: "Chauffeur-driven luxury",
  description:
    "Exceptional vehicles. Extraordinary journeys. A new standard in luxury travel.",
  area: "Wales",
  phone: "[Phone number]",
  email: "[Email address]",
  address: "[Business address]",
  hours: "[Support hours]",
  company: "[Company name and number]",
  licence: "[Operator licence and issuing council]",
  /** Shows the example labels and keeps search engines away. */
  preview: true,
} as const;

export const nav = [
  { label: "Home", href: "/" },
  { label: "Our Fleet", href: "/fleet" },
  { label: "Experiences", href: "/experiences" },
  { label: "About Us", href: "/about" },
  { label: "Contact", href: "/contact" },
] as const;
