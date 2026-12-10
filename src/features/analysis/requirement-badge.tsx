"use client";

import { CheckCircle2, CircleDashed, CircleDot } from "lucide-react";
import { Badge } from "@/components/ui/primitives";
import type { RequirementStatus } from "@/schemas/analysis";

const STATUS_CONFIG: Record<
  RequirementStatus,
  { label: string; className: string; Icon: typeof CheckCircle2 }
> = {
  matched: {
    label: "Matched",
    className: "status-matched",
    Icon: CheckCircle2,
  },
  partial: {
    label: "Partial match",
    className: "status-partial",
    Icon: CircleDot,
  },
  not_evidenced: {
    label: "Not evidenced",
    className: "status-not_evidenced",
    Icon: CircleDashed,
  },
};

export function RequirementStatusBadge({
  status,
}: {
  status: RequirementStatus;
}) {
  const { label, className, Icon } = STATUS_CONFIG[status];
  return (
    <Badge className={`status-badge ${className}`}>
      <Icon size={12} aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}
