/** Lightweight SHA-256 hash using Web Crypto (never stores plaintext owner PINs) */
export async function sha256Hex(input: string): Promise<string> {
  const salted = `smartmart_owner_v1:${input.trim()}`;
  const data = new TextEncoder().encode(salted);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const bytes = Array.from(new Uint8Array(digest));
  return bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Validates external WhatsApp invite URLs strictly */
export function isValidWhatsAppUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    return (
      parsed.hostname === 'chat.whatsapp.com' ||
      parsed.hostname === 'wa.me' ||
      parsed.hostname === 'whatsapp.com'
    );
  } catch {
    return false;
  }
}

export const DEFAULT_OWNER_PIN = '2026';
