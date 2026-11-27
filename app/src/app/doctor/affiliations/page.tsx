"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Building2, Check, Info, X } from "lucide-react";
import { useCurrentDoctor, useDoctorAffiliations } from "@/hooks/useDoctorData";
import { doctorsApi } from "@/lib/api/doctors";
import {
  PageHeader,
  EmptyState,
  Spinner,
  ErrorState,
} from "@/components/ui/Feedback";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { formatDate } from "@/lib/utils";
import { ApiError } from "@/lib/http";
import type { AffiliationDto } from "@/types/api";

export default function DoctorAffiliationsPage() {
  const { data: doctor } = useCurrentDoctor();
  const qc = useQueryClient();
  const {
    data: affiliations,
    isLoading,
    error,
    refetch,
  } = useDoctorAffiliations(doctor?.id);
  const [busy, setBusy] = useState<string | null>(null);
  const pending = affiliations?.filter((a) => a.status === "PENDING") ?? [];
  const others = affiliations?.filter((a) => a.status !== "PENDING") ?? [];

  async function respond(a: AffiliationDto, accept: boolean) {
    if (!doctor) return;
    setBusy(`${a.tenantId}:${accept ? "accept" : "decline"}`);
    try {
      if (accept) await doctorsApi.acceptAffiliation(doctor.id, a.tenantId);
      else await doctorsApi.declineAffiliation(doctor.id, a.tenantId);
      toast.success(
        accept
          ? `You joined ${a.tenantName || "the facility"}.`
          : "Invitation declined.",
      );
      await qc.invalidateQueries({ queryKey: ["doctor-affiliations"] });
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : "Could not respond.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Hospital Network"
        title="Affiliations"
        description="Facilities where you can support patient care."
      />

      <div className="flex items-start gap-2.5 rounded-2xl border border-sky-100 bg-sky-50 p-4 text-xs text-sky-700">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        Hospital administrators invite you using your medical registration
        number. You choose whether to accept. Once accepted, the facility
        becomes available as a workspace for scans and clinical records.
      </div>

      {isLoading && (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      )}
      {error && (
        <ErrorState
          message={(error as ApiError).message}
          onRetry={() => refetch()}
        />
      )}
      {!isLoading && !error && (!affiliations || affiliations.length === 0) && (
        <EmptyState
          icon={Building2}
          title="No affiliations yet"
          description="When a hospital invites you, the invitation will appear here."
        />
      )}

      {pending.length > 0 && (
        <section aria-labelledby="invites-heading" className="space-y-3">
          <h2
            id="invites-heading"
            className="text-lg font-semibold text-ink-950"
          >
            Invitations waiting for you
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {pending.map((a) => (
              <Card key={a.id} className="border-amber-200">
                <CardContent>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink-950">
                        {a.tenantName || a.tenantId}
                      </p>
                      <p className="text-xs text-ink-500">
                        Invited as {a.roleAtTenant} · {formatDate(a.createdAt)}
                      </p>
                    </div>
                    <Badge tone="warning">Pending</Badge>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      icon={<Check className="h-4 w-4" />}
                      loading={busy === `${a.tenantId}:accept`}
                      disabled={!!busy}
                      onClick={() => respond(a, true)}
                    >
                      Accept
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      icon={<X className="h-4 w-4" />}
                      loading={busy === `${a.tenantId}:decline`}
                      disabled={!!busy}
                      onClick={() => respond(a, false)}
                    >
                      Decline
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      {others.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {others.map((a) => (
            <Card key={a.id}>
              <CardContent>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink-100">
                      <Building2 className="h-4.5 w-4.5 text-ink-600" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-ink-950">
                        {a.tenantName || a.tenantId}
                      </p>
                      <p className="text-xs text-ink-500">{a.roleAtTenant}</p>
                    </div>
                  </div>
                  <Badge tone={a.status === "ACTIVE" ? "success" : "neutral"}>
                    {a.status}
                  </Badge>
                </div>
                <p className="mt-3 text-[12px] text-ink-400">
                  Since {formatDate(a.createdAt)}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
