"use client";
import { useCurrentPatient } from "@/hooks/usePatientData";
import { PatientOnboarding } from "@/components/patient/PatientOnboarding";
import { ProfilePhoto } from "@/components/patient/ProfilePhoto";

export default function ProfilePage() {
  const { data } = useCurrentPatient();
  if (!data) return null;
  return (
    <div className="space-y-2">
      <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
        <ProfilePhoto patient={data} />
      </div>
      <PatientOnboarding key={data.id} initialData={data} />
    </div>
  );
}
