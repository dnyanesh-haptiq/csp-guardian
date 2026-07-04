"use client";

import { BEST_PRACTICES, BestPractice } from "@/lib/best-practices";
import { ParsedCSP } from "@/lib/types";
import { RiskBadge } from "./risk-badge";

interface BestPracticesSectionProps {
  csp: ParsedCSP | null;
}

export function BestPracticesSection({ csp }: BestPracticesSectionProps) {
  const directiveNames = csp?.directives.map((d) => d.name) || [];
  const directiveValues = csp?.directives.flatMap((d) => d.values) || [];

  // Check which best practices are met
  const practiceStatus = BEST_PRACTICES.map((practice) => {
    let status: "pass" | "fail" | "partial" = "fail";

    // Check if directive exists
    const hasDirective = directiveNames.includes(practice.directive);

    if (practice.id === "use-default-src") {
      status = hasDirective ? "pass" : "fail";
    } else if (practice.id === "block-object-src") {
      const objectSrc = csp?.directives.find((d) => d.name === "object-src");
      status = objectSrc?.values.includes("'none'") ? "pass" : hasDirective ? "partial" : "fail";
    } else if (practice.id === "restrict-base-uri") {
      status = hasDirective ? "pass" : "fail";
    } else if (practice.id === "prevent-clickjacking") {
      status = hasDirective ? "pass" : "fail";
    } else if (practice.id === "restrict-form-action") {
      status = hasDirective ? "pass" : "fail";
    } else if (practice.id === "avoid-unsafe-inline") {
      const scriptSrc = csp?.directives.find((d) => d.name === "script-src");
      const hasUnsafeInline = scriptSrc?.values.includes("'unsafe-inline'");
      const hasNonceOrHash = scriptSrc?.values.some(
        (v) => v.startsWith("'nonce-") || v.startsWith("'sha")
      );
      status = hasUnsafeInline ? "fail" : hasNonceOrHash ? "pass" : "partial";
    } else if (practice.id === "avoid-unsafe-eval") {
      const hasUnsafeEval = directiveValues.includes("'unsafe-eval'");
      status = hasUnsafeEval ? "fail" : "pass";
    } else if (practice.id === "use-strict-dynamic") {
      const hasStrictDynamic = directiveValues.includes("'strict-dynamic'");
      status = hasStrictDynamic ? "pass" : "partial";
    } else if (practice.id === "upgrade-insecure") {
      status = directiveNames.includes("upgrade-insecure-requests") ? "pass" : "partial";
    } else if (practice.id === "use-report-uri") {
      const hasReporting =
        directiveNames.includes("report-uri") || directiveNames.includes("report-to");
      status = hasReporting ? "pass" : "partial";
    }

    return { practice, status };
  });

  const passCount = practiceStatus.filter((p) => p.status === "pass").length;
  const totalCount = practiceStatus.length;

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="flex items-center justify-between p-4 bg-slate-100 rounded-lg">
        <div>
          <p className="text-sm text-slate-600">Best Practices Score</p>
          <p className="text-2xl font-bold text-slate-900">
            {passCount}/{totalCount}
          </p>
        </div>
        <div className="text-right">
          <p className="text-sm text-slate-600">Compliance</p>
          <p className="text-2xl font-bold text-slate-900">
            {Math.round((passCount / totalCount) * 100)}%
          </p>
        </div>
      </div>

      {/* Practice List */}
      <div className="space-y-2">
        {practiceStatus.map(({ practice, status }) => (
          <PracticeItem key={practice.id} practice={practice} status={status} />
        ))}
      </div>
    </div>
  );
}

interface PracticeItemProps {
  practice: BestPractice;
  status: "pass" | "fail" | "partial";
}

function PracticeItem({ practice, status }: PracticeItemProps) {
  const statusConfig = {
    pass: {
      icon: (
        <svg
          className="w-5 h-5 text-green-600"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M5 13l4 4L19 7"
          />
        </svg>
      ),
      bg: "bg-green-50",
      border: "border-green-200",
      label: "Implemented",
      labelColor: "text-green-700",
    },
    partial: {
      icon: (
        <svg
          className="w-5 h-5 text-yellow-600"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      ),
      bg: "bg-yellow-50",
      border: "border-yellow-200",
      label: "Partial",
      labelColor: "text-yellow-700",
    },
    fail: {
      icon: (
        <svg
          className="w-5 h-5 text-red-600"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M6 18L18 6M6 6l12 12"
          />
        </svg>
      ),
      bg: "bg-red-50",
      border: "border-red-200",
      label: "Missing",
      labelColor: "text-red-700",
    },
  };

  const config = statusConfig[status];

  return (
    <div
      className={`p-4 rounded-lg border ${config.bg} ${config.border}`}
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5">{config.icon}</div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <h4 className="font-medium text-slate-900">{practice.title}</h4>
            <RiskBadge risk={practice.risk} size="sm" />
            <span className={`text-xs font-medium ${config.labelColor}`}>
              {config.label}
            </span>
          </div>
          <p className="text-sm text-slate-600 mb-2">{practice.description}</p>
          <div className="flex items-center gap-2 text-xs">
            <code className="px-2 py-0.5 bg-white rounded border border-slate-200 text-slate-700">
              {practice.directive}
            </code>
            <span className="text-slate-400">→</span>
            <code className="px-2 py-0.5 bg-slate-900 text-green-400 rounded">
              {practice.recommendedValue}
            </code>
          </div>
        </div>
      </div>
    </div>
  );
}
