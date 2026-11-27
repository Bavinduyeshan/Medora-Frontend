"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Eye, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { patientsApi } from "@/lib/api/patients";
import { ApiError } from "@/lib/http";
import { formatDateTime } from "@/lib/utils";
import { CONSENT_VERSION } from "@/components/patient/PatientOnboarding";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Field, Textarea } from "@/components/ui/Field";
import type {
  EmergencyContactDto,
  EmergencySettingsDto,
  PatientDto,
} from "@/types/api";
import { EmergencyProfileView } from "./EmergencyProfileView";
import { buildPreview, DEFAULT_CONSENTED } from "./preview";

type Flag = keyof Pick<
  EmergencySettingsDto,
  | "showFullName"
  | "showPhoto"
  | "showAge"
  | "showCity"
  | "showNicLast4"
  | "showBloodGroup"
  | "showAllergies"
  | "showConditions"
  | "showMedications"
  | "showContacts"
  | "showContactAddress"
>;

const GROUPS: {
  title: string;
  items: { key: Flag; label: string; hint: string }[];
}[] = [
  {
    title: "Medical details",
    items: [
      {
        key: "showAllergies",
        label: "Allergies",
        hint: "Helps avoid a dangerous reaction.",
      },
      {
        key: "showBloodGroup",
        label: "Blood group",
        hint: "Useful if you need a transfusion.",
      },
      {
        key: "showConditions",
        label: "Medical conditions",
        hint: "e.g. diabetes, epilepsy, asthma.",
      },
      {
        key: "showMedications",
        label: "Critical medications",
        hint: "Medicines responders must know about.",
      },
    ],
  },
  {
    title: "Who you are",
    items: [
      {
        key: "showFullName",
        label: "Full name",
        hint: "Otherwise only your first name and last initial.",
      },
      {
        key: "showPhoto",
        label: "Photo",
        hint: "Helps confirm the card is yours.",
      },
      {
        key: "showAge",
        label: "Age",
        hint: "Your age, not your date of birth.",
      },
      { key: "showCity", label: "City", hint: "Off by default." },
      {
        key: "showNicLast4",
        label: "Last 4 digits of your NIC",
        hint: "Off by default.",
      },
    ],
  },
  {
    title: "Contacts",
    items: [
      {
        key: "showContacts",
        label: "Emergency contacts",
        hint: "Name, relationship and phone, with tap-to-call.",
      },
      {
        key: "showContactAddress",
        label: "Contacts’ addresses",
        hint: "Off by default.",
      },
    ],
  },
];

