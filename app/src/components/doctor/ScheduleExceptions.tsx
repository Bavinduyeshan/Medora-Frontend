"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarOff, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { doctorsApi } from "@/lib/api/doctors";
import { ApiError } from "@/lib/http";
import { formatDate } from "@/lib/utils";
import { addDays, facilityDate } from "@/components/appointments/status";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/Feedback";
import type { AffiliationDto } from "@/types/api";

/** Leave, holidays and blocked hours (v2 §8 schedule exceptions). */
export function ScheduleExceptions({
  doctorId,
  affiliations,
}: {
  doctorId: string;
  affiliations: AffiliationDto[];
}) {
  const qc = useQueryClient();
  const today = facilityDate();
  const range = { from: today, to: addDays(today, 180) };
  const query = useQuery({
    queryKey: ["schedule-exceptions", doctorId, range.from],
    queryFn: () => doctorsApi.scheduleExceptions(doctorId, range),
  });
  const [tenantId, setTenantId] = useState("");
  const [date, setDate] = useState(today);
  const [wholeDay, setWholeDay] = useState(true);
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("12:00");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [error, setError] = useState("");
  const facilityName = (id?: string | null) =>
    id
      ? affiliations.find((a) => a.tenantId === id)?.tenantName || "Facility"
      : "All facilities";

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!wholeDay && end <= start) {
      setError("End time must be after start time.");
      return;
    }
    setBusy(true);
    try {
      await doctorsApi.addScheduleException(doctorId, {
        tenantId: tenantId || null,
        date,
        startTime: wholeDay ? null : `${start}:00`,
        endTime: wholeDay ? null : `${end}:00`,
        reason,
      });
      toast.success("Time off saved. Patients can’t book it.");
      setReason("");
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["schedule-exceptions", doctorId] }),
        qc.invalidateQueries({ queryKey: ["availability"] }),
      ]);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not save time off.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function remove(exceptionId: string) {
    setRemoving(exceptionId);
    try {
      await doctorsApi.removeScheduleException(doctorId, exceptionId);
      await qc.invalidateQueries({
        queryKey: ["schedule-exceptions", doctorId],
      });
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not remove.");
    } finally {
      setRemoving(null);
    }
  }

  const items = [...(query.data ?? [])].sort((a, b) =>
    a.date.localeCompare(b.date),
  );

  return (
    <section
      aria-labelledby="exceptions-heading"
      className="space-y-4 border-t border-ink-200 pt-8"
    >
      <div>
        <h2 id="exceptions-heading" className="text-xl font-semibold">
          Leave and holidays
        </h2>
        <p className="mt-1 text-sm text-ink-500">
          Block a whole day or a few hours. Booked patients are not cancelled
          automatically — contact them or ask the facility to reschedule.
        </p>
      </div>
      {query.isLoading && <Spinner />}
      {query.error && (
        <ErrorState
          message={query.error.message}
          onRetry={() => query.refetch()}
        />
      )}
      {query.data && !items.length && (
        <EmptyState icon={CalendarOff} title="No upcoming time off" />
      )}
      <ul className="grid gap-3 md:grid-cols-2">
        {items.map((x) => (
          <li
            key={x.id}
            className="flex items-start justify-between gap-3 rounded-2xl border border-ink-100 bg-white p-4"
          >
            <div className="min-w-0">
              <p className="font-semibold">{formatDate(x.date)}</p>
              <p className="text-sm text-ink-500">
                {x.startTime && x.endTime
                  ? `${x.startTime.slice(0, 5)}–${x.endTime.slice(0, 5)}`
                  : "Whole day"}{" "}
                · {facilityName(x.tenantId)}
              </p>
              {x.reason && (
                <p className="mt-1 text-sm text-ink-600">{x.reason}</p>
              )}
            </div>
            <Button
              size="icon"
              variant="ghost"
              aria-label={`Remove time off on ${formatDate(x.date)}`}
              loading={removing === x.id}
              onClick={() => remove(x.id)}
            >
              {removing === x.id ? null : <Trash2 className="h-4 w-4" />}
            </Button>
          </li>
        ))}
      </ul>
      <form
        onSubmit={add}
        className="max-w-3xl space-y-5 rounded-2xl border border-ink-100 bg-white p-5 sm:p-6"
      >
        <h3 className="text-lg font-semibold">Add time off</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date" required>
            <Input
              required
              type="date"
              min={today}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
          <Field label="Facility">
            <Select
              value={tenantId}
              onChange={(e) => setTenantId(e.target.value)}
            >
              <option value="">All facilities</option>
              {affiliations
                .filter((a) => a.status === "ACTIVE")
                .map((a) => (
                  <option key={a.id} value={a.tenantId}>
                    {a.tenantName || a.tenantId}
                  </option>
                ))}
            </Select>
          </Field>
        </div>
        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            className="h-5 w-5"
            checked={wholeDay}
            onChange={(e) => setWholeDay(e.target.checked)}
          />
          Whole day
        </label>
        {!wholeDay && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="From" required>
              <Input
                required
                type="time"
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
            </Field>
            <Field label="Until" required>
              <Input
                required
                type="time"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
              />
            </Field>
          </div>
        )}
        <Field
          label="Reason"
          hint="Optional. Visible to facility administrators."
        >
          <Input
            value={reason}
            maxLength={255}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Annual leave, conference…"
          />
        </Field>
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700"
          >
            {error}
          </p>
        )}
        <Button type="submit" loading={busy}>
          Save time off
        </Button>
      </form>
    </section>
  );
}
