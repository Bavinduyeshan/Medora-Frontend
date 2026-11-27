"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  HeartPulse,
  Phone,
  ShieldCheck,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { useCreatePatientProfile } from "@/hooks/usePatientData";
import { useQueryClient } from "@tanstack/react-query";
import { patientsApi } from "@/lib/api/patients";
import type { PatientDto } from "@/types/api";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { Card, CardContent } from "@/components/ui/Card";
import { ApiError } from "@/lib/http";
import type { BloodGroup, GenderType, PatientCreatePayload } from "@/types/api";
import { useAuth } from "@/context/AuthContext";

const BLOOD_GROUPS: BloodGroup[] = [
  "A_POSITIVE",
  "A_NEGATIVE",
  "B_POSITIVE",
  "B_NEGATIVE",
  "AB_POSITIVE",
  "AB_NEGATIVE",
  "O_POSITIVE",
  "O_NEGATIVE",
  "UNKNOWN",
];

type FormState = Omit<
  PatientCreatePayload,
  "userId" | "consentAccepted" | "consentVersion"
>;

export const CONSENT_VERSION = "2026-11";
export const NIC_PATTERN = /^([0-9]{9}[VvXx]|[0-9]{12})$/;

export function PatientOnboarding({
  initialData,
}: { initialData?: PatientDto } = {}) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const createProfile = useCreatePatientProfile();
  const [error, setError] = useState<string | null>(null);
  const [nicError, setNicError] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(
    initialData
      ? {
          firstName: initialData.firstName ?? "",
          lastName: initialData.lastName ?? "",
          dateOfBirth: initialData.dateOfBirth ?? "",
          gender: initialData.gender,
          bloodGroup: initialData.bloodGroup,
          nationalId: initialData.nationalId ?? "",
          email: initialData.email ?? "",
          phone: initialData.phone ?? "",
          emergencyContactName: initialData.emergencyContactName ?? "",
          emergencyContactPhone: initialData.emergencyContactPhone ?? "",
          address: initialData.address ?? "",
          city: initialData.city ?? "",
          province: initialData.province ?? "",
          allergies: initialData.allergies ?? "",
          chronicConditions: initialData.chronicConditions ?? "",
        }
      : {
          firstName: "",
          lastName: "",
          dateOfBirth: "",
          gender: "PREFER_NOT_TO_SAY" as GenderType,
          bloodGroup: "UNKNOWN",
          nationalId: "",
          email: user?.email || "",
          phone: "",
          emergencyContactName: "",
          emergencyContactPhone: "",
          address: "",
          city: "",
          province: "",
          allergies: "",
          chronicConditions: "",
        },
  );

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNicError(null);
    setConsentError(null);
    const nationalId = form.nationalId.trim();
    if (!NIC_PATTERN.test(nationalId)) {
      setNicError(
        "Enter a valid NIC: 9 digits followed by V or X (e.g. 951234567V), or the 12-digit new format.",
      );
      return;
    }
    if (!initialData && !consent) {
      setConsentError("Please read and accept the privacy notice to continue.");
      return;
    }
    try {
      if (initialData) {
        await patientsApi.update(initialData.id, { ...form, nationalId });
        await qc.invalidateQueries({ queryKey: ["patient"] });
      } else
        await createProfile.mutateAsync({
          ...form,
          nationalId,
          consentAccepted: true,
          consentVersion: CONSENT_VERSION,
        });
      toast.success(
        initialData
          ? "Profile updated."
          : "Profile created. Welcome to Medora!",
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setNicError(err.message || "This NIC is already registered.");
        return;
      }
      setError(
        err instanceof ApiError ? err.message : "Could not save your profile.",
      );
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
        <div className="overflow-hidden rounded-3xl bg-[#142f50] p-7 text-white shadow-sm">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/16 backdrop-blur">
            <HeartPulse className="h-7 w-7" />
          </div>
          <h1 className="mt-8 text-3xl font-semibold leading-tight tracking-tight">
            {initialData
              ? "Your health profile"
              : "Complete your health profile"}
          </h1>
          <p className="mt-4 text-sm leading-7 text-white/80">
            Add the details care teams need to identify you, contact you, and
            understand important health context.
          </p>
          <div className="mt-8 space-y-3">
            {[
              ["Identity", "Name, birthday, national ID"],
              ["Contacts", "Phone and emergency contact"],
              ["Health notes", "Allergies and conditions"],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-2xl border border-white/12 bg-white/12 p-4 backdrop-blur"
              >
                <p className="text-xs font-bold text-white/60">{label}</p>
                <p className="mt-1 text-sm font-semibold text-white">{value}</p>
              </div>
            ))}
          </div>
        </div>

        <Card className="border-brand-100/80">
          <CardContent className="p-5 sm:p-7">
            <form onSubmit={onSubmit} className="space-y-6">
              <SectionTitle icon={UserRound} title="Personal details" />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="First name" required>
                  <Input
                    required
                    value={form.firstName}
                    onChange={(e) => set("firstName", e.target.value)}
                  />
                </Field>
                <Field label="Last name" required>
                  <Input
                    required
                    value={form.lastName}
                    onChange={(e) => set("lastName", e.target.value)}
                  />
                </Field>
                <Field label="Date of birth" required>
                  <Input
                    type="date"
                    required
                    value={form.dateOfBirth}
                    onChange={(e) => set("dateOfBirth", e.target.value)}
                  />
                </Field>
                <Field label="Gender" required>
                  <Select
                    value={form.gender}
                    onChange={(e) =>
                      set("gender", e.target.value as GenderType)
                    }
                  >
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="OTHER">Other</option>
                    <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                  </Select>
                </Field>
                <Field label="Blood group" required>
                  <Select
                    value={form.bloodGroup}
                    onChange={(e) =>
                      set("bloodGroup", e.target.value as BloodGroup)
                    }
                  >
                    {BLOOD_GROUPS.map((b) => (
                      <option key={b} value={b}>
                        {b.replace("_", " ")}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field
                  label="National ID (NIC)"
                  required
                  hint="Old format 951234567V or new 12-digit format."
                  error={nicError ?? undefined}
                >
                  <Input
                    required
                    value={form.nationalId}
                    onChange={(e) => {
                      set("nationalId", e.target.value);
                      setNicError(null);
                    }}
                    onBlur={() =>
                      form.nationalId &&
                      !NIC_PATTERN.test(form.nationalId.trim()) &&
                      setNicError(
                        "Enter 9 digits followed by V or X, or 12 digits.",
                      )
                    }
                    inputMode="text"
                    autoComplete="off"
                    maxLength={12}
                    placeholder="951234567V"
                  />
                </Field>
              </div>

              <SectionTitle icon={Phone} title="Contact details" />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Email" required>
                  <Input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => set("email", e.target.value)}
                  />
                </Field>
                <Field label="Phone" required>
                  <Input
                    required
                    value={form.phone}
                    onChange={(e) => set("phone", e.target.value)}
                    placeholder="+94771234567"
                  />
                </Field>
                <Field label="Emergency contact name" required>
                  <Input
                    required
                    value={form.emergencyContactName}
                    onChange={(e) =>
                      set("emergencyContactName", e.target.value)
                    }
                  />
                </Field>
                <Field label="Emergency contact phone" required>
                  <Input
                    required
                    value={form.emergencyContactPhone}
                    onChange={(e) =>
                      set("emergencyContactPhone", e.target.value)
                    }
                  />
                </Field>
              </div>

              <SectionTitle
                icon={ShieldCheck}
                title="Address and health notes"
              />
              <Field label="Address" required>
                <Input
                  required
                  value={form.address}
                  onChange={(e) => set("address", e.target.value)}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="City" required>
                  <Input
                    required
                    value={form.city}
                    onChange={(e) => set("city", e.target.value)}
                  />
                </Field>
                <Field label="Province" required>
                  <Input
                    required
                    value={form.province}
                    onChange={(e) => set("province", e.target.value)}
                  />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Known allergies" hint="Optional">
                  <Textarea
                    value={form.allergies}
                    onChange={(e) => set("allergies", e.target.value)}
                    placeholder="Penicillin, Peanuts"
                  />
                </Field>
                <Field label="Chronic conditions" hint="Optional">
                  <Textarea
                    value={form.chronicConditions}
                    onChange={(e) => set("chronicConditions", e.target.value)}
                    placeholder="Asthma, Type 2 Diabetes"
                  />
                </Field>
              </div>

              {!initialData && (
                <div className="space-y-2 rounded-2xl border border-brand-100 bg-brand-50/50 p-4">
                  <label className="flex items-start gap-3 text-sm leading-6 text-ink-700">
                    <input
                      type="checkbox"
                      className="mt-1 h-5 w-5 shrink-0 rounded border-ink-300"
                      checked={consent}
                      aria-describedby="consent-help"
                      aria-invalid={!!consentError || undefined}
                      onChange={(e) => {
                        setConsent(e.target.checked);
                        setConsentError(null);
                      }}
                    />
                    <span>
                      I agree that Medora may store my health profile and share
                      it with doctors and facilities involved in my care, as
                      described in the Medora privacy notice (version{" "}
                      {CONSENT_VERSION}).
                    </span>
                  </label>
                  <p id="consent-help" className="pl-8 text-xs text-ink-500">
                    You decide separately what your public emergency card shows.
                    You can change that at any time.
                  </p>
                  {consentError && (
                    <p
                      role="alert"
                      className="pl-8 text-xs font-medium text-rose-600"
                    >
                      {consentError}
                    </p>
                  )}
                </div>
              )}

              {error && (
                <p
                  role="alert"
                  className="rounded-2xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-600"
                >
                  {error}
                </p>
              )}

              <Button
                type="submit"
                size="lg"
                className="w-full"
                loading={createProfile.isPending}
              >
                Save and continue
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function SectionTitle({
  icon: Icon,
  title,
}: {
  icon: LucideIcon;
  title: string;
}) {
  return (
    <div className="flex items-center gap-3 border-b border-ink-100 pb-3">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
        <Icon className="h-4 w-4" />
      </div>
      <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-900">
        {title}
      </h2>
    </div>
  );
}
