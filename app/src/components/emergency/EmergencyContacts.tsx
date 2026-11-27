"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  PencilLine,
  Phone,
  Star,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { patientsApi } from "@/lib/api/patients";
import { ApiError } from "@/lib/http";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/Feedback";
import type { EmergencyContactDto, EmergencyContactPayload } from "@/types/api";
import { relationshipLabel } from "@/lib/utils";

export const MAX_CONTACTS = 5;
const PHONE = /^\+?[0-9 ()-]{7,20}$/;

export function useEmergencyContacts(patientId?: string) {
  return useQuery({
    queryKey: ["emergency-contacts", patientId],
    queryFn: () => patientsApi.emergencyContacts(patientId!),
    enabled: !!patientId,
  });
}

function toPayload(c: EmergencyContactDto): EmergencyContactPayload {
  return {
    name: c.name,
    relationship: c.relationship,
    phone: c.phone,
    altPhone: c.altPhone ?? null,
    address: c.address ?? null,
    primary: c.primary,
    notifyOnScan: c.notifyOnScan,
    sortOrder: c.sortOrder,
  };
}

function ContactForm({
  patientId,
  contact,
  isFirst,
  nextSortOrder,
  onDone,
}: {
  patientId: string;
  contact: EmergencyContactDto | null;
  isFirst: boolean;
  nextSortOrder: number;
  onDone: () => void;
}) {
  const qc = useQueryClient();
  const [form, setForm] = useState<EmergencyContactPayload>(
    contact
      ? toPayload(contact)
      : {
          name: "",
          relationship: "",
          phone: "",
          altPhone: "",
          address: "",
          primary: isFirst,
          notifyOnScan: true,
          sortOrder: nextSortOrder,
        },
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = <K extends keyof EmergencyContactPayload>(
    k: K,
    v: EmergencyContactPayload[K],
  ) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!PHONE.test(form.phone.trim()))
      return setError(
        "Enter a phone number with at least 7 digits, e.g. +94771234567.",
      );
    if (form.altPhone?.trim() && !PHONE.test(form.altPhone.trim()))
      return setError("Check the other phone number.");
    setBusy(true);
    const payload: EmergencyContactPayload = {
      ...form,
      name: form.name.trim(),
      relationship: form.relationship.trim(),
      phone: form.phone.trim(),
      altPhone: form.altPhone?.trim() || null,
      address: form.address?.trim() || null,
      primary: isFirst ? true : form.primary,
    };
    try {
      if (contact)
        await patientsApi.updateEmergencyContact(
          patientId,
          contact.contactId,
          payload,
        );
      else await patientsApi.addEmergencyContact(patientId, payload);
      toast.success(contact ? "Contact updated." : "Contact added.");
      await qc.invalidateQueries({
        queryKey: ["emergency-contacts", patientId],
      });
      await qc.invalidateQueries({ queryKey: ["patient"] });
      onDone();
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 409
          ? `You can save up to ${MAX_CONTACTS} emergency contacts.`
          : err instanceof Error
            ? err.message
            : "Could not save this contact.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" required>
          <Input
            required
            maxLength={120}
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
          />
        </Field>
        <Field label="Relationship" required>
          <Input
            required
            maxLength={60}
            placeholder="Mother, spouse, friend…"
            value={form.relationship}
            onChange={(e) => set("relationship", e.target.value)}
          />
        </Field>
        <Field label="Phone" required>
          <Input
            required
            type="tel"
            autoComplete="tel"
            placeholder="+94771234567"
            value={form.phone}
            onChange={(e) => set("phone", e.target.value)}
          />
        </Field>
        <Field label="Other phone" hint="Optional">
          <Input
            type="tel"
            value={form.altPhone ?? ""}
            onChange={(e) => set("altPhone", e.target.value)}
          />
        </Field>
      </div>
      <Field
        label="Address"
        hint="Optional. Only shown publicly if you allow it in your emergency settings."
      >
        <Textarea
          className="min-h-[80px]"
          maxLength={300}
          value={form.address ?? ""}
          onChange={(e) => set("address", e.target.value)}
        />
      </Field>
      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          className="mt-0.5 h-5 w-5"
          checked={isFirst || form.primary}
          disabled={isFirst || contact?.primary}
          onChange={(e) => set("primary", e.target.checked)}
        />
        <span>
          <span className="font-medium text-ink-900">Primary contact</span>
          <span className="block text-ink-500">
            Shown first and printed on your card. You always have exactly one.
          </span>
        </span>
      </label>
      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          className="mt-0.5 h-5 w-5"
          checked={form.notifyOnScan}
          onChange={(e) => set("notifyOnScan", e.target.checked)}
        />
        <span>
          <span className="font-medium text-ink-900">
            Tell this person when my card is scanned
          </span>
          <span className="block text-ink-500">
            Useful if they should know you may need help.
          </span>
        </span>
      </label>
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700"
        >
          {error}
        </p>
      )}
      <Button type="submit" className="w-full" loading={busy}>
        {contact ? "Save contact" : "Add contact"}
      </Button>
    </form>
  );
}