export function EmergencySettingsForm({
  patient,
  initial,
  contacts,
}: {
  patient: PatientDto;
  initial: EmergencySettingsDto;
  contacts: EmergencyContactDto[];
}) {
  const qc = useQueryClient();
  const [settings, setSettings] = useState<EmergencySettingsDto>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dirty = JSON.stringify(settings) !== JSON.stringify(initial);
  const set = <K extends keyof EmergencySettingsDto>(
    k: K,
    v: EmergencySettingsDto[K],
  ) => setSettings((s) => ({ ...s, [k]: v }));

  function toggleConsent(on: boolean) {
    setSettings((s) => {
      const anyShown = GROUPS.some((g) => g.items.some((i) => s[i.key]));
      return on && !anyShown
        ? { ...s, ...DEFAULT_CONSENTED, consentGiven: true }
        : { ...s, consentGiven: on };
    });
  }

  async function save() {
    setBusy(true);
    setError("");
    try {
      const saved = await patientsApi.updateEmergencySettings(patient.id, {
        ...settings,
        consentVersion: CONSENT_VERSION,
        criticalMedications: settings.criticalMedications?.trim() || null,
        emergencyNotes: settings.emergencyNotes?.trim() || null,
      });
      qc.setQueryData(["emergency-settings", patient.id], saved);
      toast.success(
        settings.consentGiven
          ? "Emergency details saved."
          : "Your emergency page now shows no details.",
      );
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : "Could not save your settings.",
      );
    } finally {
      setBusy(false);
    }
  }

  const preview = buildPreview(patient, settings, contacts);

  return (
    <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr] xl:items-start">
      <Card>
        <CardContent className="space-y-6">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-ink-950">
              <ShieldCheck
                className="h-5 w-5 text-brand-600"
                aria-hidden="true"
              />{" "}
              What your card shows
            </h2>
            <div className="mt-3 space-y-2 text-sm leading-6 text-ink-600">
              <p>
                Your Medora card has a QR code. <strong>Anyone</strong> who
                scans it — a paramedic, a nurse, or a stranger who finds you —
                sees a simple emergency page, without logging in.
              </p>
              <p>
                Only the details you switch on below are shown. Your medical
                records, NIC number and date of birth are never shown. Each time
                the page is viewed, we let you know.
              </p>
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-4 rounded-2xl border-2 border-ink-200 p-4 has-[:checked]:border-emerald-500 has-[:checked]:bg-emerald-50/60">
            <input
              type="checkbox"
              role="switch"
              aria-checked={settings.consentGiven}
              className="mt-1 h-6 w-6 shrink-0 accent-emerald-600"
              checked={settings.consentGiven}
              onChange={(e) => toggleConsent(e.target.checked)}
            />
            <span>
              <span className="block font-semibold text-ink-950">
                Share emergency details when my card is scanned
              </span>
              <span className="mt-1 block text-sm text-ink-600">
                {settings.consentGiven
                  ? initial.consentGivenAt
                    ? `You agreed on ${formatDateTime(initial.consentGivenAt)}. Switch off at any time.`
                    : "Save to confirm your consent."
                  : "Off: the page only says you carry a Medora card and to call 1990."}
              </span>
            </span>
          </label>

          <fieldset
            disabled={!settings.consentGiven}
            className="space-y-5 disabled:opacity-50"
          >
            {GROUPS.map((group) => (
              <fieldset key={group.title}>
                <legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-500">
                  {group.title}
                </legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {group.items.map((item) => (
                    <label
                      key={item.key}
                      className="flex items-start gap-3 rounded-xl border border-ink-100 p-3 text-sm"
                    >
                      <input
                        type="checkbox"
                        className="mt-0.5 h-5 w-5 shrink-0"
                        checked={!!settings[item.key]}
                        onChange={(e) => set(item.key, e.target.checked)}
                      />
                      <span>
                        <span className="font-medium text-ink-900">
                          {item.label}
                        </span>
                        <span className="block text-xs text-ink-500">
                          {item.hint}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
            {settings.showMedications && (
              <Field
                label="Critical medications"
                hint="Write it the way you’d want a responder to read it, e.g. “Insulin (Type 1 diabetic)”."
              >
                <Textarea
                  maxLength={500}
                  value={settings.criticalMedications ?? ""}
                  onChange={(e) => set("criticalMedications", e.target.value)}
                />
              </Field>
            )}
            <Field
              label="Notes for responders"
              hint="Optional. e.g. “Carries an EpiPen in left pocket”, “Deaf — please write”."
            >
              <Textarea
                maxLength={500}
                value={settings.emergencyNotes ?? ""}
                onChange={(e) => set("emergencyNotes", e.target.value)}
              />
            </Field>
            <label className="flex items-center gap-3 text-sm">
              <input
                type="checkbox"
                className="h-5 w-5"
                checked={!!settings.organDonor}
                onChange={(e) => set("organDonor", e.target.checked)}
              />
              I am a registered organ donor
            </label>
          </fieldset>

          {settings.showAllergies &&
            !patient.allergies?.trim() &&
            settings.consentGiven && (
              <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                You haven’t listed any allergies. Add them in your profile so
                they appear here.
              </p>
            )}
          {error && (
            <p
              role="alert"
              className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700"
            >
              {error}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={save} loading={busy} disabled={!dirty}>
              Save emergency settings
            </Button>
            {dirty && (
              <span className="text-sm text-ink-500">
                You have unsaved changes.
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="xl:sticky xl:top-24">
        <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink-700">
          <Eye className="h-4 w-4" aria-hidden="true" /> Live preview — what a
          scanner sees
        </p>
        <div
          className="mx-auto max-w-[390px] overflow-hidden rounded-[28px] border-[6px] border-ink-900 shadow-xl"
          aria-label="Preview of your public emergency page"
          role="region"
        >
          <div className="max-h-[640px] overflow-y-auto">
            <EmergencyProfileView profile={preview} preview />
          </div>
        </div>
      </div>
    </div>
  );
}
