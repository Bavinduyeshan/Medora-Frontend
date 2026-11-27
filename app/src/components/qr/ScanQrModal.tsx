"use client";

import { useId, useState } from "react";
import { toast } from "sonner";
import { Modal } from "@/components/ui/Modal";
import { PatientIdentifier } from "./PatientIdentifier";

const PURPOSES = [
  "DIAGNOSIS",
  "CONSULTATION",
  "ADMISSION",
  "LAB_TEST",
  "PHARMACY",
];

export function ScanQrModal({
  isOpen,
  onClose,
  tenantId,
  onScanned,
}: {
  isOpen: boolean;
  onClose: () => void;
  tenantId: string | null;
  onScanned: (patientId: string) => void;
}) {
  const purposeId = useId();
  const [purpose, setPurpose] = useState("DIAGNOSIS");

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Identify a patient"
      description="Scan the patient’s Medora card with your camera, or type the code printed on it. The scan is recorded against your active facility."
    >
      <div className="space-y-5">
        <div className="space-y-2">
          <label
            htmlFor={purposeId}
            className="block text-sm font-medium text-ink-700"
          >
            Purpose of scan{" "}
            <span className="text-brand-600" aria-hidden="true">
              *
            </span>
          </label>
          <select
            id={purposeId}
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            className="h-12 w-full rounded-xl border border-ink-200/80 bg-white px-4 text-base focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15"
          >
            {PURPOSES.map((p) => (
              <option key={p} value={p}>
                {p.replace("_", " ")}
              </option>
            ))}
          </select>
        </div>
        <PatientIdentifier
          tenantId={tenantId}
          purpose={purpose}
          autoFocus
          onIdentified={(patientId) => {
            toast.success("Patient identified.");
            onScanned(patientId);
            onClose();
          }}
        />
      </div>
    </Modal>
  );
}
