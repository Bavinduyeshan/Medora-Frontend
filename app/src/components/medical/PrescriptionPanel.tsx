"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Pill } from "lucide-react";
import { toast } from "sonner";
import { medicalApi } from "@/lib/api/medical";
import { ApiError } from "@/lib/http";
import { useAuth } from "@/context/AuthContext";
import { formatDate, formatDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/Feedback";

/** Roles that may attempt dispensing; the server makes the final decision (§6.3). */
const DISPENSE_ROLES = ["ADMIN", "DOCTOR", "LAB_TECHNICIAN"];

/** A patient's prescriptions for clinicians/staff, with dispensing. */
export function PrescriptionPanel({
  patientId,
  doctorId,
  enabled = true,
}: {
  patientId: string;
  /** Current doctor's profile id: only their own prescriptions show "Dispense". */
  doctorId?: string;
  enabled?: boolean;
}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [denied, setDenied] = useState<Set<string>>(new Set());
  const query = useQuery({
    queryKey: ["patient-prescriptions", patientId, "clinical"],
    queryFn: () => medicalApi.patientPrescriptions(patientId),
    enabled: enabled && !!patientId,
  });
  const canTry = !!user && DISPENSE_ROLES.includes(user.role);

  async function dispense(id: string) {
    setBusyId(id);
    try {
      await medicalApi.dispensePrescription(id);
      toast.success("Prescription marked as dispensed.");
      await qc.invalidateQueries({ queryKey: ["patient-prescriptions"] });
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) {
        setDenied((s) => new Set(s).add(id));
        toast.error(
          "You can’t dispense this prescription. Only the prescribing doctor or a pharmacy/lab team member at the issuing facility can.",
        );
      } else
        toast.error(e instanceof Error ? e.message : "Could not dispense.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Card>
      <div className="flex items-center gap-2 border-b border-ink-100 px-6 py-5">
        <Pill className="h-4 w-4 text-brand-600" aria-hidden="true" />
        <h2 className="text-base font-semibold text-ink-950">Prescriptions</h2>
      </div>
      <CardContent>
        {query.isLoading && (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        )}
        {query.error && (
          <ErrorState
            message={query.error.message}
            onRetry={() => query.refetch()}
          />
        )}
        {query.data && !query.data.length && (
          <EmptyState icon={Pill} title="No prescriptions" />
        )}
        <div className="space-y-3">
          {query.data?.map((p) => {
            const dispensed =
              p.isDispensed || p.items.every((i) => i.dispensed);
            const ownOrStaff =
              user?.role !== "DOCTOR" ||
              !p.doctorId ||
              !doctorId ||
              p.doctorId === doctorId;
            return (
              <div key={p.id} className="rounded-xl border border-ink-100 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-ink-500">
                    Issued {formatDate(p.createdAt)}
                  </p>
                  {dispensed ? (
                    <Badge tone="success">
                      Dispensed
                      {p.dispensedAt
                        ? ` · ${formatDateTime(p.dispensedAt)}`
                        : ""}
                    </Badge>
                  ) : (
                    <Badge tone="neutral">Not dispensed</Badge>
                  )}
                </div>
                <ul className="mt-2 space-y-1 text-sm">
                  {p.items.map((item) => (
                    <li key={item.id}>
                      <span className="font-semibold text-ink-900">
                        {item.medicineName}
                      </span>{" "}
                      <span className="text-ink-500">
                        {item.dosage} · {item.frequency} · {item.duration}
                      </span>
                    </li>
                  ))}
                </ul>
                {!dispensed && canTry && ownOrStaff && !denied.has(p.id) && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-3"
                    loading={busyId === p.id}
                    icon={<CheckCircle2 className="h-4 w-4" />}
                    onClick={() => dispense(p.id)}
                  >
                    Mark dispensed
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
