/**
 * Certificate numbers must be hard to guess. New numbers are FTX- plus two
 * groups of six characters from a 32-letter alphabet (60 bits of entropy).
 * Ambiguous glyphs (0/O, 1/I) are left out so a printed number can be typed.
 * Older CIMA-… numbers stay valid for verification.
 */
export const CERTIFICATE_NUMBER_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export const CERTIFICATE_NUMBER_PATTERN = /^FTX-[A-HJ-NP-Z2-9]{6}-[A-HJ-NP-Z2-9]{6}$/;

export function generateCertificateNumber(
  randomBytes: Uint8Array = crypto.getRandomValues(new Uint8Array(12)),
): string {
  if (randomBytes.length < 12) {
    throw new Error("Certificate numbers need 12 random bytes");
  }
  const chars = Array.from(randomBytes.subarray(0, 12), (b) => CERTIFICATE_NUMBER_ALPHABET[b & 31]);
  return `FTX-${chars.slice(0, 6).join("")}-${chars.slice(6, 12).join("")}`;
}

export function isIssuedCertificateNumber(value: string): boolean {
  const trimmed = value.trim();
  return CERTIFICATE_NUMBER_PATTERN.test(trimmed) || /^CIMA-[A-Z0-9]+-[A-Z0-9]+$/.test(trimmed);
}
