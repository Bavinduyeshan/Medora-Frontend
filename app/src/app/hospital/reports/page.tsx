"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { FileBarChart, Download, Plus, Clock3, Loader2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useGenerateReport, useTenantReports } from "@/hooks/useHospitalData";
import {
  PageHeader,
  EmptyState,
  Spinner,
  ErrorState,
} from "@/components/ui/Feedback";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { formatDateTime } from "@/lib/utils";
import { ApiError } from "@/lib/http";
import { reportsApi } from "@/lib/api/reports";
import {
  blobErrorMessage,
  filenameFromDisposition,
  saveBlob,
} from "@/lib/download";
import type { ReportDto, ReportStatus } from "@/types/api";

const STATUS_TONE: Record<
  ReportStatus,
  "brand" | "success" | "warning" | "danger" | "neutral"
> = {
  PENDING: "neutral",
  PROCESSING: "warning",
  COMPLETED: "success",
  FAILED: "danger",
};

export default function HospitalReportsPage() {
  const { user } = useAuth();
  const tenantId = user?.tenantId ?? undefined;
  const {
    data: reports,
    isLoading,
    error,
    refetch,
  } = useTenantReports(tenantId);
  const generateReport = useGenerateReport();

  const onGenerate = async () => {
    if (!tenantId) return;
    try {
      await generateReport.mutateAsync({
        reportType: "TENANT_ACTIVITY",
        tenantId,
      });
      toast.success("Report requested. It will be ready in a moment.");
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Could not prepare report.",
      );
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Insights"
        title="Facility Reports"
        description="Prepare simple summaries for facility activity, team reviews, and operational planning."
        actions={
          <Button
            icon={<Plus className="h-4 w-4" />}
            loading={generateReport.isPending}
            onClick={onGenerate}
          >
            Prepare report
          </Button>
        }
      />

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
      {!isLoading && !error && (!reports || reports.length === 0) && (
        <EmptyState
          icon={FileBarChart}
          title="No reports yet"
          description="Prepare your first facility report when you are ready."
        />
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {reports?.map((r) => (
          <ReportCard key={r.id} report={r} />
        ))}
      </div>
    </div>
  );
}

const POLL_MAX_ATTEMPTS = 60;

/** 1s, 2s, 4s, 8s, then every 15s (v2 §10: reports generate asynchronously). */
function reportPollDelay(attempt: number) {
  return Math.min(1000 * 2 ** attempt, 15_000);
}

function ReportCard({ report: initial }: { report: ReportDto }) {
  const qc = useQueryClient();
  const [downloading, setDownloading] = useState<"csv" | "json" | null>(null);
  const pending = (s?: ReportStatus) => s === "PENDING" || s === "PROCESSING";
  const live = useQuery({
    queryKey: ["report", initial.id],
    queryFn: async () => {
      const next = await reportsApi.getById(initial.id);
      if (!pending(next.status))
        void qc.invalidateQueries({ queryKey: ["tenant-reports"] });
      return next;
    },
    initialData: initial,
    enabled: pending(initial.status),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      const attempts = query.state.dataUpdateCount;
      if (!pending(status) || attempts > POLL_MAX_ATTEMPTS) return false;
      return reportPollDelay(attempts);
    },
    refetchIntervalInBackground: false,
  });
  const r = live.data ?? initial;

  async function download(format: "csv" | "json") {
    setDownloading(format);
    try {
      const { blob, disposition } = await reportsApi.export(r.id, format);
      saveBlob(
        blob,
        filenameFromDisposition(disposition, `medora-report-${r.id}.${format}`),
      );
    } catch (e) {
      toast.error(await blobErrorMessage(e, "Could not download this report."));
    } finally {
      setDownloading(null);
    }
  }

  return (
    <Card className="border-brand-100/70 transition-all hover:shadow-sm hover:border-brand-200">
      <CardContent>
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
              <FileBarChart className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink-950">
                {r.reportType.replaceAll("_", " ")}
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-ink-500">
                <Clock3 className="h-3.5 w-3.5" /> Requested{" "}
                {formatDateTime(r.createdAt)}
              </p>
            </div>
          </div>
          <Badge tone={STATUS_TONE[r.status]}>{r.status}</Badge>
        </div>
        {pending(r.status) && (
          <p
            role="status"
            className="mt-4 flex items-center gap-2 text-sm text-ink-500"
          >
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Preparing your report… this page updates automatically.
          </p>
        )}
        {r.resultSummary && (
          <p className="mt-4 text-sm text-ink-600">{r.resultSummary}</p>
        )}
        {r.status === "FAILED" && (
          <p
            role="alert"
            className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700"
          >
            {r.failureReason || "This report couldn’t be generated. Try again."}
          </p>
        )}
        {r.status === "COMPLETED" && (
          <div className="mt-4 space-y-3">
            {r.payload && (
              <details>
                <summary className="cursor-pointer text-sm font-medium text-brand-700">
                  View report data
                </summary>
                <pre className="mt-3 max-h-80 overflow-auto rounded-xl bg-ink-50 p-4 text-xs">
                  {JSON.stringify(r.payload, null, 2)}
                </pre>
              </details>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                loading={downloading === "csv"}
                disabled={!!downloading}
                icon={<Download className="h-4 w-4" />}
                onClick={() => download("csv")}
              >
                Download CSV
              </Button>
              <Button
                size="sm"
                variant="outline"
                loading={downloading === "json"}
                disabled={!!downloading}
                icon={<Download className="h-4 w-4" />}
                onClick={() => download("json")}
              >
                Download JSON
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
