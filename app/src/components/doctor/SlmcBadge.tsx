import { BadgeCheck, Clock3 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { formatDate } from "@/lib/utils";
import type { DoctorDto } from "@/types/api";

export function SlmcBadge({
  doctor,
  showPending = true,
}: {
  doctor: Pick<DoctorDto, "slmcVerified" | "slmcVerifiedAt">;
  showPending?: boolean;
}) {
  if (doctor.slmcVerified)
    return (
      <span
        title={
          doctor.slmcVerifiedAt
            ? `Verified ${formatDate(doctor.slmcVerifiedAt)}`
            : undefined
        }
      >
        <Badge tone="success">
          <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" /> SLMC
          verified
        </Badge>
      </span>
    );
  if (!showPending) return null;
  return (
    <Badge tone="warning">
      <Clock3 className="h-3.5 w-3.5" aria-hidden="true" /> Verification pending
    </Badge>
  );
}
