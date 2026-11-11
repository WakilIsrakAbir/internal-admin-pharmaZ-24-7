const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const LOWER = "abcdefghijkmnopqrstuvwxyz";
const DIGITS = "23456789";
const SYMBOLS = "!@#$%&*?";

function pick(chars: string, random: number) {
  return chars[random % chars.length];
}

/**
 * Strong random password (crypto RNG) with at least one upper, lower, digit and symbol.
 * Look-alike characters (I, l, O, 0, 1) are left out so it can be read out or typed.
 */
export function generatePassword(length = 16): string {
  const random = new Uint32Array(length + length);
  crypto.getRandomValues(random);
  const all = UPPER + LOWER + DIGITS + SYMBOLS;
  const chars = [pick(UPPER, random[0]), pick(LOWER, random[1]), pick(DIGITS, random[2]), pick(SYMBOLS, random[3])];
  for (let i = 4; i < length; i++) chars.push(pick(all, random[i]));
  // Fisher–Yates shuffle with the remaining random numbers.
  for (let i = chars.length - 1; i > 0; i--) {
    const j = random[length + i] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}
