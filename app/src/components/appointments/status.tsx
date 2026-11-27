import { Badge } from "@/components/ui/Badge";
import { env } from "@/config/env";
import type { AppointmentStatus } from "@/types/api";

export const APPOINTMENT_STATUS: Record<
  AppointmentStatus,
  {
    label: string;
    tone: "brand" | "success" | "neutral" | "warning" | "danger" | "info";
  }
> = {
  SCHEDULED: { label: "Scheduled", tone: "brand" },
  RESCHEDULED: { label: "Rescheduled", tone: "info" },
  ARRIVED: { label: "Arrived", tone: "success" },
  COMPLETED: { label: "Completed", tone: "neutral" },
  NO_SHOW: { label: "No-show", tone: "warning" },
  CANCELLED: { label: "Cancelled", tone: "danger" },
};

export function AppointmentStatusBadge({
  status,
}: {
  status: AppointmentStatus | string;
}) {
  const meta = APPOINTMENT_STATUS[status as AppointmentStatus];
  return <Badge tone={meta?.tone ?? "neutral"}>{meta?.label ?? status}</Badge>;
}

/** yyyy-MM-dd of an instant in the facility time zone. */
export function facilityDate(value: string | Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: env.appTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(typeof value === "string" ? new Date(value) : value);
}

export function facilityTime(value: string): string {
  return new Intl.DateTimeFormat("en-LK", {
    timeZone: env.appTimeZone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + days));
  return next.toISOString().slice(0, 10);
}
