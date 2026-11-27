"use client";

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { BadgeCheck, Search, ShieldOff, Stethoscope } from "lucide-react";
import { doctorsApi } from "@/lib/api/doctors";
import { ApiError } from "@/lib/http";
import { fullName } from "@/lib/utils";
import { SlmcBadge } from "@/components/doctor/SlmcBadge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import {
  EmptyState,
  ErrorState,
  PageHeader,
  Spinner,
} from "@/components/ui/Feedback";
import type { DoctorDto } from "@/types/api";

type Filter = "UNVERIFIED" | "VERIFIED" | "ALL";

export default function AdminDoctorsPage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<Filter>("UNVERIFIED");
  const [search, setSearch] = useState("");
  const [target, setTarget] = useState<{
    doctor: DoctorDto;
    verified: boolean;
  } | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const query = useQuery({
    queryKey: ["admin-doctors"],
    queryFn: () => doctorsApi.list(),
  });

  const doctors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (query.data ?? []).filter((d) => {
      if (filter === "VERIFIED" && !d.slmcVerified) return false;
      if (filter === "UNVERIFIED" && d.slmcVerified) return false;
      if (!q) return true;
      return [d.firstName, d.lastName, d.slmcNumber, d.specialization, d.email]
        .filter(Boolean)
        .some((v) => v.toLowerCase().includes(q));
    });
  }, [query.data, filter, search]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!target) return;
    setBusy(true);
    try {
      await doctorsApi.setVerification(target.doctor.id, target.verified, note);
      toast.success(
        target.verified
          ? `Dr. ${fullName(target.doctor.firstName, target.doctor.lastName)} is now SLMC verified.`
          : "Verification removed.",
      );
      setTarget(null);
      setNote("");
      await qc.invalidateQueries({ queryKey: ["admin-doctors"] });
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Could not update verification.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Clinician trust"
        title="Doctor verification"
        description="Confirm each doctor’s Sri Lanka Medical Council registration before patients can book them."
      />
      <div className="flex flex-col gap-3 md:flex-row md:items-end">
        <div className="relative max-w-md flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
            aria-hidden="true"
          />
          <Input
            aria-label="Search doctors"
            className="pl-9"
            placeholder="Search by name or SLMC number…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div
          role="group"
          aria-label="Filter doctors"
          className="flex flex-wrap gap-2"
        >
          {(["UNVERIFIED", "VERIFIED", "ALL"] as Filter[]).map((f) => (
            <Button
              key={f}
              size="sm"
              variant={filter === f ? "primary" : "outline"}
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
            >
              {f === "UNVERIFIED"
                ? "Awaiting verification"
                : f === "VERIFIED"
                  ? "Verified"
                  : "All"}
            </Button>
          ))}
        </div>
      </div>
      {query.isLoading && (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      )}
      {query.error && (
        <ErrorState
          message={query.error.message}
          onRetry={() => query.refetch()}
        />
      )}
      {query.data && !doctors.length && (
        <EmptyState
          icon={Stethoscope}
          title={
            filter === "UNVERIFIED"
              ? "Everyone is verified"
              : "No doctors found"
          }
        />
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {doctors.map((d) => (
          <Card key={d.id}>
            <CardContent>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-ink-950">
                    Dr. {fullName(d.firstName, d.lastName)}
                  </p>
                  <p className="text-sm text-ink-500">
                    {d.specialization} · SLMC {d.slmcNumber}
                  </p>
                  <p className="truncate text-xs text-ink-400">{d.email}</p>
                </div>
                <SlmcBadge doctor={d} />
              </div>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-ink-100 pt-4">
                {d.slmcVerified ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={<ShieldOff className="h-4 w-4" />}
                    onClick={() => setTarget({ doctor: d, verified: false })}
                  >
                    Remove verification
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    icon={<BadgeCheck className="h-4 w-4" />}
                    onClick={() => setTarget({ doctor: d, verified: true })}
                  >
                    Verify SLMC registration
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <Modal
        isOpen={!!target}
        onClose={() => !busy && setTarget(null)}
        title={
          target?.verified ? "Verify this doctor?" : "Remove verification?"
        }
        description={
          target
            ? `Dr. ${fullName(target.doctor.firstName, target.doctor.lastName)} · SLMC ${target.doctor.slmcNumber}. ${
                target.verified
                  ? "Check the registration against the SLMC register first."
                  : "Patients will no longer be able to book this doctor."
              }`
            : undefined
        }
      >
        <form onSubmit={submit} className="space-y-4">
          <Field
            label="Note"
            hint="Optional. Stored with the decision for auditing."
          >
            <Textarea
              value={note}
              maxLength={500}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          <Button
            type="submit"
            className="w-full"
            variant={target?.verified ? "primary" : "danger"}
            loading={busy}
          >
            {target?.verified ? "Confirm verification" : "Remove verification"}
          </Button>
        </form>
      </Modal>
    </div>
  );
}
