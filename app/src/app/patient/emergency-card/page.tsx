"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertOctagon,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  History,
  PackageCheck,
  Printer,
  ShieldAlert,
} from "lucide-react";
import { useCurrentPatient } from "@/hooks/usePatientData";
import { useNow } from "@/hooks/useNow";
import { patientsApi } from "@/lib/api/patients";
import { ApiError } from "@/lib/http";
import { formatDateTime, timeAgo } from "@/lib/utils";
import {
  EmergencyCardFaces,
  EmergencyCardPrintSheet,
} from "@/components/emergency/EmergencyCardFaces";
import {
  faceDataFromPrint,
  PRINT_STATUS_LABEL,
} from "@/components/emergency/cardData";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Field, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import {
  EmptyState,
  ErrorState,
  PageHeader,
  Spinner,
} from "@/components/ui/Feedback";
import type { CardScanKind } from "@/types/api";

const SCAN_KIND: Record<
  CardScanKind,
  { label: string; tone: "info" | "brand" | "danger" }
> = {
  PUBLIC: { label: "Public page viewed", tone: "info" },
  CLINICAL: { label: "Scanned by a facility", tone: "brand" },
  BREAK_GLASS: { label: "Emergency access", tone: "danger" },
};

function ScanLog({ patientId }: { patientId: string }) {
  const [page, setPage] = useState(0);
  const scans = useQuery({
    queryKey: ["card-scans", patientId, page],
    queryFn: () => patientsApi.cardScans(patientId, page, 10),
  });
  return (
    <Card>
      <CardContent>
        <h2 className="flex items-center gap-2 text-lg font-semibold text-ink-950">
          <History className="h-5 w-5 text-brand-600" aria-hidden="true" /> Who
          viewed your card
        </h2>
        <p className="mt-1 text-sm text-ink-500">
          Every scan is logged. If you don’t recognise one, report your card
          lost.
        </p>
        <div className="mt-4 space-y-2">
          {scans.isLoading && <Spinner />}
          {scans.error && (
            <ErrorState
              message={scans.error.message}
              onRetry={() => scans.refetch()}
            />
          )}
          {scans.data && !scans.data.content.length && (
            <EmptyState
              icon={Eye}
              title="No scans yet"
              description="Views of your emergency page and facility scans will appear here."
            />
          )}
          {scans.data?.content.map((s) => {
            const kind = SCAN_KIND[s.kind] ?? {
              label: s.kind,
              tone: "info" as const,
            };
            return (
              <div
                key={s.id}
                className="flex flex-col gap-1 rounded-xl border border-ink-100 p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={kind.tone}>{kind.label}</Badge>
                  {s.tenantName && (
                    <span className="text-sm text-ink-700">{s.tenantName}</span>
                  )}
                </div>
                <span
                  className="text-xs text-ink-500"
                  title={formatDateTime(s.scannedAt)}
                >
                  {timeAgo(s.scannedAt)}
                </span>
              </div>
            );
          })}
        </div>
        {scans.data && scans.data.totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between">
            <Button
              size="sm"
              variant="ghost"
              disabled={scans.data.first}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              icon={<ChevronLeft className="h-4 w-4" />}
            >
              Newer
            </Button>
            <span className="text-xs text-ink-500">
              Page {page + 1} of {scans.data.totalPages}
            </span>
            <Button
              size="sm"
              variant="ghost"
              disabled={scans.data.last}
              onClick={() => setPage((p) => p + 1)}
            >
              Older <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function AccessGrants({ patientId }: { patientId: string }) {
  const now = useNow();
  const grants = useQuery({
    queryKey: ["access-grants", patientId],
    queryFn: () => patientsApi.accessGrants(patientId),
  });
  return (
    <Card>
      <CardContent>
        <h2 className="flex items-center gap-2 text-lg font-semibold text-ink-950">
          <ShieldAlert className="h-5 w-5 text-brand-600" aria-hidden="true" />{" "}
          Emergency access by doctors
        </h2>
        <p className="mt-1 text-sm text-ink-500">
          When a doctor can’t scan your card in an emergency, they can open your
          records for 24 hours after giving a reason. Each time is listed here.
        </p>
        <div className="mt-4 space-y-2">
          {grants.isLoading && <Spinner />}
          {grants.error && (
            <ErrorState
              message={grants.error.message}
              onRetry={() => grants.refetch()}
            />
          )}
          {grants.data && !grants.data.length && (
            <EmptyState icon={ShieldAlert} title="No emergency access so far" />
          )}
          {grants.data?.map((g) => {
            const active = new Date(g.expiresAt).getTime() > now;
            return (
              <div key={g.id} className="rounded-xl border border-ink-100 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-ink-900">
                    {formatDateTime(g.createdAt)}
                  </span>
                  <Badge tone={active ? "warning" : "neutral"}>
                    {active
                      ? `Active until ${formatDateTime(g.expiresAt)}`
                      : "Expired"}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-ink-600">Reason: {g.reason}</p>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

export default function EmergencyCardPage() {
  const { data: patient } = useCurrentPatient();
  const qc = useQueryClient();
  const [lostOpen, setLostOpen] = useState(false);
  const [lostReason, setLostReason] = useState("");
  const [busy, setBusy] = useState<"lost" | "order" | null>(null);
  const card = useQuery({
    queryKey: ["emergency-card", patient?.id],
    queryFn: () => patientsApi.emergencyCard(patient!.id),
    enabled: !!patient?.id,
  });
  const print = useQuery({
    queryKey: ["card-print-data", patient?.id, card.data?.cardId],
    queryFn: () => patientsApi.cardPrintData(patient!.id),
    enabled: !!patient?.id && !!card.data,
  });

  const refresh = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["emergency-card", patient?.id] }),
      qc.invalidateQueries({ queryKey: ["card-print-data"] }),
      qc.invalidateQueries({ queryKey: ["card-scans", patient?.id] }),
    ]);

  async function reportLost() {
    if (!patient) return;
    setBusy("lost");
    try {
      await patientsApi.reportCardLost(patient.id, lostReason);
      toast.success(
        "Old card blocked. A new card has been issued and ordered for printing.",
      );
      setLostOpen(false);
      setLostReason("");
      await refresh();
    } catch (e) {
      toast.error(
        e instanceof ApiError ? e.message : "Could not report the card lost.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function orderPrint() {
    if (!patient) return;
    setBusy("order");
    try {
      await patientsApi.orderCardPrint(patient.id);
      toast.success(
        "Printed card ordered. We’ll let you know when it’s ready.",
      );
      await refresh();
    } catch (e) {
      toast.error(
        e instanceof ApiError ? e.message : "Could not order a printed card.",
      );
    } finally {
      setBusy(null);
    }
  }

  const c = card.data;
  const faces = print.data ? faceDataFromPrint(print.data) : null;
  const canOrder =
    c?.status === "ACTIVE" &&
    (c.printStatus === "NOT_REQUESTED" || c.printStatus === "DELIVERED");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Emergency"
        title="My emergency card"
        description="Carry this card in your wallet. Anyone can scan it with a phone camera to see the emergency details you chose to share."
      />
      {card.isLoading && (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      )}
      {card.error && (
        <ErrorState
          message={card.error.message}
          onRetry={() => card.refetch()}
        />
      )}
      {c && (
        <>
          <Card>
            <CardContent className="space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={c.status === "ACTIVE" ? "success" : "danger"}>
                  {c.status === "ACTIVE" ? "Active" : c.status}
                </Badge>
                <Badge tone="info">
                  Printed card:{" "}
                  {PRINT_STATUS_LABEL[c.printStatus] ?? c.printStatus}
                </Badge>
                <span className="text-sm text-ink-500">
                  Issued {formatDateTime(c.issuedAt)} · {c.scanCount} scan
                  {c.scanCount === 1 ? "" : "s"}
                  {c.lastScannedAt ? ` · last ${timeAgo(c.lastScannedAt)}` : ""}
                </span>
              </div>
              {print.isLoading && (
                <div className="flex justify-center py-10">
                  <Spinner />
                </div>
              )}
              {print.error && (
                <ErrorState
                  message={print.error.message}
                  onRetry={() => print.refetch()}
                />
              )}
              {faces && (
                <EmergencyCardFaces
                  data={faces}
                  invalidLabel={c.status !== "ACTIVE" ? c.status : undefined}
                />
              )}
              {faces && c.status === "ACTIVE" && (
                <EmergencyCardPrintSheet data={faces} />
              )}
              <div className="flex flex-wrap gap-2">
                <Button
                  icon={<Printer className="h-4 w-4" />}
                  disabled={!faces || c.status !== "ACTIVE"}
                  onClick={() => window.print()}
                >
                  Print at home
                </Button>
                <Button
                  variant="outline"
                  icon={<PackageCheck className="h-4 w-4" />}
                  loading={busy === "order"}
                  disabled={!canOrder || !!busy}
                  onClick={orderPrint}
                >
                  {c.printStatus === "ORDERED"
                    ? "Printed card ordered"
                    : c.printStatus === "PRINTED"
                      ? "Card printed — on its way"
                      : "Order a printed card"}
                </Button>
                <Button
                  variant="ghost"
                  icon={<Copy className="h-4 w-4" />}
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(c.cardUrl);
                      toast.success("Card link copied.");
                    } catch {
                      toast.error("Couldn’t copy the link.");
                    }
                  }}
                >
                  Copy card link
                </Button>
                <Button
                  variant="danger"
                  className="sm:ml-auto"
                  icon={<AlertOctagon className="h-4 w-4" />}
                  disabled={!!busy}
                  onClick={() => setLostOpen(true)}
                >
                  Report lost or stolen
                </Button>
              </div>
              <p className="text-xs leading-5 text-ink-500">
                Printing at home? Use card stock and print at 100% (“Actual
                size”) with no margins: page 1 is the front, page 2 the back.
                Choose what the card reveals in{" "}
                <Link
                  href="/patient/emergency"
                  className="font-medium text-brand-600 underline"
                >
                  Emergency information
                </Link>
                .
              </p>
            </CardContent>
          </Card>
          {patient && (
            <div className="grid gap-6 xl:grid-cols-2">
              <ScanLog patientId={patient.id} />
              <AccessGrants patientId={patient.id} />
            </div>
          )}
        </>
      )}
      <Modal
        isOpen={lostOpen}
        onClose={() => busy !== "lost" && setLostOpen(false)}
        title="Report your card lost or stolen?"
        description="Your current card stops working immediately — anyone who scans it will see that it’s no longer valid. A new card with a new code is issued and ordered for printing."
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setLostOpen(false)}
              disabled={busy === "lost"}
            >
              Keep my card
            </Button>
            <Button
              variant="danger"
              loading={busy === "lost"}
              onClick={reportLost}
            >
              Block card and issue a new one
            </Button>
          </>
        }
      >
        <Field label="What happened?" hint="Optional.">
          <Textarea
            maxLength={300}
            value={lostReason}
            onChange={(e) => setLostReason(e.target.value)}
            placeholder="e.g. Lost my wallet on the bus."
          />
        </Field>
      </Modal>
    </div>
  );
}
