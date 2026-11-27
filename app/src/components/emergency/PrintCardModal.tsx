"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Printer } from "lucide-react";
import { toast } from "sonner";
import { useState } from "react";
import { patientsApi } from "@/lib/api/patients";
import { ApiError } from "@/lib/http";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { ErrorState, Spinner } from "@/components/ui/Feedback";
import type { CardPrintStatus } from "@/types/api";
import { PatientIdentifier } from "@/components/qr/PatientIdentifier";
import {
  EmergencyCardFaces,
  EmergencyCardPrintSheet,
} from "./EmergencyCardFaces";
import { faceDataFromPrint, PRINT_STATUS_LABEL } from "./cardData";

/** Reception / admin: preview and print a patient's CR80 emergency card. */
export function PrintCardModal({
  patientId: givenPatientId,
  identifyAtTenantId,
  isOpen,
  onClose,
}: {
  /** Known patient (admin queue). */
  patientId?: string | null;
  /** Reception: identify the patient by scanning their card at this facility first. */
  identifyAtTenantId?: string | null;
  isOpen: boolean;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [identified, setIdentified] = useState<string | null>(null);
  const patientId = givenPatientId || identified;
  const close = () => {
    setIdentified(null);
    onClose();
  };
  const [saving, setSaving] = useState<CardPrintStatus | null>(null);
  const print = useQuery({
    queryKey: ["card-print-data", patientId],
    queryFn: () => patientsApi.cardPrintData(patientId!),
    enabled: isOpen && !!patientId,
    staleTime: 0,
    gcTime: 0,
  });

  async function setStatus(status: CardPrintStatus) {
    if (!print.data) return;
    setSaving(status);
    try {
      await patientsApi.updatePrintStatus(print.data.card.cardId, status);
      toast.success(
        `Card marked as ${PRINT_STATUS_LABEL[status].toLowerCase()}.`,
      );
      await Promise.all([
        print.refetch(),
        qc.invalidateQueries({ queryKey: ["print-queue"] }),
      ]);
    } catch (e) {
      toast.error(
        e instanceof ApiError ? e.message : "Could not update print status.",
      );
    } finally {
      setSaving(null);
    }
  }

  const forbidden =
    print.error instanceof ApiError && print.error.status === 403;
  const card = print.data?.card;

  return (
    <Modal
      isOpen={isOpen}
      onClose={close}
      size="xl"
      title="Print emergency card"
      description="Print on a CR80 card printer at 100% (actual size) with no margins. The front and back print as two pages."
      footer={
        print.data ? (
          <div className="flex w-full flex-wrap items-center justify-end gap-2">
            <Button
              variant="outline"
              loading={saving === "PRINTED"}
              disabled={!!saving || card?.printStatus === "PRINTED"}
              icon={<CheckCircle2 className="h-4 w-4" />}
              onClick={() => setStatus("PRINTED")}
            >
              Mark as printed
            </Button>
            <Button
              icon={<Printer className="h-4 w-4" />}
              disabled={card?.status !== "ACTIVE"}
              onClick={() => window.print()}
            >
              Print card
            </Button>
          </div>
        ) : undefined
      }
    >
      {!patientId && identifyAtTenantId !== undefined && (
        <PatientIdentifier
          tenantId={identifyAtTenantId}
          purpose="ADMISSION"
          autoFocus
          onIdentified={setIdentified}
        />
      )}
      {print.isLoading && (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      )}
      {print.error && (
        <ErrorState
          message={
            forbidden
              ? "Scan this patient’s card at your facility first. Cards can be printed for 24 hours after a scan."
              : print.error.message
          }
          onRetry={forbidden ? undefined : () => print.refetch()}
        />
      )}
      {print.data && card && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold text-ink-900">
              {print.data.fullName}
            </span>
            <Badge tone={card.status === "ACTIVE" ? "success" : "danger"}>
              {card.status}
            </Badge>
            <Badge tone="info">
              {PRINT_STATUS_LABEL[card.printStatus] ?? card.printStatus}
            </Badge>
          </div>
          <EmergencyCardFaces
            data={faceDataFromPrint(print.data)}
            invalidLabel={card.status !== "ACTIVE" ? card.status : undefined}
          />
          {card.status === "ACTIVE" && (
            <EmergencyCardPrintSheet data={faceDataFromPrint(print.data)} />
          )}
        </div>
      )}
    </Modal>
  );
}
