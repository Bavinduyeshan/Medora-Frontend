"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { IdCard } from "lucide-react";
import { useCurrentPatient } from "@/hooks/usePatientData";
import { patientsApi } from "@/lib/api/patients";
import {
  EmergencyContacts,
  useEmergencyContacts,
} from "@/components/emergency/EmergencyContacts";
import { EmergencySettingsForm } from "@/components/emergency/EmergencySettingsForm";
import { EMPTY_SETTINGS } from "@/components/emergency/preview";
import { ErrorState, PageHeader, Spinner } from "@/components/ui/Feedback";

export default function EmergencyInfoPage() {
  const { data: patient } = useCurrentPatient();
  const settings = useQuery({
    queryKey: ["emergency-settings", patient?.id],
    queryFn: () => patientsApi.emergencySettings(patient!.id),
    enabled: !!patient?.id,
  });
  const contacts = useEmergencyContacts(patient?.id);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Emergency"
        title="Emergency information"
        description="Choose who responders can call and what your emergency card shows when it’s scanned."
        actions={
          <Link
            href="/patient/emergency-card"
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-ink-200 bg-white px-4 text-sm font-medium text-ink-800 hover:border-brand-200 hover:bg-brand-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2"
          >
            <IdCard className="h-4 w-4" aria-hidden="true" /> View my card
          </Link>
        }
      />
      {patient && <EmergencyContacts patientId={patient.id} />}
      {settings.isLoading && (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      )}
      {settings.error && (
        <ErrorState
          message={settings.error.message}
          onRetry={() => settings.refetch()}
        />
      )}
      {patient && settings.data && (
        <EmergencySettingsForm
          key={JSON.stringify(settings.data)}
          patient={patient}
          initial={{ ...EMPTY_SETTINGS, ...settings.data }}
          contacts={contacts.data ?? []}
        />
      )}
    </div>
  );
}
