import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkJourney, type Draft, londonNow, whyNot } from "@/features/booking/schema";

const good: Draft = { pickup: "Cardiff Bay", destination: "Tenby", date: "2027-07-01", time: "14:30", passengers: "2", journeyType: "one-way" };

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
});

describe("journey form", () => {
  it("accepts a complete journey", () => expect(checkJourney(good)).toEqual({}));
  it("asks for every missing answer", () => {
    const e = checkJourney({ pickup: " ", destination: "", date: "", time: "", passengers: "", journeyType: "" });
    expect(Object.keys(e).sort()).toEqual(["date", "destination", "journeyType", "passengers", "pickup", "time"]);
  });
  it("refuses yesterday", () => expect(checkJourney({ ...good, date: "2027-06-30" }).date).toMatch(/future/));
  it("compares today's time with the UK clock, not UTC", () => {
    expect(checkJourney({ ...good, time: "12:30" }).time).toMatch(/later/); // 12:30 has passed: it is 13:00 in Wales
    expect(checkJourney({ ...good, time: "13:01" })).toEqual({});
  });
  it("refuses a day that does not exist", () => expect(checkJourney({ ...good, date: "2027-02-30" }).date).toBeTruthy());
  it("refuses odd passenger numbers and unknown journey types", () => {
    for (const passengers of ["0", "-1", "1.5", "9", "abc"]) expect(checkJourney({ ...good, passengers }).passengers).toBeTruthy();
    expect(checkJourney({ ...good, journeyType: "helicopter" }).journeyType).toBeTruthy();
  });
});

describe("vehicle capacity", () => {
  it("lets a two-seat car take one passenger and explains why not two", () => {
    expect(whyNot({ passengers: 1 }, 1)).toBeNull();
    expect(whyNot({ passengers: 1 }, 2)).toBe("Carries 1 passenger, and you are 2");
  });
});
