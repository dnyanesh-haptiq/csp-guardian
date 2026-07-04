import { RiskLevel } from "./types";

interface RiskInfo {
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
  description: string;
}

export const RISK_INFO: Record<RiskLevel, RiskInfo> = {
  critical: {
    label: "Critical",
    color: "text-red-700",
    bgColor: "bg-red-100",
    borderColor: "border-red-300",
    description: "Severe vulnerability that should be fixed immediately",
  },
  high: {
    label: "High",
    color: "text-orange-700",
    bgColor: "bg-orange-100",
    borderColor: "border-orange-300",
    description: "Significant security risk that needs attention",
  },
  medium: {
    label: "Medium",
    color: "text-yellow-700",
    bgColor: "bg-yellow-100",
    borderColor: "border-yellow-300",
    description: "Moderate risk that should be addressed",
  },
  low: {
    label: "Low",
    color: "text-blue-700",
    bgColor: "bg-blue-100",
    borderColor: "border-blue-300",
    description: "Minor issue with limited security impact",
  },
  info: {
    label: "Info",
    color: "text-slate-700",
    bgColor: "bg-slate-100",
    borderColor: "border-slate-300",
    description: "Informational finding or best practice suggestion",
  },
};

export function getGradeColor(grade: string): { text: string; bg: string } {
  switch (grade) {
    case "A":
      return { text: "text-green-700", bg: "bg-green-100" };
    case "B":
      return { text: "text-lime-700", bg: "bg-lime-100" };
    case "C":
      return { text: "text-yellow-700", bg: "bg-yellow-100" };
    case "D":
      return { text: "text-orange-700", bg: "bg-orange-100" };
    case "E":
    case "F":
      return { text: "text-red-700", bg: "bg-red-100" };
    default:
      return { text: "text-slate-700", bg: "bg-slate-100" };
  }
}

export function getScoreColor(score: number): string {
  if (score >= 80) return "text-green-600";
  if (score >= 60) return "text-yellow-600";
  if (score >= 40) return "text-orange-600";
  return "text-red-600";
}
