import type {
  EmergencyContactDto,
  EmergencySettingsDto,
  PatientDto,
  PublicEmergencyProfile,
} from "@/types/api";
import { ageFromDob } from "@/lib/utils";

export const DEFAULT_CONSENTED: Partial<EmergencySettingsDto> = {
  showFullName: true,
  showPhoto: true,
  showAge: true,
  showBloodGroup: true,
  showAllergies: true,
  showConditions: true,
  showMedications: true,
  showContacts: true,
  showContactAddress: false,
  showNicLast4: false,
  showCity: false,
};

export const EMPTY_SETTINGS: EmergencySettingsDto = {
  consentGiven: false,
  consentGivenAt: null,
  consentVersion: null,
  showFullName: false,
  showPhoto: false,
  showAge: false,
  showBloodGroup: false,
  showAllergies: false,
  showConditions: false,
  showMedications: false,
  showContacts: false,
  showContactAddress: false,
  showNicLast4: false,
  showCity: false,
  criticalMedications: "",
  emergencyNotes: "",
  organDonor: false,
};

/**
 * Mirror of the server's public projection (v2 §5.5) so the patient can see
 * exactly what a stranger scanning the card would see.
 */
export function buildPreview(
  patient: PatientDto,
  settings: EmergencySettingsDto,
  contacts: EmergencyContactDto[],
): PublicEmergencyProfile {
  if (!settings.consentGiven)
    return {
      status: "ACTIVE",
      consentGiven: false,
      ambulanceNumber: "1990",
      issuer: "Medora",
    };
  const last = patient.lastName?.trim() ?? "";
  return {
    status: "ACTIVE",
    consentGiven: true,
    displayName: settings.showFullName
      ? [patient.firstName, patient.lastName].filter(Boolean).join(" ")
      : `${patient.firstName}${last ? ` ${last[0]}.` : ""}`,
    photoUrl: settings.showPhoto ? (patient.photoUrl ?? null) : null,
    age: settings.showAge ? ageFromDob(patient.dateOfBirth) : null,
    bloodGroup:
      settings.showBloodGroup && patient.bloodGroup !== "UNKNOWN"
        ? patient.bloodGroup
        : null,
    allergies: settings.showAllergies ? (patient.allergies ?? "") : null,
    conditions: settings.showConditions
      ? (patient.chronicConditions ?? null)
      : null,
    criticalMedications: settings.showMedications
      ? (settings.criticalMedications ?? null)
      : null,
    emergencyNotes: settings.emergencyNotes || null,
    organDonor: settings.organDonor ?? null,
    city: settings.showCity ? (patient.city ?? null) : null,
    nicLast4: settings.showNicLast4
      ? (patient.nationalId?.slice(-4) ?? null)
      : null,
    contacts: settings.showContacts
      ? contacts.map((c) => ({
          name: c.name,
          relationship: c.relationship,
          phone: c.phone,
          altPhone: c.altPhone,
          address: settings.showContactAddress ? c.address : null,
        }))
      : null,
    ambulanceNumber: "1990",
    issuer: "Medora",
  };
}
