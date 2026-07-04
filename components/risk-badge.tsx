"use client";

import { RiskLevel } from "@/lib/types";
import { RISK_INFO } from "@/lib/risk-utils";

interface RiskBadgeProps {
  risk: RiskLevel;
  size?: "sm" | "md";
}

export function RiskBadge({ risk, size = "md" }: RiskBadgeProps) {
  const info = RISK_INFO[risk];
  const sizeClasses = size === "sm" ? "text-xs px-2 py-0.5" : "text-sm px-2.5 py-1";

  return (
    <span
      className={`inline-flex items-center font-medium rounded-full ${sizeClasses} ${info.bgColor} ${info.color}`}
    >
      {info.label}
    </span>
  );
}
