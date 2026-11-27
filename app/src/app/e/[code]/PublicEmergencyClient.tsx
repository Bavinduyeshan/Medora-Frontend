"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  fetchPublicEmergency,
  type PublicEmergencyResult,
} from "@/lib/api/publicEmergency";
import {
  EmergencyMessage,
  EmergencyProfileView,
} from "@/components/emergency/EmergencyProfileView";
import { MedoraMark } from "@/components/ui/BrandMark";

export function PublicEmergencyClient({ code }: { code: string }) {
  const [result, setResult] = useState<PublicEmergencyResult | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchPublicEmergency(code, { signal: controller.signal })
      .then(setResult)
      .catch(() => undefined);
    return () => controller.abort();
  }, [code, attempt]);

  const retry = useCallback(() => {
    setResult(null);
    setAttempt((n) => n + 1);
  }, []);

  if (!result)
    return (
      <main className="min-h-dvh bg-white">
        <EmergencyLoading />
      </main>
    );

  return (
    <main className="min-h-dvh bg-white">
      {result.kind === "ok" && (
        <EmergencyProfileView profile={result.profile} />
      )}
      {result.kind === "not-found" && (
        <EmergencyMessage
          title="Card not found"
          body="This card code isn’t recognised. Check the link, or call an ambulance if someone needs help."
        />
      )}
      {result.kind === "rate-limited" && (
        <EmergencyMessage
          title="Too many requests"
          body="Please wait a minute and try again. If someone needs help now, call an ambulance."
        />
      )}
      {result.kind === "error" && (
        <EmergencyMessage
          title="Couldn’t load this card"
          body={result.message}
          action={
            <button
              type="button"
              onClick={retry}
              className="h-14 w-full rounded-2xl border-2 border-[#0b1220] text-lg font-bold focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#235edc]/50"
            >
              Try again
            </button>
          }
        />
      )}
    </main>
  );
}

function EmergencyLoading() {
  return (
    <div>
      <div className="flex items-center justify-between bg-[#b3132b] px-4 py-3 text-white">
        <p className="text-sm font-extrabold uppercase tracking-[0.12em]">
          Medical emergency info
        </p>
        <p className="flex items-center gap-1.5 text-lg font-bold">
          <MedoraMark className="h-6 w-6" title={null} />
          medora
        </p>
      </div>
      <div className="mx-auto max-w-xl space-y-4 p-4">
        <p
          role="status"
          className="flex items-center gap-3 text-lg font-semibold"
        >
          <Loader2
            className="h-6 w-6 animate-spin text-[#b3132b]"
            aria-hidden="true"
          />{" "}
          Loading emergency details…
        </p>
        <a
          href="tel:1990"
          className="flex h-16 w-full items-center justify-center rounded-2xl bg-[#b3132b] text-xl font-extrabold text-white"
        >
          Call 1990 ambulance
        </a>
      </div>
    </div>
  );
}
