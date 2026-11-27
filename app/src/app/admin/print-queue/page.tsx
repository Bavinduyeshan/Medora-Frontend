"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, IdCard, Printer } from "lucide-react";
import { patientsApi } from "@/lib/api/patients";
import { ApiError } from "@/lib/http";
import { formatDateTime } from "@/lib/utils";
import { PrintCardModal } from "@/components/emergency/PrintCardModal";
import { PRINT_STATUS_LABEL } from "@/components/emergency/cardData";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import {
  EmptyState,
  ErrorState,
  PageHeader,
  Spinner,
} from "@/components/ui/Feedback";
import type { CardPrintStatus } from "@/types/api";

export default function PrintQueuePage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(0);
  const [printing, setPrinting] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ["print-queue", page],
    queryFn: () => patientsApi.printQueue(page, 20),
  });

  async function setStatus(cardId: string, status: CardPrintStatus) {
    setBusy(`${cardId}:${status}`);
    try {
      await patientsApi.updatePrintStatus(cardId, status);
      toast.success(`Marked as ${PRINT_STATUS_LABEL[status].toLowerCase()}.`);
      await qc.invalidateQueries({ queryKey: ["print-queue"] });
    } catch (e) {
      toast.error(
        e instanceof ApiError ? e.message : "Could not update print status.",
      );
    } finally {
      setBusy(null);
    }
  }

  const items = query.data?.content ?? [];
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Emergency cards"
        title="Card print queue"
        description="Printed cards that patients or facilities have ordered. Print each card, then mark it printed and delivered."
      />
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
      {query.data && !items.length && (
        <EmptyState
          icon={IdCard}
          title="No cards waiting"
          description="Ordered cards will appear here."
        />
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {items.map((item) => (
          <Card key={item.id}>
            <CardContent>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-ink-950">{item.fullName}</p>
                  <p className="font-mono text-sm text-ink-500">
                    {item.patientRef}
                  </p>
                  <p className="mt-1 text-xs text-ink-400">
                    Issued {formatDateTime(item.card.issuedAt)}
                  </p>
                </div>
                <Badge tone="warning">
                  {PRINT_STATUS_LABEL[item.card.printStatus] ??
                    item.card.printStatus}
                </Badge>
              </div>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-ink-100 pt-4">
                <Button
                  size="sm"
                  icon={<Printer className="h-4 w-4" />}
                  onClick={() => setPrinting(item.card.patientId)}
                >
                  Preview & print
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  loading={busy === `${item.id}:PRINTED`}
                  disabled={!!busy}
                  onClick={() => setStatus(item.id, "PRINTED")}
                >
                  Mark printed
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  loading={busy === `${item.id}:DELIVERED`}
                  disabled={!!busy}
                  onClick={() => setStatus(item.id, "DELIVERED")}
                >
                  Mark delivered
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      {query.data && query.data.totalPages > 1 && (
        <div className="flex items-center justify-between gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={query.data.first}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            icon={<ChevronLeft className="h-4 w-4" />}
          >
            Previous
          </Button>
          <span className="text-sm text-ink-500">
            Page {page + 1} of {query.data.totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={query.data.last}
            onClick={() => setPage((p) => p + 1)}
          >
            Next <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
      <PrintCardModal
        patientId={printing}
        isOpen={!!printing}
        onClose={() => setPrinting(null)}
      />
    </div>
  );
}
