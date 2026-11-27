"use client";
import { useId, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, CalendarDays, Printer } from "lucide-react";
import { toast } from "sonner";
import { appointmentsApi } from "@/lib/api/appointments";
import { doctorsApi } from "@/lib/api/doctors";
import { ApiError } from "@/lib/http";
import { useAuth } from "@/context/AuthContext";
import { useCurrentPatient } from "@/hooks/usePatientData";
import { useCurrentDoctor } from "@/hooks/useDoctorData";
import { useNow } from "@/hooks/useNow";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import {
  PageHeader,
  EmptyState,
  ErrorState,
  Spinner,
} from "@/components/ui/Feedback";
import { PatientIdentifier } from "@/components/qr/PatientIdentifier";
import { PrintCardModal } from "@/components/emergency/PrintCardModal";
import { formatDateTime } from "@/lib/utils";
import type {
  AppointmentDto,
  AppointmentStatus,
  AvailabilitySlot,
} from "@/types/api";
import { SlotPicker } from "./SlotPicker";
import {
  APPOINTMENT_STATUS,
  AppointmentStatusBadge,
  facilityDate,
} from "./status";

const OPEN: AppointmentStatus[] = ["SCHEDULED", "RESCHEDULED"];
const FILTERS: { value: string; label: string }[] = [
  { value: "ACTIVE", label: "Upcoming & arrived" },
  { value: "ALL", label: "All appointments" },
  ...(Object.keys(APPOINTMENT_STATUS) as AppointmentStatus[]).map((s) => ({
    value: s,
    label: APPOINTMENT_STATUS[s].label,
  })),
];

