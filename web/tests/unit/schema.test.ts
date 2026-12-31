import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkDetails, checkJourney, type Draft, emptyDraft, extrasFor, londonNow, londonToUtc, whyNot } from "@/features/booking/schema";
import { bookingStatuses, canMove, customerViews, isBooked } from "@/features/booking/status";

const good: Draft = { ...emptyDraft, pickup: "Cardiff Bay", destination: "Tenby", date: "2027-07-01", time: "14:30", passengers: "2" };
const errorsFor = (change: Partial<Draft>) => checkJourney({ ...good, ...change });

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date("2027-07-01T12:00:00Z")); });
afterEach(() => { vi.useRealTimers(); });

describe("UK time", () => {
  it("is one hour ahead of UTC in summer and equal in winter", () => {
    expect(londonNow(new Date("2027-07-01T12:00:00Z"))).toBe("2027-07-01T13:00");
    expect(londonNow(new Date("2027-01-01T12:00:00Z"))).toBe("2027-01-01T12:00");
  });
  it("shows midnight as 00, and moves to the next day with the UK", () => {
    expect(londonNow(new Date("2027-07-01T23:30:00Z"))).toBe("2027-07-02T00:30");
  });
  it("turns a UK time into the exact moment", () => {
    expect(londonToUtc("2027-07-01", "14:30")?.toISOString()).toBe("2027-07-01T13:30:00.000Z");
    expect(londonToUtc("2027-12-01", "14:30")?.toISOString()).toBe("2027-12-01T14:30:00.000Z");
  });
  it("knows the hour that never happens, and takes the first of the hour that happens twice", () => {
    expect(londonToUtc("2028-03-26", "01:30")).toBeNull();
    expect(londonToUtc("2027-10-31", "01:30")?.toISOString()).toBe("2027-10-31T00:30:00.000Z");
  });
});

describe("journey step", () => {
  it("accepts a complete journey", () => expect(checkJourney(good)).toEqual({}));
  it("asks for every missing answer", () => {
    expect(Object.keys(checkJourney(emptyDraft)).sort()).toEqual(["date", "destination", "pickup", "time"]);
  });
  it("refuses yesterday, even before a time is chosen", () => {
    expect(errorsFor({ date: "2027-06-30" }).date).toMatch(/later/);
    expect(errorsFor({ date: "2027-06-30", time: "" }).date).toMatch(/later/);
  });
  it("compares today's time with the UK clock, not UTC", () => {
    expect(errorsFor({ time: "12:30" }).time).toMatch(/later/); // it is already 13:00 in Wales
    expect(errorsFor({ time: "13:01" })).toEqual({});
  });
  it("refuses a day or an hour that does not exist", () => {
    expect(errorsFor({ date: "2028-02-30" }).date).toBeTruthy();
    expect(errorsFor({ date: "2028-03-26", time: "01:30" }).time).toMatch(/clocks/);
  });
  it("refuses a time that has passed when the clocks go back and the hour repeats", () => {
    vi.setSystemTime(new Date("2027-10-31T01:10:00Z")); // 01:10 for the second time
    expect(errorsFor({ date: "2027-10-31", time: "01:45" }).time).toMatch(/later/);
    expect(errorsFor({ date: "2027-10-31", time: "02:00" })).toEqual({});
    vi.setSystemTime(new Date("2027-10-31T00:10:00Z")); // 01:10 for the first time
    expect(errorsFor({ date: "2027-10-31", time: "01:45" })).toEqual({});
  });
  it("refuses odd numbers and unknown journey types", () => {
    for (const passengers of ["", "0", "-1", "1.5", "9", "abc"]) expect(errorsFor({ passengers }).passengers).toBeTruthy();
    expect(errorsFor({ luggage: "9" }).luggage).toBeTruthy();
    expect(errorsFor({ journeyType: "helicopter" }).journeyType).toBeTruthy();
  });
  it("points at the stop that is empty, and allows three", () => {
    expect(errorsFor({ stops: ["Barry Island", ""] })).toEqual({ "stops.1": "Enter the stop, or remove it" });
    expect(errorsFor({ stops: ["One", "Two", "Three", "Four"] }).stops).toBeTruthy();
  });
  it("needs hours, but no destination, for hourly hire", () => {
    expect(errorsFor({ journeyType: "hourly", destination: "", hours: "4" })).toEqual({});
    expect(errorsFor({ journeyType: "hourly", hours: "1" }).hours).toBeTruthy();
  });
  it("checks a flight number only for airport transfers", () => {
    expect(errorsFor({ journeyType: "airport", flight: "BA 123" })).toEqual({});
    expect(errorsFor({ journeyType: "airport", flight: "tomorrow" }).flight).toBeTruthy();
    expect(errorsFor({ flight: "tomorrow" })).toEqual({});
  });
  it("wants the return after the first journey, across midnight too", () => {
    const back = (returnDate: string, returnTime: string) => errorsFor({ returnTrip: "yes", returnDate, returnTime });
    expect(back("", "")).toMatchObject({ returnDate: expect.any(String), returnTime: expect.any(String) });
    expect(back("2027-07-01", "14:00").returnTime).toBeTruthy();
    expect(back("2027-06-30", "18:00").returnDate).toBeTruthy();
    expect(back("2027-07-02", "00:15")).toEqual({});
  });
});

describe("contact details", () => {
  const person = { ...good, name: "Test Person", email: "test@example.com", phone: "029 2000 0000" };
  it("accepts UK and international numbers", () => {
    expect(checkDetails(person)).toEqual({});
    expect(checkDetails({ ...person, phone: "+44 (0)29 2000 0000" })).toEqual({});
  });
  it("explains each mistake", () => {
    expect(Object.keys(checkDetails({ ...person, name: " ", email: "test@", phone: "12345" })).sort()).toEqual(["email", "name", "phone"]);
  });
  it("refuses an extra we do not know", () => expect(checkDetails({ ...person, extras: ["free-car"] })).not.toEqual({}));
  it("offers ribbons for weddings, not for airports", () => {
    expect(extrasFor("wedding").map((e) => e.value)).toContain("ribbons");
    expect(extrasFor("airport").map((e) => e.value)).not.toContain("ribbons");
  });
});

describe("vehicle capacity", () => {
  it("explains why a car does not fit", () => {
    expect(whyNot({ passengers: 1, cases: 0 }, 1, 0)).toBeNull();
    expect(whyNot({ passengers: 1, cases: 0 }, 2, 0)).toBe("Carries 1 passenger, and you are 2");
    expect(whyNot({ passengers: 1, cases: 0 }, 1, 1)).toBe("Has room for a soft bag, not 1 large case");
    expect(whyNot({ passengers: 3, cases: 3 }, 2, 4)).toBe("Fits 3 large cases, and you have 4");
  });
});

describe("booking status", () => {
  it("cannot be booked without passing through payment", () => {
    expect(bookingStatuses.filter((from) => canMove(from, "confirmed"))).toEqual(["awaiting_payment", "expired"]);
    expect(canMove("requested", "confirmed")).toBe(false);
  });
  it("never moves again once finished", () => {
    for (const end of ["completed", "declined", "cancelled"] as const) {
      expect(bookingStatuses.some((to) => canMove(end, to))).toBe(false);
    }
  });
  it("says Booked only when it is", () => {
    for (const { status, view } of customerViews) expect(view.done === 4, status).toBe(isBooked(status));
  });
});
