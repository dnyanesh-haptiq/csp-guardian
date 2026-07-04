"use client";

import { useState } from "react";
import { CSPIssue } from "@/lib/types";
import { RiskBadge } from "./risk-badge";
import { getImpactForIssue, getImprovementSteps } from "@/lib/best-practices";

interface IssueCardProps {
  issue: CSPIssue;
}

export function IssueCard({ issue }: IssueCardProps) {
  const [expanded, setExpanded] = useState(false);
  const impactInfo = getImpactForIssue(issue.issue);
  const improvementSteps = getImprovementSteps(issue.directive, issue.issue);

  return (
    <div className="border border-slate-200 rounded-lg overflow-hidden">
      {/* Header - Always visible */}
      <div
        className="p-4 cursor-pointer hover:bg-slate-50 transition-colors"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-start justify-between gap-3 mb-2">
          <div className="flex items-center gap-2 flex-wrap">
            <code className="text-sm font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
              {issue.directive}
            </code>
            <RiskBadge risk={issue.risk} size="sm" />
          </div>
          <svg
            className={`w-5 h-5 text-slate-400 transition-transform ${
              expanded ? "rotate-180" : ""
            }`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 9l-7 7-7-7"
            />
          </svg>
        </div>

        <h4 className="font-medium text-slate-900 mb-2">{issue.issue}</h4>

        <div className="text-sm">
          <span className="text-slate-500">Impact: </span>
          <span className="text-slate-600">{issue.impact}</span>
        </div>
      </div>

      {/* Expanded Content */}
      {expanded && (
        <div className="border-t border-slate-200 bg-slate-50">
          {/* Detailed Impact Analysis */}
          {impactInfo && (
            <div className="p-4 border-b border-slate-200">
              <h5 className="text-sm font-semibold text-red-700 mb-3 flex items-center gap-2">
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                  />
                </svg>
                Impact Analysis
              </h5>

              <div className="space-y-3">
                {/* Possible Attacks */}
                <div>
                  <p className="text-xs font-medium text-slate-500 mb-1">
                    Possible Attacks
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {impactInfo.attacks.map((attack, idx) => (
                      <span
                        key={idx}
                        className="text-xs px-2 py-1 bg-red-100 text-red-700 rounded"
                      >
                        {attack}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Severity Explanation */}
                <div>
                  <p className="text-xs font-medium text-slate-500 mb-1">
                    Why It&apos;s Dangerous
                  </p>
                  <p className="text-sm text-slate-700">{impactInfo.severity}</p>
                </div>

                {/* Real World Example */}
                <div>
                  <p className="text-xs font-medium text-slate-500 mb-1">
                    Real-World Example
                  </p>
                  <div className="bg-white p-2 rounded border border-slate-200">
                    <code className="text-xs text-slate-700 break-all">
                      {impactInfo.realWorldExample}
                    </code>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Improvement Steps */}
          <div className="p-4">
            <h5 className="text-sm font-semibold text-green-700 mb-3 flex items-center gap-2">
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              How to Fix
            </h5>

            <div className="space-y-3">
              {improvementSteps.map((step) => (
                <div key={step.step} className="flex gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-green-100 text-green-700 text-xs font-medium flex items-center justify-center">
                    {step.step}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-slate-700">{step.action}</p>
                    {step.code && (
                      <pre className="mt-1.5 p-2 bg-slate-900 text-green-400 text-xs rounded overflow-x-auto">
                        <code>{step.code}</code>
                      </pre>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Quick Fix */}
            <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-xs font-medium text-green-700 mb-1">
                Quick Recommendation
              </p>
              <p className="text-sm text-green-800">{issue.recommendation}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
