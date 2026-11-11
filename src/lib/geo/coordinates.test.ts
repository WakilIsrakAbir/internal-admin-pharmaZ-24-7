import { describe, expect, it } from "vitest";
import { parseCoordinates } from "./coordinates";

describe("parseCoordinates", () => {
  it.each([
    ["23.7465, 90.3760", { lat: 23.7465, lng: 90.376 }],
    ["23.7465 90.3760", { lat: 23.7465, lng: 90.376 }],
    ["https://www.google.com/maps/@23.7465,90.3760,17z", { lat: 23.7465, lng: 90.376 }],
    [
      "https://www.google.com/maps/place/Dhanmondi/@23.74,90.37,15z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d23.7461!4d90.3742",
      { lat: 23.7461, lng: 90.3742 },
    ],
    ["https://maps.google.com/?q=23.8103,90.4125", { lat: 23.8103, lng: 90.4125 }],
    ["https://www.google.com/maps/search/?api=1&query=23.8103%2C90.4125", { lat: 23.8103, lng: 90.4125 }],
  ])("%s", (input, expected) => {
    expect(parseCoordinates(input)).toEqual(expected);
  });

  it("returns null for place names and out-of-range values", () => {
    expect(parseCoordinates("Dhanmondi 27, Dhaka")).toBeNull();
    expect(parseCoordinates("123.5, 90.1")).toBeNull();
    expect(parseCoordinates("")).toBeNull();
  });
});
