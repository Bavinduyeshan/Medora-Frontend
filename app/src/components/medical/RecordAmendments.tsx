"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { History } from "lucide-react";
import { medicalApi } from "@/lib/api/medical";
import { ApiError } from "@/lib/http";
import { formatDateTime } from "@/lib/utils";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/Feedback";
import type { MedicalRecordDto, RecordAmendmentDto } from "@/types/api";

const FIELD_LABELS: Record<string, string> = {
  chiefComplaint: "Main concern",
  diagnosis: "Diagnosis",
  diagnosticData: "Findings",
  treatments: "Care plan",
  followUpNotes: "Follow-up notes",
  followUpDate: "Follow-up date",
  status: "Status",
  visibility: "Visibility",
};

function show(value: unknown) {
  if (value == null || value === "") return "—";
  return typeof value === "string" ? value : JSON.stringify(value);
}

export function AmendmentList({
  amendments,
}: {
  amendments: RecordAmendmentDto[];
}) {
  if (!amendments.length)
    return (
      <EmptyState
        icon={History}
        title="No amendments"
        description="This record hasn’t been changed since it was written."
      />
    );
  return (
    <ol className="space-y-3">
      {amendments.map((a) => (
        <li key={a.id} className="rounded-xl border border-ink-100 p-4">
          <p className="text-sm font-semibold text-ink-900">
            {a.amendedByName || "Clinician"} · {formatDateTime(a.amendedAt)}
          </p>
          <p className="mt-1 text-sm text-ink-600">
            <span className="font-medium text-ink-800">Reason:</span> {a.reason}
          </p>
          {Object.keys(a.changes).length > 0 && (
            <dl className="mt-3 space-y-2">
              {Object.entries(a.changes).map(([field, change]) => (
                <div key={field} className="rounded-lg bg-ink-50 p-3 text-sm">
                  <dt className="font-semibold text-ink-800">
                    {FIELD_LABELS[field] ?? field}
                  </dt>
                  <dd className="mt-1 grid gap-1 sm:grid-cols-2">
                    <span className="text-ink-500 line-through decoration-rose-400">
                      {show(change?.from)}
                    </span>
                    <span className="text-ink-900">{show(change?.to)}</span>
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </li>
      ))}
    </ol>
  );
}

/** Amendment history for a record (doctors and the owning patient). */
export function AmendmentHistoryModal({
  recordId,
  isOpen,
  onClose,
}: {
  recordId: string | null;
  isOpen: boolean;
  onClose: () => void;
}) {
  const query = useQuery({
    queryKey: ["record-amendments", recordId],
    queryFn: () => medicalApi.recordAmendments(recordId!),
    enabled: isOpen && !!recordId,
  });
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Amendment history"
      description="Every change to this record, with who made it and why."
      size="lg"
    >
      {query.isLoading && (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      )}
      {query.error && (
        <ErrorState
          message={query.error.message}
          onRetry={() => query.refetch()}
        />
      )}
      {query.data && <AmendmentList amendments={query.data} />}
    </Modal>
  );
}

/** Edit a record; the backend stores a snapshot and marks FINAL → AMENDED. */
export function AmendRecordModal({
  record,
  onClose,
}: {
  record: MedicalRecordDto | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [form, setForm] = useState(() => ({
    chiefComplaint: record?.chiefComplaint ?? "",
    diagnosis: record?.diagnosis ?? "",
    diagnosticData: record?.diagnosticData ?? "",
    treatments: record?.treatments ?? "",
    followUpNotes: record?.followUpNotes ?? "",
    followUpDate: record?.followUpDate?.slice(0, 10) ?? "",
  }));
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!record) return null;
  const set = (key: keyof typeof form, value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!record) return;
    if (!reason.trim()) {
      setError("Explain why this record is being changed.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await medicalApi.updateRecord(record.id, form, reason);
      await qc.invalidateQueries({
        predicate: (q) =>
          q.queryKey.some(
            (k) =>
              typeof k === "string" &&
              (k.includes("patient-history") || k.includes("record")),
          ),
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "Could not save the amendment.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      isOpen
      onClose={() => !busy && onClose()}
      title="Amend care record"
      description="The previous version is kept in the amendment history."
      size="lg"
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Diagnosis" required>
          <Input
            required
            value={form.diagnosis}
            onChange={(e) => set("diagnosis", e.target.value)}
          />
        </Field>
        <Field label="Main concern">
          <Textarea
            value={form.chiefComplaint}
            onChange={(e) => set("chiefComplaint", e.target.value)}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Findings">
            <Textarea
              value={form.diagnosticData}
              onChange={(e) => set("diagnosticData", e.target.value)}
            />
          </Field>
          <Field label="Care plan">
            <Textarea
              value={form.treatments}
              onChange={(e) => set("treatments", e.target.value)}
            />
          </Field>
          <Field label="Follow-up notes">
            <Textarea
              value={form.followUpNotes}
              onChange={(e) => set("followUpNotes", e.target.value)}
            />
          </Field>
          <Field label="Follow-up date">
            <Input
              type="date"
              value={form.followUpDate}
              onChange={(e) => set("followUpDate", e.target.value)}
            />
          </Field>
        </div>
        <Field
          label="Reason for amendment"
          required
          hint="Required. Shown in the record’s amendment history."
        >
          <Textarea
            required
            maxLength={1000}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Corrected dosage noted in care plan after lab review."
          />
        </Field>
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700"
          >
            {error}
          </p>
        )}
        <Button type="submit" className="w-full" loading={busy}>
          Save amendment
        </Button>
      </form>
    </Modal>
  );
}
