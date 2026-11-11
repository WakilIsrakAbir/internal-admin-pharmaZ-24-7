export interface LatLng {
  lat: number;
  lng: number;
}

const inRange = (lat: number, lng: number) =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

/**
 * Reads coordinates from what an admin is likely to paste:
 *   "23.7465, 90.3760" · "23.7465 90.3760"
 *   https://www.google.com/maps/@23.7465,90.3760,17z
 *   https://www.google.com/maps/place/…/@23.74,90.37,17z/data=…!3d23.7465!4d90.3760
 *   https://maps.google.com/?q=23.7465,90.3760 · …&ll=23.7,90.3 · …?query=23.7,90.3
 * Returns null when no coordinates are found (the text is then a place to search for).
 */
export function parseCoordinates(input: string): LatLng | null {
  const text = input.trim();
  if (!text) return null;
  const num = String.raw`(-?\d{1,3}(?:\.\d+)?)`;

  // The exact pin (!3d…!4d…) beats the map's viewport (@…).
  const patterns = [
    new RegExp(String.raw`!3d${num}!4d${num}`),
    new RegExp(String.raw`[?&](?:q|query|ll|destination|center)=${num}(?:,|%2C)\s*${num}`, "i"),
    new RegExp(String.raw`@${num},${num}`),
    new RegExp(String.raw`^${num}\s*[,\s]\s*${num}$`),
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      const lat = Number(match[1]);
      const lng = Number(match[2]);
      if (inRange(lat, lng)) return { lat, lng };
    }
  }
  return null;
}

/** 6 decimals ≈ 0.1 m, plenty for a shop. */
export const formatCoordinate = (value: number) => value.toFixed(6);

/** Approximate centre of Bangladesh, used before a pin is placed. */
export const BANGLADESH_CENTER: LatLng = { lat: 23.685, lng: 90.3563 };
