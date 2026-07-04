"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { AnalysisResult, RiskLevel } from "@/lib/types";
import { getGradeColor } from "@/lib/risk-utils";
import { DirectiveCard } from "@/components/directive-card";
import { IssueCard } from "@/components/issue-card";
import { SecurityHeaders } from "@/components/security-headers";
import { BestPracticesSection } from "@/components/best-practices";
import { ComponentMapper } from "@/components/component-mapper";

function AnalyzeContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const url = searchParams.get("url");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [activeTab, setActiveTab] = useState<"issues" | "directives" | "headers" | "best-practices" | "components">("issues");

  useEffect(() => {
    if (!url) {
      router.push("/");
      return;
    }

    const analyze = async () => {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Analysis failed");
        }

        setResult(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "An error occurred");
      } finally {
        setLoading(false);
      }
    };

    analyze();
  }, [url, router]);

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-4">
        <div className="text-center">
          <svg
            className="animate-spin w-12 h-12 text-slate-400 mx-auto mb-4"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
              fill="none"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
            />
          </svg>
          <p className="text-slate-600">Analyzing CSP headers...</p>
          <p className="text-sm text-slate-400 mt-1">{url}</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-4">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
            <svg
              className="w-8 h-8 text-red-600"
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
          </div>
          <h2 className="text-xl font-semibold text-slate-900 mb-2">
            Analysis Failed
          </h2>
          <p className="text-slate-600 mb-4">{error}</p>
          <button
            onClick={() => router.push("/")}
            className="px-4 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800"
          >
            Try Another URL
          </button>
        </div>
      </div>
    );
  }

  if (!result) return null;

  const gradeColors = result.csp ? getGradeColor(result.csp.grade) : null;

  // Count issues by severity
  const issueCounts: Partial<Record<RiskLevel, number>> = result.csp?.issues.reduce(
    (acc, issue) => {
      acc[issue.risk] = (acc[issue.risk] || 0) + 1;
      return acc;
    },
    {} as Partial<Record<RiskLevel, number>>
  ) || {};

  return (
    <div className="flex-1 flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <button
              onClick={() => router.push("/")}
              className="flex items-center gap-2 text-slate-600 hover:text-slate-900"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 19l-7-7 7-7"
                />
              </svg>
              <span className="font-medium">CSP Guardian</span>
            </button>
            <span className="text-sm text-slate-500">
              {new Date(result.timestamp).toLocaleString()}
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 bg-slate-50">
        <div className="max-w-6xl mx-auto px-4 py-6">
          {/* URL & Score Summary */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 mb-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm text-slate-500 mb-1">Analyzed URL</p>
                <p className="font-medium text-slate-900 truncate">{result.url}</p>
              </div>

              {result.hasCSP && result.csp ? (
                <div className="flex items-center gap-6">
                  {/* Score */}
                  <div className="text-center">
                    <p className="text-sm text-slate-500 mb-1">Score</p>
                    <p className="text-3xl font-bold text-slate-900">
                      {result.csp.score}
                      <span className="text-lg text-slate-400">/100</span>
                    </p>
                  </div>

                  {/* Grade */}
                  <div className="text-center">
                    <p className="text-sm text-slate-500 mb-1">Grade</p>
                    <span
                      className={`inline-flex items-center justify-center w-12 h-12 rounded-lg text-2xl font-bold ${gradeColors?.bg} ${gradeColors?.text}`}
                    >
                      {result.csp.grade}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 px-4 py-2 bg-red-100 text-red-700 rounded-lg">
                  <svg
                    className="w-5 h-5"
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
                  <span className="font-medium">No CSP Header Found</span>
                </div>
              )}
            </div>

            {/* Issue Summary */}
            {result.csp && result.csp.issues.length > 0 && (
              <div className="flex flex-wrap gap-3 mt-4 pt-4 border-t border-slate-100">
                {issueCounts.critical && (
                  <span className="text-sm px-2 py-1 bg-red-100 text-red-700 rounded">
                    {issueCounts.critical} Critical
                  </span>
                )}
                {issueCounts.high && (
                  <span className="text-sm px-2 py-1 bg-orange-100 text-orange-700 rounded">
                    {issueCounts.high} High
                  </span>
                )}
                {issueCounts.medium && (
                  <span className="text-sm px-2 py-1 bg-yellow-100 text-yellow-700 rounded">
                    {issueCounts.medium} Medium
                  </span>
                )}
                {issueCounts.low && (
                  <span className="text-sm px-2 py-1 bg-blue-100 text-blue-700 rounded">
                    {issueCounts.low} Low
                  </span>
                )}
                {issueCounts.info && (
                  <span className="text-sm px-2 py-1 bg-slate-100 text-slate-700 rounded">
                    {issueCounts.info} Info
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Tabs */}
          <div className="flex gap-1 mb-4 bg-white rounded-lg p-1 border border-slate-200 w-fit">
            <button
              onClick={() => setActiveTab("issues")}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === "issues"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Issues ({result.csp?.issues.length || 0})
            </button>
            <button
              onClick={() => setActiveTab("directives")}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === "directives"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Directives ({result.csp?.directives.length || 0})
            </button>
            <button
              onClick={() => setActiveTab("headers")}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === "headers"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Security Headers
            </button>
            <button
              onClick={() => setActiveTab("best-practices")}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === "best-practices"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Best Practices
            </button>
            <button
              onClick={() => setActiveTab("components")}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === "components"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Components
            </button>
          </div>

          {/* Tab Content */}
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            {activeTab === "issues" && (
              <div>
                <h3 className="text-lg font-semibold text-slate-900 mb-4">
                  Security Issues
                </h3>
                {result.csp && result.csp.issues.length > 0 ? (
                  <div className="space-y-3">
                    {result.csp.issues
                      .sort((a, b) => {
                        const order: RiskLevel[] = ["critical", "high", "medium", "low", "info"];
                        return order.indexOf(a.risk) - order.indexOf(b.risk);
                      })
                      .map((issue, idx) => (
                        <IssueCard key={idx} issue={issue} />
                      ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-3">
                      <svg
                        className="w-6 h-6 text-green-600"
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
                    </div>
                    <p className="text-slate-600">
                      {result.hasCSP
                        ? "No issues detected in the CSP!"
                        : "No CSP header to analyze"}
                    </p>
                  </div>
                )}
              </div>
            )}

            {activeTab === "directives" && (
              <div>
                <h3 className="text-lg font-semibold text-slate-900 mb-4">
                  CSP Directives
                </h3>
                {result.csp && result.csp.directives.length > 0 ? (
                  <div className="grid gap-3 md:grid-cols-2">
                    {result.csp.directives.map((directive, idx) => (
                      <DirectiveCard key={idx} directive={directive} />
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-500 text-center py-8">
                    No CSP directives found
                  </p>
                )}
              </div>
            )}

            {activeTab === "headers" && (
              <div>
                <h3 className="text-lg font-semibold text-slate-900 mb-4">
                  Other Security Headers
                </h3>
                <SecurityHeaders headers={result.otherSecurityHeaders} />
              </div>
            )}

            {activeTab === "best-practices" && (
              <div>
                <h3 className="text-lg font-semibold text-slate-900 mb-4">
                  Best Practices Compliance
                </h3>
                <BestPracticesSection csp={result.csp} />
              </div>
            )}

            {activeTab === "components" && (
              <div>
                <h3 className="text-lg font-semibold text-slate-900 mb-4">
                  Page Components & CSP Mapping
                </h3>
                <p className="text-sm text-slate-600 mb-4">
                  This section shows all resources detected on the page and which CSP directive controls them.
                  Green items are allowed by the current CSP, red items would be blocked.
                </p>
                <ComponentMapper result={result} />
              </div>
            )}
          </div>

          {/* Raw CSP */}
          {result.csp && (
            <div className="mt-6 bg-white rounded-xl border border-slate-200 p-6">
              <h3 className="text-lg font-semibold text-slate-900 mb-3">
                Raw CSP Header
              </h3>
              <pre className="bg-slate-50 p-4 rounded-lg text-sm text-slate-700 overflow-x-auto whitespace-pre-wrap break-all font-mono">
                {result.csp.raw}
              </pre>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default function AnalyzePage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center">
          <div className="animate-spin w-8 h-8 border-4 border-slate-200 border-t-slate-900 rounded-full" />
        </div>
      }
    >
      <AnalyzeContent />
    </Suspense>
  );
}