export function EmergencyContacts({ patientId }: { patientId: string }) {
  const qc = useQueryClient();
  const query = useEmergencyContacts(patientId);
  const [editing, setEditing] = useState<EmergencyContactDto | "new" | null>(
    null,
  );
  const [removing, setRemoving] = useState<EmergencyContactDto | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const contacts = [...(query.data ?? [])].sort(
    (a, b) =>
      Number(b.primary) - Number(a.primary) ||
      (a.sortOrder ?? 0) - (b.sortOrder ?? 0),
  );
  const full = contacts.length >= MAX_CONTACTS;

  async function makePrimary(c: EmergencyContactDto) {
    setBusy(c.id);
    try {
      await patientsApi.updateEmergencyContact(patientId, c.contactId, {
        ...toPayload(c),
        primary: true,
      });
      await qc.invalidateQueries({
        queryKey: ["emergency-contacts", patientId],
      });
      await qc.invalidateQueries({ queryKey: ["patient"] });
      toast.success(`${c.name} is now your primary contact.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update.");
    } finally {
      setBusy(null);
    }
  }

  async function confirmRemove() {
    if (!removing) return;
    setBusy(removing.id);
    try {
      await patientsApi.removeEmergencyContact(patientId, removing.contactId);
      await qc.invalidateQueries({
        queryKey: ["emergency-contacts", patientId],
      });
      await qc.invalidateQueries({ queryKey: ["patient"] });
      toast.success("Contact removed.");
      setRemoving(null);
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Could not remove this contact.",
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card>
      <CardContent>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-ink-950">
              <Users className="h-5 w-5 text-brand-600" aria-hidden="true" />{" "}
              Emergency contacts
            </h2>
            <p className="mt-1 text-sm text-ink-500">
              Up to {MAX_CONTACTS} people responders can call. {contacts.length}
              /{MAX_CONTACTS} saved.
            </p>
          </div>
          <Button
            size="sm"
            icon={<UserPlus className="h-4 w-4" />}
            disabled={full || !query.data}
            onClick={() => setEditing("new")}
          >
            Add contact
          </Button>
        </div>
        {full && (
          <p className="mt-3 text-sm text-ink-500">
            You’ve reached the limit. Remove a contact to add another.
          </p>
        )}
        <div className="mt-5 space-y-3">
          {query.isLoading && (
            <div className="flex justify-center py-6">
              <Spinner />
            </div>
          )}
          {query.error && (
            <ErrorState
              message={query.error.message}
              onRetry={() => query.refetch()}
            />
          )}
          {query.data && !contacts.length && (
            <EmptyState
              icon={Phone}
              title="No emergency contacts yet"
              description="Add someone responders can call if you can’t speak for yourself."
            />
          )}
          {contacts.map((c) => (
            <div
              key={c.id}
              className="flex flex-col gap-3 rounded-xl border border-ink-100 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-ink-900">
                  {c.name}
                  {c.primary && <Badge tone="brand">Primary</Badge>}
                  {c.notifyOnScan && (
                    <span
                      title="Notified when your card is scanned"
                      className="inline-flex"
                    >
                      <Bell
                        className="h-4 w-4 text-ink-400"
                        aria-label="Notified when your card is scanned"
                      />
                    </span>
                  )}
                </p>
                <p className="text-sm text-ink-500">
                  {relationshipLabel(c.relationship)} · {c.phone}
                  {c.altPhone ? ` · ${c.altPhone}` : ""}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {!c.primary && (
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={<Star className="h-4 w-4" />}
                    loading={busy === c.id && !removing}
                    disabled={!!busy}
                    onClick={() => makePrimary(c)}
                  >
                    Make primary
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  icon={<PencilLine className="h-4 w-4" />}
                  onClick={() => setEditing(c)}
                  aria-label={`Edit ${c.name}`}
                >
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  icon={<Trash2 className="h-4 w-4" />}
                  onClick={() => setRemoving(c)}
                  aria-label={`Remove ${c.name}`}
                >
                  Remove
                </Button>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
      <Modal
        isOpen={!!editing}
        onClose={() => setEditing(null)}
        title={
          editing === "new"
            ? "Add an emergency contact"
            : "Edit emergency contact"
        }
        description="Choose someone who can be reached quickly and knows your health needs."
      >
        {editing && (
          <ContactForm
            key={editing === "new" ? "new" : editing.id}
            patientId={patientId}
            contact={editing === "new" ? null : editing}
            isFirst={
              editing === "new" ? contacts.length === 0 : contacts.length === 1
            }
            nextSortOrder={contacts.length}
            onDone={() => setEditing(null)}
          />
        )}
      </Modal>
      <Modal
        isOpen={!!removing}
        onClose={() => !busy && setRemoving(null)}
        title={`Remove ${removing?.name ?? "contact"}?`}
        description={
          removing?.primary && contacts.length > 1
            ? "This is your primary contact. Another contact will become primary."
            : "Responders will no longer see this person."
        }
        size="sm"
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setRemoving(null)}
              disabled={!!busy}
            >
              Keep
            </Button>
            <Button variant="danger" loading={!!busy} onClick={confirmRemove}>
              Remove contact
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-600">You can add them again later.</p>
      </Modal>
    </Card>
  );
}
