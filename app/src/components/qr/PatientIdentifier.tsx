"use client";

import { useId, useState } from "react";
import { CheckCircle2, ScanLine } from "lucide-react";
import { patientsApi } from "@/lib/api/patients";
import { ApiError } from "@/lib/http";
import { parseScannedCode, toScanPayload } from "@/lib/qr";
import { Button } from "@/components/ui/Button";
import { QrCameraScanner } from "./QrCameraScanner";

export function scanErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 403)
      return "This patient can only be identified at your own facility. Check that your active facility is correct.";
    if (error.status === 404)
      return "No active Medora card matches this code. It may have been reported lost.";
    return error.message;
  }
  return error instanceof Error ? error.message : "Patient lookup failed.";
}

/**
 * Identify a patient from an emergency card (camera or typed card URL / code)
 * or a legacy QR token. Not a <form>: it is often rendered inside other forms.
 */
export function PatientIdentifier({
  tenantId,
  purpose,
  onIdentified,
  label = "Card code, card link or QR token",
  identifiedPatientId,
  autoFocus,
}: {
  tenantId: string | null | undefined;
  purpose: string;
  onIdentified: (patientId: string) => void;
  label?: string;
  identifiedPatientId?: string;
  autoFocus?: boolean;
}) {
  const inputId = useId();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function resolve(raw: string) {
    setError("");
    const parsed = parseScannedCode(raw);
    if (!parsed) {
      setError("Scan the card or type its code first.");
      return;
    }
    if (!tenantId) {
      setError("Choose your active facility before identifying a patient.");
      return;
    }
    setBusy(true);
    try {
      const result = await patientsApi.scanQr({
        ...toScanPayload(parsed),
        tenantId,
        purpose,
      });
      onIdentified(result.patientId);
    } catch (e) {
      setError(scanErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <QrCameraScanner
        disabled={!tenantId || busy}
        onDetected={(text) => {
          setValue(text);
          void resolve(text);
        }}
      />
      <div className="space-y-2">
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-ink-700"
        >
          {label}
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id={inputId}
            autoFocus={autoFocus}
            value={value}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => {
              setValue(e.target.value);
              setError("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void resolve(value);
              }
            }}
            placeholder="e.g. 7Gk2PqX9aLm3Ns8T"
            aria-describedby={`${inputId}-hint`}
            className="h-12 w-full min-w-0 rounded-xl border border-ink-200/80 bg-white px-4 font-mono text-base text-ink-950 placeholder:text-ink-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15"
          />
          <Button
            type="button"
            className="h-12 shrink-0"
            loading={busy}
            disabled={!value.trim() || !tenantId}
            icon={<ScanLine className="h-4 w-4" />}
            onClick={() => resolve(value)}
          >
            Identify patient
          </Button>
        </div>
        <p id={`${inputId}-hint`} className="text-xs leading-5 text-ink-500">
          Use the short code or link printed on the back of the Medora card.
          Legacy QR tokens still work.
        </p>
      </div>
      {!tenantId && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800">
          Choose your active facility first — scans are recorded against it.
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700"
        >
          {error}
        </p>
      )}
      {identifiedPatientId && !error && (
        <p
          role="status"
          className="flex items-center gap-2 text-sm font-medium text-emerald-700"
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Patient
          identified · {identifiedPatientId.slice(0, 8)}
        </p>
      )}
    </div>
  );
}
