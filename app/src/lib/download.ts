import { ApiError } from "./http";

/** Save a Blob as a file in the browser. */
export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/** Pull the filename out of a Content-Disposition header when present. */
export function filenameFromDisposition(
  header: string | undefined | null,
  fallback: string,
): string {
  if (!header) return fallback;
  const star = /filename\*=(?:UTF-8'')?([^;]+)/i.exec(header);
  if (star) {
    try {
      return decodeURIComponent(star[1].trim().replace(/^"|"$/g, ""));
    } catch {
      /* fall through */
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(header);
  return plain?.[1]?.trim() || fallback;
}

/**
 * Error responses for `responseType: "blob"` requests arrive as a Blob, so the
 * shared interceptor cannot read the envelope message. Recover it here.
 */
export async function blobErrorMessage(
  error: unknown,
  fallback: string,
): Promise<string> {
  const data =
    error instanceof ApiError
      ? error.data
      : (error as { response?: { data?: unknown } })?.response?.data;
  if (data instanceof Blob) {
    try {
      const parsed = JSON.parse(await data.text());
      if (parsed?.message) return String(parsed.message);
    } catch {
      /* not JSON */
    }
  }
  if (
    error instanceof ApiError &&
    error.message &&
    !/^Request failed/.test(error.message)
  )
    return error.message;
  return fallback;
}

/**
 * Open a signed URL in a new tab. The tab is opened synchronously (inside the
 * click handler) so pop-up blockers allow it, then pointed at the URL.
 */
export async function openSignedUrl(
  getUrl: () => Promise<{ url: string }>,
): Promise<void> {
  const tab = typeof window !== "undefined" ? window.open("", "_blank") : null;
  try {
    const { url } = await getUrl();
    if (!/^https?:\/\//i.test(url))
      throw new Error("The file link is invalid.");
    if (tab) {
      tab.opener = null;
      tab.location.href = url;
    } else {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  } catch (error) {
    tab?.close();
    throw error;
  }
}
