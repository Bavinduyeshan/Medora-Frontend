import { env } from "../../config/env";
import type { PublicEmergencyProfile } from "../../types/api";

export type PublicEmergencyResult =
  | { kind: "ok"; profile: PublicEmergencyProfile }
  | { kind: "not-found" }
  | { kind: "rate-limited" }
  | { kind: "error"; message: string };

/** Public card codes are 16-char base62; accept a little slack for legacy codes. */
export const CARD_CODE_PATTERN = /^[A-Za-z0-9]{6,64}$/;

/**
 * v2 §5.5 — GET {apiBase}/api/public/emergency/{code}.
 * Deliberately bypasses the shared axios client: no Authorization header, no
 * cookies, no caching, so a scan never carries the viewer's identity.
 */
export async function fetchPublicEmergency(
  code: string,
  options: { signal?: AbortSignal; fetchImpl?: typeof fetch } = {},
): Promise<PublicEmergencyResult> {
  if (!CARD_CODE_PATTERN.test(code)) return { kind: "not-found" };
  const doFetch = options.fetchImpl ?? fetch;
  let res: Response;
  try {
    res = await doFetch(
      `${env.apiBaseUrl}/api/public/emergency/${encodeURIComponent(code)}`,
      {
        method: "GET",
        headers: { Accept: "application/json" },
        credentials: "omit",
        cache: "no-store",
        referrerPolicy: "no-referrer",
        signal: options.signal,
      },
    );
  } catch (error) {
    if ((error as { name?: string })?.name === "AbortError") throw error;
    return {
      kind: "error",
      message: "No connection. Check your signal and try again.",
    };
  }
  if (res.status === 404) return { kind: "not-found" };
  if (res.status === 429) return { kind: "rate-limited" };
  if (!res.ok)
    return {
      kind: "error",
      message: "This card could not be loaded right now.",
    };
  try {
    const body = (await res.json()) as {
      success?: boolean;
      data?: PublicEmergencyProfile;
    };
    if (body?.success === false || !body?.data)
      return { kind: "error", message: "This card could not be loaded." };
    return {
      kind: "ok",
      profile: {
        ...body.data,
        ambulanceNumber: body.data.ambulanceNumber || "1990",
      },
    };
  } catch {
    return { kind: "error", message: "This card could not be loaded." };
  }
}