function newKey() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `book-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function AppointmentWorkspace() {
  const { user } = useAuth();
  const { data: patient } = useCurrentPatient();
  const { data: doctor } = useCurrentDoctor();
  const qc = useQueryClient();
  const filterId = useId();
  const isPatient = user?.role === "PATIENT";
  const isDoctor = user?.role === "DOCTOR";
  const isReception =
    user?.role === "RECEPTIONIST" || user?.role === "HOSPITAL_ADMIN";
  const isStaff = !isPatient && !isDoctor;
  const tenantId = user?.tenantId ?? "";
  const [filter, setFilter] = useState("ACTIVE");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AppointmentDto | null>(null);
  const [doctorId, setDoctorId] = useState("");
  const [facility, setFacility] = useState("");
  const [resolvedPatient, setResolvedPatient] = useState("");
  const [printOpen, setPrintOpen] = useState(false);
  const [slot, setSlot] = useState<AvailabilitySlot | null>(null);
  const [customTime, setCustomTime] = useState(false);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [rowBusy, setRowBusy] = useState<string | null>(null);
  const [formError, setFormError] = useState("");
  // One key per booking attempt; reused if the same attempt is retried.
  const idempotencyKey = useRef(newKey());
  const now = useNow();
  const scope = isPatient ? patient?.id : isDoctor ? doctor?.id : tenantId;
  const {
    data: appointments,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["appointments", user?.id, scope],
    enabled: !!scope,
    queryFn: () =>
      isPatient
        ? appointmentsApi.byPatient(scope!)
        : isDoctor
          ? appointmentsApi.byDoctor(scope!)
          : appointmentsApi.byTenant(scope!),
  });
  const doctors = useQuery({
    queryKey: ["booking-doctors", isPatient ? "verified" : tenantId],
    enabled: open && !editing,
    queryFn: () =>
      isPatient
        ? doctorsApi.list({ verifiedOnly: true })
        : doctorsApi.atTenant(tenantId),
  });
  const affiliations = useQuery({
    queryKey: ["booking-affiliations", doctorId],
    enabled: !!doctorId && isPatient && open,
    queryFn: () => doctorsApi.listAffiliations(doctorId),
  });
  const bookingDoctor = editing?.doctorId || doctorId;
  const bookingTenant = editing?.tenantId || (isPatient ? facility : tenantId);

  const visible = useMemo(() => {
    const list = [...(appointments ?? [])].sort(
      (a, b) =>
        new Date(a.appointmentStart).getTime() -
        new Date(b.appointmentStart).getTime(),
    );
    if (filter === "ALL") return list;
    if (filter === "ACTIVE")
      return list.filter((a) => [...OPEN, "ARRIVED"].includes(a.status));
    return list.filter((a) => a.status === filter);
  }, [appointments, filter]);

  function chooseSlot(next: AvailabilitySlot | null) {
    setSlot(next);
    setFormError("");
    idempotencyKey.current = newKey();
  }
  function reset() {
    setEditing(null);
    setDoctorId("");
    setFacility("");
    setResolvedPatient("");
    setSlot(null);
    setCustomTime(false);
    setStart("");
    setEnd("");
    setReason("");
    setFormError("");
    idempotencyKey.current = newKey();
    setOpen(true);
  }
  function reschedule(a: AppointmentDto) {
    setEditing(a);
    setSlot(null);
    setCustomTime(false);
    setStart("");
    setEnd("");
    setFormError("");
    setOpen(true);
  }
  async function refresh() {
    await qc.invalidateQueries({
      predicate: (q) =>
        q.queryKey.some(
          (k) =>
            typeof k === "string" &&
            (k.includes("appointments") || k === "availability"),
        ),
    });
  }
  function chosenTimes(): { start: string; end: string } | null {
    if (customTime && isStaff) {
      if (
        !start ||
        !end ||
        new Date(start).getTime() <= Date.now() ||
        new Date(end) <= new Date(start)
      ) {
        setFormError("Choose a future start time and an end time after it.");
        return null;
      }
      return {
        start: new Date(start).toISOString(),
        end: new Date(end).toISOString(),
      };
    }
    if (!slot) {
      setFormError("Choose an available time.");
      return null;
    }
    return { start: slot.start, end: slot.end };
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setFormError("");
    if (!editing && !(patient?.id || resolvedPatient)) {
      setFormError("Identify the patient first.");
      return;
    }
    const times = chosenTimes();
    if (!times) return;
    setBusy(true);
    try {
      if (editing)
        await appointmentsApi.reschedule(editing.id, times.start, times.end);
      else
        await appointmentsApi.create(
          {
            patientId: patient?.id || resolvedPatient,
            doctorId,
            tenantId: isPatient ? facility : tenantId,
            appointmentStart: times.start,
            appointmentEnd: times.end,
            reason,
          },
          idempotencyKey.current,
        );
      toast.success(editing ? "Appointment moved." : "Appointment booked.");
      idempotencyKey.current = newKey();
      await refresh();
      setOpen(false);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setSlot(null);
        idempotencyKey.current = newKey();
        await qc.invalidateQueries({ queryKey: ["availability"] });
      }
      setFormError(
        e instanceof Error ? e.message : "Could not save appointment.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function act(
    a: AppointmentDto,
    kind: "complete" | "cancel" | "check-in" | "no-show",
  ) {
    setRowBusy(`${a.id}:${kind}`);
    setFormError("");
    try {
      if (kind === "complete") await appointmentsApi.complete(a.id);
      else if (kind === "cancel") await appointmentsApi.cancel(a.id);
      else if (kind === "check-in") await appointmentsApi.checkIn(a.id);
      else await appointmentsApi.noShow(a.id);
      toast.success(
        {
          complete: "Visit completed.",
          cancel: "Visit cancelled.",
          "check-in": "Patient checked in.",
          "no-show": "Marked as no-show.",
        }[kind],
      );
      await refresh();
    } catch (e) {
      setFormError(
        e instanceof Error ? e.message : "Could not update appointment.",
      );
    } finally {
      setRowBusy(null);
    }
  }
  const today = facilityDate(new Date(now));
  const canAttend = isReception || isDoctor;
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Scheduling"
        title="Appointments"
        description="Book visits, check patients in, and keep care on schedule."
        actions={
          !isDoctor ? (
            <>
              {isReception && (
                <Button
                  variant="outline"
                  icon={<Printer className="h-4 w-4" />}
                  onClick={() => setPrintOpen(true)}
                >
                  Print a card
                </Button>
              )}
              <Button onClick={reset}>Book appointment</Button>
            </>
          ) : undefined
        }
      />
      <div className="flex max-w-xs flex-col gap-2">
        <label htmlFor={filterId} className="text-sm font-medium text-ink-700">
          Show
        </label>
        <select
          id={filterId}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="h-11 rounded-xl border border-ink-200/80 bg-white px-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15"
        >
          {FILTERS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
      </div>
      {!open && formError && (
        <p role="alert" className="rounded-xl bg-rose-50 p-4 text-rose-700">
          {formError}
        </p>
      )}
      {isLoading && <Spinner />}
      {error && (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      )}
      {!isLoading && !error && !visible.length && (
        <EmptyState
          icon={CalendarDays}
          title={
            appointments?.length
              ? "No appointments match this filter"
              : "No appointments yet"
          }
          description="Booked visits will appear here."
        />
      )}
      <div className="space-y-3">
        {visible.map((a) => {
          const isOpen = OPEN.includes(a.status);
          const sameDay = facilityDate(a.appointmentStart) === today;
          const started = new Date(a.appointmentStart).getTime() <= now;
          const busyKind = rowBusy?.startsWith(`${a.id}:`)
            ? rowBusy.split(":")[1]
            : null;
          return (
            <article
              key={a.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-ink-100 bg-white p-5 lg:flex-row lg:items-center"
            >
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="font-semibold">
                    {formatDateTime(a.appointmentStart)}
                  </h2>
                  <AppointmentStatusBadge status={a.status} />
                </div>
                <p className="text-sm text-ink-500">
                  {a.doctorName || "Doctor"} · {a.tenantName || "Facility"}
                </p>
                {a.reason && (
                  <p className="text-sm text-ink-500 [overflow-wrap:anywhere]">
                    {a.reason}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {canAttend && isOpen && sameDay && (
                  <Button
                    size="sm"
                    loading={busyKind === "check-in"}
                    disabled={!!rowBusy}
                    onClick={() => act(a, "check-in")}
                  >
                    Check in
                  </Button>
                )}
                {isDoctor && (isOpen || a.status === "ARRIVED") && (
                  <Button
                    size="sm"
                    variant={a.status === "ARRIVED" ? "primary" : "outline"}
                    loading={busyKind === "complete"}
                    disabled={!!rowBusy}
                    onClick={() => act(a, "complete")}
                  >
                    Mark complete
                  </Button>
                )}
                {canAttend && isOpen && started && (
                  <Button
                    size="sm"
                    variant="outline"
                    loading={busyKind === "no-show"}
                    disabled={!!rowBusy}
                    onClick={() => act(a, "no-show")}
                  >
                    No-show
                  </Button>
                )}
                {!isDoctor && isOpen && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!!rowBusy}
                    onClick={() => reschedule(a)}
                  >
                    Reschedule
                  </Button>
                )}
                {isOpen && (
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={busyKind === "cancel"}
                    disabled={!!rowBusy}
                    onClick={() => act(a, "cancel")}
                  >
                    Cancel visit
                  </Button>
                )}
              </div>
            </article>
          );
        })}
      </div>
      <Modal
        isOpen={open}
        onClose={() => {
          if (!busy) setOpen(false);
        }}
        size="lg"
        title={editing ? "Reschedule appointment" : "Book an appointment"}
        description={
          isPatient
            ? "Pick one of the doctor’s open times. Taken times can’t be chosen."
            : "Pick an open time, or enter a different time if the facility has agreed it."
        }
      >
        <form onSubmit={submit} className="space-y-5">
          {!editing && (
            <>
              {isStaff && (
                <div className="space-y-3 rounded-2xl border border-ink-100 p-4">
                  <PatientIdentifier
                    tenantId={tenantId}
                    purpose="CONSULTATION"
                    identifiedPatientId={resolvedPatient}
                    onIdentified={(id) => {
                      setResolvedPatient(id);
                      idempotencyKey.current = newKey();
                    }}
                  />
                </div>
              )}
              <Field label="Doctor" required>
                <Select
                  required
                  value={doctorId}
                  onChange={(e) => {
                    setDoctorId(e.target.value);
                    setFacility("");
                    chooseSlot(null);
                  }}
                >
                  <option value="">Choose a doctor</option>
                  {doctors.data?.map((d) => (
                    <option
                      key={d.id}
                      value={d.id}
                      disabled={d.slmcVerified === false}
                    >
                      Dr. {d.firstName} {d.lastName} · {d.specialization}
                      {d.slmcVerified === false ? " (not yet verified)" : ""}
                    </option>
                  ))}
                </Select>
              </Field>
              {doctors.isLoading && <Spinner />}
              {doctors.error && (
                <p role="alert" className="text-sm text-rose-700">
                  {doctors.error.message}
                </p>
              )}
              {isPatient && (
                <p className="flex items-center gap-2 text-xs text-ink-500">
                  <BadgeCheck
                    className="h-4 w-4 text-brand-600"
                    aria-hidden="true"
                  />
                  Only SLMC-verified doctors are listed.
                </p>
              )}
              {isPatient && (
                <Field label="Facility" required>
                  <Select
                    required
                    value={facility}
                    onChange={(e) => {
                      setFacility(e.target.value);
                      chooseSlot(null);
                    }}
                    disabled={!doctorId}
                  >
                    <option value="">Choose an active facility</option>
                    {affiliations.data
                      ?.filter((a) => a.status === "ACTIVE")
                      .map((a) => (
                        <option key={a.id} value={a.tenantId}>
                          {a.tenantName || a.tenantId}
                        </option>
                      ))}
                  </Select>
                  {affiliations.error && (
                    <p role="alert" className="text-sm text-rose-700">
                      {affiliations.error.message}
                    </p>
                  )}
                </Field>
              )}
            </>
          )}
          {!customTime && (
            <SlotPicker
              key={`${bookingDoctor}-${bookingTenant}`}
              doctorId={bookingDoctor || undefined}
              tenantId={bookingTenant || undefined}
              value={slot}
              onChange={chooseSlot}
            />
          )}
          {isStaff && (
            <label className="flex items-center gap-3 text-sm text-ink-700">
              <input
                type="checkbox"
                className="h-5 w-5 rounded border-ink-300"
                checked={customTime}
                onChange={(e) => {
                  setCustomTime(e.target.checked);
                  setFormError("");
                  idempotencyKey.current = newKey();
                }}
              />
              Enter a different time
            </label>
          )}
          {isStaff && customTime && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Start time" required>
                <Input
                  required
                  type="datetime-local"
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                />
              </Field>
              <Field label="End time" required>
                <Input
                  required
                  type="datetime-local"
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                />
              </Field>
            </div>
          )}
          {!editing && (
            <Field label="Reason for visit">
              <Textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={1000}
              />
            </Field>
          )}
          {formError && (
            <p
              role="alert"
              className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700"
            >
              {formError}
            </p>
          )}
          <Button type="submit" loading={busy} className="w-full">
            {editing ? "Save new time" : "Confirm booking"}
          </Button>
        </form>
      </Modal>
      {isReception && (
        <PrintCardModal
          identifyAtTenantId={tenantId}
          isOpen={printOpen}
          onClose={() => setPrintOpen(false)}
        />
      )}
    </div>
  );
}
