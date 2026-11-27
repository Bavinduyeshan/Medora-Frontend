"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarX2, ChevronLeft, ChevronRight } from "lucide-react";
import { appointmentsApi } from "@/lib/api/appointments";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { ErrorState, Spinner } from "@/components/ui/Feedback";
import type { AvailabilitySlot } from "@/types/api";
import { addDays, facilityDate, facilityTime } from "./status";

const WINDOW_DAYS = 14;

function dayLabel(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d, 12));
  return {
    weekday: new Intl.DateTimeFormat("en-LK", {
      weekday: "short",
      timeZone: "UTC",
    }).format(utc),
    day: new Intl.DateTimeFormat("en-LK", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }).format(utc),
  };
}

/** Day + slot chooser backed by GET /api/appointments/availability (v2 §7). */
export function SlotPicker({
  doctorId,
  tenantId,
  value,
  onChange,
}: {
  doctorId?: string;
  tenantId?: string;
  value: AvailabilitySlot | null;
  onChange: (slot: AvailabilitySlot | null) => void;
}) {
  const today = facilityDate();
  const [from, setFrom] = useState(today);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ["availability", doctorId, tenantId, from],
    queryFn: () =>
      appointmentsApi.availability({
        doctorId: doctorId!,
        tenantId: tenantId!,
        from,
        days: WINDOW_DAYS,
      }),
    enabled: !!doctorId && !!tenantId,
    staleTime: 15_000,
  });
  const days = query.data ?? [];
  const activeDay =
    days.find((d) => d.date === selectedDay) ??
    days.find((d) => d.slots.some((s) => s.available)) ??
    days[0];

  if (!doctorId || !tenantId)
    return (
      <p className="rounded-xl bg-ink-50 p-4 text-sm text-ink-500">
        Choose a doctor and facility to see available times.
      </p>
    );

  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="text-sm font-medium text-ink-700">
        Available times{" "}
        <span className="text-brand-600" aria-hidden="true">
          *
        </span>
      </legend>
      <div className="flex items-center justify-between gap-2">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={from <= today}
          onClick={() => {
            setFrom(
              addDays(from, -WINDOW_DAYS) < today
                ? today
                : addDays(from, -WINDOW_DAYS),
            );
            setSelectedDay(null);
          }}
          icon={<ChevronLeft className="h-4 w-4" />}
        >
          Earlier
        </Button>
        <span className="text-xs text-ink-500">Sri Lanka time</span>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => {
            setFrom(addDays(from, WINDOW_DAYS));
            setSelectedDay(null);
          }}
        >
          Later <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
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
      {query.data && !days.length && (
        <div className="flex items-start gap-3 rounded-xl bg-ink-50 p-4 text-sm text-ink-600">
          <CalendarX2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          No published availability in these two weeks. Try later dates or
          choose another doctor.
        </div>
      )}
      {days.length > 0 && (
        <>
          <div
            className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
            role="group"
            aria-label="Choose a day"
          >
            {days.map((day) => {
              const open = day.slots.filter((s) => s.available).length;
              const { weekday, day: label } = dayLabel(day.date);
              const selected = activeDay?.date === day.date;
              return (
                <button
                  key={day.date}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setSelectedDay(day.date);
                    onChange(null);
                  }}
                  className={cn(
                    "flex min-w-[76px] shrink-0 flex-col items-center rounded-xl border px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
                    selected
                      ? "border-brand-600 bg-brand-600 text-white"
                      : "border-ink-200 bg-white hover:border-brand-300",
                    !open && !selected && "opacity-60",
                  )}
                >
                  <span className="font-semibold">{weekday}</span>
                  <span>{label}</span>
                  <span
                    className={cn(
                      "text-[12px]",
                      selected ? "text-white/85" : "text-ink-500",
                    )}
                  >
                    {open ? `${open} free` : "Full"}
                  </span>
                </button>
              );
            })}
          </div>
          {activeDay && (
            <div
              className="grid grid-cols-3 gap-2 sm:grid-cols-4"
              role="group"
              aria-label={`Times on ${activeDay.date}`}
            >
              {activeDay.slots.map((slot) => {
                const selected = value?.start === slot.start;
                return (
                  <button
                    key={slot.start}
                    type="button"
                    disabled={!slot.available}
                    aria-pressed={selected}
                    aria-label={`${facilityTime(slot.start)}${slot.available ? "" : ", taken"}`}
                    onClick={() => onChange(slot)}
                    className={cn(
                      "h-11 rounded-lg border text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
                      selected
                        ? "border-brand-600 bg-brand-600 text-white"
                        : slot.available
                          ? "border-ink-200 bg-white text-ink-800 hover:border-brand-400 hover:bg-brand-50"
                          : "cursor-not-allowed border-ink-100 bg-ink-50 text-ink-400 line-through",
                    )}
                  >
                    {facilityTime(slot.start)}
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}
    </fieldset>
  );
}
