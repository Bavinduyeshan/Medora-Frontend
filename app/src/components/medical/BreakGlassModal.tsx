"use client";

import { useState } from "react";
import { ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { patientsApi } from "@/lib/api/patients";
import { ApiError } from "@/lib/http";
import { formatDateTime } from "@/lib/utils";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Textarea } from "@/components/ui/Field";

export function isCareRelationshipError(error: unknown) {
  return error instanceof ApiError && error.status === 403;
}

/** Doctor emergency ("break-glass") access with a mandatory, audited reason. */
export function BreakGlassModal({
  patientId,
  tenantId,
  isOpen,
  onClose,
  onGranted,
}: {
  patientId: string;
  tenantId?: string | null;
  isOpen: boolean;
  onClose: () => void;
  onGranted: () => void;
}) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const length = reason.trim().length;
  const valid = length >= 10 && length <= 500;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) {
      setError("Give a reason between 10 and 500 characters.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const grant = await patientsApi.breakGlass(patientId, reason, tenantId);
      toast.success(
        grant.expiresAt
          ? `Emergency access granted until ${formatDateTime(grant.expiresAt)}.`
          : "Emergency access granted for 24 hours.",
      );
      setReason("");
      onClose();
      onGranted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Emergency access failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => !busy && onClose()}
      title="Emergency access"
      description="Use only when this patient needs urgent care and you can’t scan their card. Access lasts 24 hours, is recorded in the audit log, and the patient is notified."
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          Your reason is visible to the patient and to auditors. Be specific.
        </div>
        <Field
          label="Reason for emergency access"
          required
          hint={`${length}/500 characters · at least 10`}
          error={error || undefined}
        >
          <Textarea
            required
            minLength={10}
            maxLength={500}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              setError("");
            }}
            placeholder="e.g. Unconscious patient brought to A&E; need allergy and medication history."
          />
        </Field>
        <Button
          type="submit"
          variant="danger"
          className="w-full"
          loading={busy}
          disabled={!valid}
        >
          Request emergency access
        </Button>
      </form>
    </Modal>
  );
}
