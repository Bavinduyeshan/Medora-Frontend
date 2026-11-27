"use client";

import { useState } from "react";
import { FileText } from "lucide-react";
import { toast } from "sonner";
import { tenantsApi } from "@/lib/api/tenants";
import { openSignedUrl } from "@/lib/download";
import { ApiError } from "@/lib/http";
import {
  useApproveTenant,
  useRejectTenant,
  useSuspendTenant,
} from "@/hooks/useAdminData";
import { Button } from "@/components/ui/Button";
import { Field, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import type { TenantDto } from "@/types/api";

export type ReviewAction = "approve" | "reject" | "suspend";

const COPY: Record<
  ReviewAction,
  {
    title: string;
    label: string;
    button: string;
    required: boolean;
    hint: string;
  }
> = {
  approve: {
    title: "Approve",
    label: "Review note",
    button: "Approve facility",
    required: false,
    hint: "Optional. Stored with the decision and visible to the facility.",
  },
  reject: {
    title: "Request updates for",
    label: "What needs to be corrected?",
    button: "Send update request",
    required: true,
    hint: "Required. Emailed to the facility contact.",
  },
  suspend: {
    title: "Suspend",
    label: "Reason for suspension",
    button: "Suspend facility",
    required: true,
    hint: "Required. Staff lose access until the facility is reinstated.",
  },
};

export function ViewLicenceButton({ tenant }: { tenant: TenantDto }) {
  const [busy, setBusy] = useState(false);
  if (!tenant.hasLicenceDocument) return null;
  return (
    <Button
      size="sm"
      variant="outline"
      loading={busy}
      icon={<FileText className="h-3.5 w-3.5" />}
      onClick={async () => {
        setBusy(true);
        try {
          await openSignedUrl(() => tenantsApi.licenceUrl(tenant.id));
        } catch (e) {
          toast.error(
            e instanceof Error ? e.message : "Could not open the licence.",
          );
        } finally {
          setBusy(false);
        }
      }}
    >
      View licence
    </Button>
  );
}

export function TenantReviewModal({
  tenant,
  action,
  onClose,
}: {
  tenant: TenantDto | null;
  action: ReviewAction;
  onClose: () => void;
}) {
  const [note, setNote] = useState("");
  const approve = useApproveTenant();
  const reject = useRejectTenant();
  const suspend = useSuspendTenant();
  const pending = approve.isPending || reject.isPending || suspend.isPending;
  if (!tenant) return null;
  const copy = COPY[action];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!tenant) return;
    try {
      if (action === "approve")
        await approve.mutateAsync({ id: tenant.id, note });
      else if (action === "reject")
        await reject.mutateAsync({ id: tenant.id, reason: note.trim() });
      else await suspend.mutateAsync({ id: tenant.id, reason: note.trim() });
      toast.success(
        action === "approve"
          ? `${tenant.name} approved and activated.`
          : action === "reject"
            ? `${tenant.name} was sent back for updates.`
            : `${tenant.name} was suspended.`,
      );
      setNote("");
      onClose();
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Could not update facility review.",
      );
    }
  }

  return (
    <Modal
      isOpen
      title={`${copy.title} ${tenant.name}`}
      onClose={() => !pending && onClose()}
    >
      <form onSubmit={submit} className="space-y-4">
        {tenant.hasLicenceDocument && (
          <div className="flex items-center justify-between gap-3 rounded-xl bg-ink-50 p-3 text-sm">
            <span className="text-ink-600">
              A licence document was uploaded.
            </span>
            <ViewLicenceButton tenant={tenant} />
          </div>
        )}
        <Field label={copy.label} required={copy.required} hint={copy.hint}>
          <Textarea
            required={copy.required}
            maxLength={1000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
        <Button
          type="submit"
          variant={action === "approve" ? "primary" : "danger"}
          className="w-full"
          loading={pending}
          disabled={copy.required && !note.trim()}
        >
          {copy.button}
        </Button>
      </form>
    </Modal>
  );
}
