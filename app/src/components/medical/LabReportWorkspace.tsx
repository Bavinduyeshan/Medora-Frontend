"use client";
import { useId, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, FileText, Link2, Upload } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { useCurrentPatient } from "@/hooks/usePatientData";
import { useActiveWorkspace } from "@/hooks/useActiveWorkspace";
import { labFileProblem, medicalApi } from "@/lib/api/medical";
import { openSignedUrl } from "@/lib/download";
import { ApiError } from "@/lib/http";
import { PatientIdentifier } from "@/components/qr/PatientIdentifier";
import { PrescriptionPanel } from "@/components/medical/PrescriptionPanel";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Field, Input, Textarea } from "@/components/ui/Field";
import {
  PageHeader,
  EmptyState,
  ErrorState,
  Spinner,
} from "@/components/ui/Feedback";
import { cn, formatDateTime } from "@/lib/utils";
import type { LabReportDto } from "@/types/api";

function formatBytes(bytes?: number) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function ViewFileButton({ report }: { report: LabReportDto }) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="sm"
      variant="outline"
      loading={busy}
      icon={<ExternalLink className="h-4 w-4" />}
      onClick={async () => {
        setBusy(true);
        try {
          await openSignedUrl(() => medicalApi.labReportFileUrl(report.id));
        } catch (e) {
          toast.error(
            e instanceof ApiError && e.status === 403
              ? "You don’t have access to this file."
              : e instanceof Error
                ? e.message
                : "Could not open the file.",
          );
        } finally {
          setBusy(false);
        }
      }}
    >
      View file
    </Button>
  );
}

