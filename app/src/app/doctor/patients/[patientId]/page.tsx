"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  FilePlus,
  FileText,
  Stethoscope,
  Building2,
  AlertCircle,
  HeartPulse,
  History,
  PencilLine,
  ShieldAlert,
} from "lucide-react";
import { patientsApi } from "@/lib/api/patients";
import { useCurrentDoctor, useFullPatientHistory } from "@/hooks/useDoctorData";
import {
  BreakGlassModal,
  isCareRelationshipError,
} from "@/components/medical/BreakGlassModal";
import {
  AmendmentHistoryModal,
  AmendRecordModal,
} from "@/components/medical/RecordAmendments";
import { PrescriptionPanel } from "@/components/medical/PrescriptionPanel";
import type { MedicalRecordDto } from "@/types/api";
import { useActiveWorkspace } from "@/hooks/useActiveWorkspace";
import { LabReportWorkspace } from '@/components/medical/LabReportWorkspace';
import { NewDiagnosisModal } from "@/components/doctor/NewDiagnosisModal";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Spinner, ErrorState, EmptyState } from "@/components/ui/Feedback";
import {
  ageFromDob,
  formatBloodGroup,
  formatDate,
  fullName,
} from "@/lib/utils";
import { ApiError } from "@/lib/http";

export default function DoctorPatientPage({
  params,
}: {
  params: Promise<{ patientId: string }>;
}) {
  const { patientId } = use(params);
  const { activeTenantId } = useActiveWorkspace();
  const { data: doctor } = useCurrentDoctor();
  const qc = useQueryClient();
  const [newRecordOpen, setNewRecordOpen] = useState(false);
  const [breakGlassOpen, setBreakGlassOpen] = useState(false);
  const [amending, setAmending] = useState<MedicalRecordDto | null>(null);
  const [historyFor, setHistoryFor] = useState<string | null>(null);

  const {
    data: patient,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["patient-lookup", patientId],
    queryFn: () => patientsApi.getById(patientId),
  });
  const {
    data: history,
    isLoading: historyLoading,
    error: historyError,
    refetch: refetchHistory,
  } = useFullPatientHistory(patientId);
  const noCareRelationship = isCareRelationshipError(historyError);
  const refreshClinical = () =>
    qc.invalidateQueries({
      predicate: (q) => q.queryKey.some((k) => k === patientId),
    });

  if (isLoading)
    return (
      <div className="flex justify-center py-20">
        <Spinner />
      </div>
    );
  if (isCareRelationshipError(error))
    return (
      <div className="space-y-4">
        <div
          role="alert"
          className="flex flex-col gap-4 rounded-2xl border-2 border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-sm leading-6 text-amber-900">
            {(error as ApiError).message ||
              "No care relationship with this patient."}{" "}
            Scan their card at your facility, or request emergency access.
          </p>
          <Button
            variant="danger"
            className="shrink-0"
            icon={<ShieldAlert className="h-4 w-4" />}
            onClick={() => setBreakGlassOpen(true)}
          >
            Emergency access
          </Button>
        </div>
        <BreakGlassModal
          isOpen={breakGlassOpen}
          onClose={() => setBreakGlassOpen(false)}
          patientId={patientId}
          tenantId={activeTenantId}
          onGranted={() => {
            void refetch();
            void refreshClinical();
          }}
        />
      </div>
    );
  if (error || !patient)
    return (
      <ErrorState
        message={
          error instanceof ApiError ? error.message : "Patient not found."
        }
        onRetry={() => refetch()}
      />
    );

  return (
    <div className="space-y-6">
      <Link
        href="/doctor"
        className="inline-flex items-center gap-1.5 text-sm font-bold text-ink-500 hover:text-brand-700"
      >
        <ArrowLeft className="h-4 w-4" /> Back to dashboard
      </Link>

      <div className="overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#0b5fff_0%,#0ea5e9_58%,#ffffff_160%)] p-6 text-white shadow-sm">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/16 backdrop-blur">
              <HeartPulse className="h-7 w-7" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-white/70">
                Patient overview
              </p>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight">
                {fullName(patient.firstName, patient.lastName)}
              </h1>
              <p className="mt-2 text-sm font-semibold text-white/78">
                {ageFromDob(patient.dateOfBirth)} yrs -{" "}
                {patient.gender?.replace("_", " ")} - Blood group{" "}
                {formatBloodGroup(patient.bloodGroup)}
              </p>
              {patient.allergies && (
                <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-amber-300/20 px-3 py-1 text-xs font-semibold text-amber-50">
                  <AlertCircle className="h-3.5 w-3.5" /> Allergies:{" "}
                  {patient.allergies}
                </p>
              )}
            </div>
          </div>
          <Button
            icon={<FilePlus className="h-4 w-4" />}
            onClick={() => setNewRecordOpen(true)}
            disabled={!activeTenantId}
            className="bg-white text-brand-700 hover:bg-brand-50"
          >
            Add Care Note
          </Button>
        </div>
      </div>

      {!activeTenantId && (
        <div className="rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-700">
          Choose a facility from your dashboard before adding a new care note.
        </div>
      )}

      {noCareRelationship && (
        <div
          role="alert"
          className="flex flex-col gap-4 rounded-2xl border-2 border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <p className="font-semibold text-amber-900">No care relationship with this patient</p>
              <p className="mt-1 text-sm leading-6 text-amber-800">
                Scan their Medora card at your facility to open their records. In an
                emergency, you can request time-limited access with a reason.
              </p>
            </div>
          </div>
          <Button
            variant="danger"
            className="shrink-0"
            icon={<ShieldAlert className="h-4 w-4" />}
            onClick={() => setBreakGlassOpen(true)}
          >
            Emergency access
          </Button>
        </div>
      )}

      <Card className="border-brand-100/70">
        <div className="flex items-center gap-2 border-b border-ink-100 px-6 py-5">
          <FileText className="h-4 w-4 text-brand-600" />
          <h3 className="text-base font-semibold text-ink-950">Care history</h3>
        </div>
        <CardContent>
          {historyError && !noCareRelationship && (
            <ErrorState message={historyError.message} onRetry={() => refetchHistory()} />
          )}
          {historyLoading && (
            <div className="flex justify-center py-10">
              <Spinner />
            </div>
          )}
          {!historyLoading && !historyError && (!history || history.length === 0) && (
            <EmptyState
              title="No prior records"
              description="This will be the patient's first record in Medora."
            />
          )}
          <div className="space-y-3">
            {history?.map((r) => (
              <div
                key={r.id}
                className="rounded-2xl border border-brand-100/70 p-4 transition-all hover:shadow-sm hover:border-brand-200 hover:bg-brand-50/25"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-ink-950">
                    {r.diagnosis}
                  </p>
                  <Badge tone={r.status === "FINAL" ? "success" : "neutral"}>
                    {r.status}
                  </Badge>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-ink-500">
                  <span className="flex items-center gap-1.5">
                    <Stethoscope className="h-3.5 w-3.5 text-brand-600" />{" "}
                    {r.doctorName || r.doctorId}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5 text-brand-600" />{" "}
                    {r.tenantName || r.tenantId}
                  </span>
                  <span>{formatDate(r.createdAt)}</span>
                </div>
                {r.chiefComplaint && (
                  <p className="mt-2 text-xs text-ink-500">
                    Concern: {r.chiefComplaint}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  {doctor && r.doctorId === doctor.id && (
                    <Button
                      size="sm"
                      variant="outline"
                      icon={<PencilLine className="h-3.5 w-3.5" />}
                      disabled={!activeTenantId}
                      onClick={() => setAmending(r)}
                    >
                      Amend
                    </Button>
                  )}
                  {r.status === "AMENDED" && (
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<History className="h-3.5 w-3.5" />}
                      onClick={() => setHistoryFor(r.id)}
                    >
                      Amendment history
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {!noCareRelationship && (
        <>
          <PrescriptionPanel patientId={patientId} doctorId={doctor?.id} />
          <LabReportWorkspace patientId={patientId} />
        </>
      )}
      <BreakGlassModal
        isOpen={breakGlassOpen}
        onClose={() => setBreakGlassOpen(false)}
        patientId={patientId}
        tenantId={activeTenantId}
        onGranted={refreshClinical}
      />
      {amending && (
        <AmendRecordModal
          key={amending.id}
          record={amending}
          onClose={() => setAmending(null)}
        />
      )}
      <AmendmentHistoryModal
        recordId={historyFor}
        isOpen={!!historyFor}
        onClose={() => setHistoryFor(null)}
      />
      <NewDiagnosisModal
        isOpen={newRecordOpen}
        onClose={() => setNewRecordOpen(false)}
        patientId={patientId}
        patientName={fullName(patient.firstName, patient.lastName)}
      />
    </div>
  );
}
