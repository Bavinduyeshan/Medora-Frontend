/**
 * Classify a scanned or typed patient identifier (v2 §5.6):
 * - an emergency card URL (…/e/{code}) or bare card code → `cardCode`
 * - anything else (legacy JWT / token) → `qrToken`
 */
export type ScannedIdentifier =
  { kind: "card"; cardCode: string } | { kind: "token"; qrToken: string };

const BASE62_CODE = /^[A-Za-z0-9]{8,32}$/;

export function parseScannedCode(raw: string): ScannedIdentifier | null {
  const text = raw.trim();
  if (!text) return null;
  if (/^https?:\/\//i.test(text)) {
    try {
      const url = new URL(text);
      const match = /\/e\/([A-Za-z0-9]+)\/?$/.exec(url.pathname);
      if (match) return { kind: "card", cardCode: match[1] };
    } catch {
      /* fall through: let the server validate the full URL */
    }
    return { kind: "card", cardCode: text };
  }
  // Card link typed without the protocol, e.g. "medora.lk/e/7Gk2PqX9aLm3Ns8T".
  const bareLink = /^[\w.-]+(?::\d+)?\/e\/([A-Za-z0-9]{8,32})\/?$/.exec(text);
  if (bareLink) return { kind: "card", cardCode: bareLink[1] };
  // Printed codes are grouped with spaces ("7Gk2 PqX9 …"); ignore them.
  const compact = /^[A-Za-z0-9\s]+$/.test(text)
    ? text.replace(/\s+/g, "")
    : text;
  if (BASE62_CODE.test(compact)) return { kind: "card", cardCode: compact };
  return { kind: "token", qrToken: text };
}

export function toScanPayload(id: ScannedIdentifier) {
  return id.kind === "card"
    ? { cardCode: id.cardCode }
    : { qrToken: id.qrToken };
}

/** "7Gk2PqX9aLm3Ns8T" → "7Gk2 PqX9 aLm3 Ns8T" for printing and reading aloud. */
export function groupCode(code: string): string {
  return code.replace(/(.{4})(?=.)/g, "$1 ");
}

/** Keep only characters a dialer understands. */
export function telHref(phone?: string | null): string | null {
  const digits = (phone ?? "").replace(/[^\d+]/g, "");
  return digits.length >= 3 ? `tel:${digits}` : null;
}