export function LabReportWorkspace({
  patientId: suppliedPatientId,
  recordId,
}: {
  patientId?: string;
  recordId?: string;
}) {
  const { user } = useAuth();
  const { data: patient } = useCurrentPatient();
  const workspace = useActiveWorkspace();
  const isDoctor = user?.role === "DOCTOR";
  // Doctors work from their selected affiliation; staff from their own facility.
  const tenantId = isDoctor
    ? workspace.ownerUserId === user?.id
      ? workspace.activeTenantId || ""
      : ""
    : user?.tenantId || "";
  const [identifiedPatientId, setIdentifiedPatientId] = useState("");
  const patientId = suppliedPatientId || patient?.id || identifiedPatientId;
  const readOnly = user?.role === "PATIENT";
  const fileInputId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"file" | "link">("file");
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [type, setType] = useState("Blood Test");
  const [url, setUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const qc = useQueryClient();
  const reports = useQuery({
    queryKey: ["lab-reports", user?.id, patientId],
    enabled: !!patientId,
    queryFn: () => medicalApi.patientLabReports(patientId!),
  });

  function chooseFile(next: File | null) {
    setError("");
    if (!next) {
      setFile(null);
      return;
    }
    const problem = labFileProblem(next);
    if (problem) {
      setFile(null);
      setError(problem);
      if (fileInput.current) fileInput.current.value = "";
      return;
    }
    setFile(next);
    if (!title) setTitle(next.name.replace(/\.[^.]+$/, ""));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!patientId || !tenantId) {
      setError("Identify a patient and select your facility first.");
      return;
    }
    if (mode === "link" && !/^https:\/\//i.test(url)) {
      setError("Use a secure HTTPS link to the hosted report.");
      return;
    }
    if (mode === "file" && !file) {
      setError("Choose the report file to upload.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "file" && file) {
        setProgress(0);
        await medicalApi.uploadLabReportFile(
          {
            file,
            patientId,
            recordId,
            reportType: type,
            testDate: date,
            notes: notes || undefined,
            title: title || undefined,
          },
          setProgress,
        );
      } else {
        await medicalApi.uploadLabReport({
          patientId,
          recordId,
          title,
          type,
          fileUrl: url,
          resultsSummary: notes,
          testDate: date,
        });
      }
      await qc.invalidateQueries({
        predicate: (q) =>
          q.queryKey.some(
            (k) => typeof k === "string" && k.includes("lab-reports"),
          ),
      });
      toast.success("Lab report added.");
      setTitle("");
      setUrl("");
      setNotes("");
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 413
          ? "Files must be 10 MB or smaller."
          : e instanceof ApiError && e.status === 415
            ? "Only PDF, PNG or JPEG files are accepted."
            : e instanceof Error
              ? e.message
              : "Could not add report.",
      );
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Diagnostics"
        title="Lab reports"
        description={
          readOnly
            ? "Your diagnostic results and original report documents."
            : "Upload results or link a document from your laboratory’s secure storage."
        }
      />
      {!readOnly && !suppliedPatientId && (
        <div className="max-w-2xl rounded-2xl border border-ink-100 bg-white p-5">
          <PatientIdentifier
            tenantId={tenantId}
            purpose="LAB_TEST"
            identifiedPatientId={identifiedPatientId}
            onIdentified={setIdentifiedPatientId}
          />
        </div>
      )}
      {reports.isLoading && <Spinner />}
      {reports.error && (
        <ErrorState
          message={reports.error.message}
          onRetry={() => reports.refetch()}
        />
      )}
      {patientId &&
        !reports.isLoading &&
        !reports.error &&
        !reports.data?.length && (
          <EmptyState icon={FileText} title="No lab reports yet" />
        )}
      <div className="grid gap-4 md:grid-cols-2">
        {reports.data?.map((report) => (
          <article
            key={report.id}
            className="min-w-0 space-y-3 rounded-2xl border border-ink-100 bg-white p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="min-w-0 text-lg font-semibold [overflow-wrap:anywhere]">
                {report.title}
              </h2>
              {report.flagged && <Badge tone="danger">Needs review</Badge>}
            </div>
            <p className="text-sm text-ink-500">
              {report.type} · {formatDateTime(report.reportedAt)}
            </p>
            {report.resultsSummary && (
              <p className="whitespace-pre-wrap text-sm leading-6 text-ink-600">
                {report.resultsSummary}
              </p>
            )}
            {report.hasFile ? (
              <div className="flex flex-wrap items-center gap-3">
                <ViewFileButton report={report} />
                <span className="min-w-0 truncate text-xs text-ink-500">
                  {[report.fileName, formatBytes(report.fileSizeBytes)]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </div>
            ) : (
              report.fileUrl &&
              /^https:\/\//i.test(report.fileUrl) && (
                <a
                  className="inline-flex text-sm font-medium text-brand-600"
                  href={report.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open original report ↗
                </a>
              )
            )}
          </article>
        ))}
      </div>
      {!readOnly && patientId && user?.role === "LAB_TECHNICIAN" && (
        <PrescriptionPanel patientId={patientId} />
      )}
      {!readOnly && patientId && (
        <form
          onSubmit={save}
          className="max-w-3xl space-y-5 rounded-2xl border border-ink-100 bg-white p-5 sm:p-6"
        >
          <h2 className="text-xl font-semibold">Add lab report</h2>
          <div
            role="group"
            aria-label="How to add the report"
            className="grid grid-cols-2 gap-2 rounded-xl bg-ink-50 p-1"
          >
            {(
              [
                ["file", "Upload file", Upload],
                ["link", "Link a hosted file", Link2],
              ] as const
            ).map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                aria-pressed={mode === value}
                onClick={() => {
                  setMode(value);
                  setError("");
                }}
                className={cn(
                  "flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 text-sm font-medium transition-colors",
                  mode === value
                    ? "bg-white text-brand-700 shadow-sm"
                    : "text-ink-600 hover:text-ink-900",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" /> {label}
              </button>
            ))}
          </div>
          {mode === "file" ? (
            <div className="space-y-2">
              <label
                htmlFor={fileInputId}
                className="block text-sm font-medium text-ink-700"
              >
                Report file{" "}
                <span className="text-brand-600" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                ref={fileInput}
                id={fileInputId}
                type="file"
                accept="application/pdf,image/png,image/jpeg,.pdf,.png,.jpg,.jpeg"
                onChange={(e) => chooseFile(e.target.files?.[0] ?? null)}
                aria-describedby={`${fileInputId}-hint`}
                className="block w-full min-w-0 text-sm text-ink-700 file:mr-4 file:h-11 file:rounded-lg file:border-0 file:bg-brand-50 file:px-4 file:font-medium file:text-brand-700 hover:file:bg-brand-100"
              />
              <p id={`${fileInputId}-hint`} className="text-xs text-ink-500">
                PDF, PNG or JPEG, up to 10 MB.
                {file && ` Selected: ${file.name} (${formatBytes(file.size)}).`}
              </p>
              {progress != null && (
                <div className="space-y-1">
                  <div
                    role="progressbar"
                    aria-label="Upload progress"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={progress}
                    className="h-2 overflow-hidden rounded-full bg-ink-100"
                  >
                    <div
                      className="h-full rounded-full bg-brand-600 transition-[width]"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <p className="text-xs text-ink-500">Uploading… {progress}%</p>
                </div>
              )}
            </div>
          ) : (
            <Field
              label="Secure document URL"
              required
              hint="Upload the document to your approved storage, then paste its HTTPS link."
            >
              <Input
                required
                type="url"
                placeholder="https://…"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
            </Field>
          )}
          <Field label="Report title" required={mode === "link"}>
            <Input
              required={mode === "link"}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={255}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Report type" required>
              <Input
                required
                value={type}
                onChange={(e) => setType(e.target.value)}
              />
            </Field>
            <Field label="Test date" required>
              <Input
                required
                type="date"
                max={new Date().toISOString().slice(0, 10)}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </Field>
          </div>
          <Field label="Results summary">
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>
          {error && (
            <p
              role="alert"
              className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700"
            >
              {error}
            </p>
          )}
          <Button
            type="submit"
            loading={busy}
            disabled={!tenantId}
            icon={mode === "file" ? <Upload className="h-4 w-4" /> : undefined}
          >
            {mode === "file" ? "Upload report" : "Save report"}
          </Button>
          {!tenantId && (
            <p className="text-sm text-amber-800">
              Choose your active facility before adding reports.
            </p>
          )}
        </form>
      )}
    </section>
  );
}
