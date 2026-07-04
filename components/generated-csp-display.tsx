"use client";

import { useState } from "react";
import { GeneratedCSP, GeneratedDirective, CSPRecommendation } from "@/lib/csp-generator";

interface GeneratedCSPDisplayProps {
  data: GeneratedCSP & {
    url: string;
    timestamp: string;
    resourceSummary: Record<string, number>;
  };
}

export function GeneratedCSPDisplay({ data }: GeneratedCSPDisplayProps) {
  const [activeView, setActiveView] = useState<"policy" | "directives" | "recommendations">("policy");
  const [policyMode, setPolicyMode] = useState<"standard" | "strict" | "report-only">("standard");
  const [copied, setCopied] = useState(false);

  const getCurrentPolicy = () => {
    switch (policyMode) {
      case "strict":
        return data.strictMode;
      case "report-only":
        return data.reportOnlyMode;
      default:
        return data.policy;
    }
  };

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(getCurrentPolicy());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for older browsers
      const textArea = document.createElement("textarea");
      textArea.value = getCurrentPolicy();
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand("copy");
      document.body.removeChild(textArea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const formatPolicyForDisplay = (policy: string) => {
    return policy
      .split(";")
      .map((d) => d.trim())
      .filter((d) => d)
      .map((directive, index) => {
        const [name, ...values] = directive.split(" ");
        return (
          <div key={index} className="mb-2">
            <span className="text-emerald-400 font-semibold">{name}</span>
            {values.length > 0 && (
              <span className="text-slate-300"> {values.join(" ")}</span>
            )}
            <span className="text-slate-500">;</span>
          </div>
        );
      });
  };

  return (
    <div className="space-y-6">
      {/* Resource Summary */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
        <h3 className="text-sm font-medium text-slate-700 mb-3">Resources Detected</h3>
        <div className="flex flex-wrap gap-2">
          {Object.entries(data.resourceSummary).map(([type, count]) => (
            <span
              key={type}
              className="px-3 py-1 bg-white border border-slate-200 rounded-full text-sm"
            >
              <span className="font-medium text-slate-700">{count}</span>
              <span className="text-slate-500 ml-1">{type}</span>
            </span>
          ))}
          {Object.keys(data.resourceSummary).length === 0 && (
            <span className="text-slate-500 text-sm">No external resources detected</span>
          )}
        </div>
      </div>

      {/* View Tabs */}
      <div className="border-b border-slate-200">
        <nav className="flex gap-4">
          {[
            { id: "policy", label: "Generated Policy" },
            { id: "directives", label: "Directives" },
            { id: "recommendations", label: "Recommendations" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveView(tab.id as typeof activeView)}
              className={`pb-3 px-1 text-sm font-medium border-b-2 transition-colors ${
                activeView === tab.id
                  ? "border-emerald-500 text-emerald-600"
                  : "border-transparent text-slate-500 hover:text-slate-700"
              }`}
            >
              {tab.label}
              {tab.id === "recommendations" && data.recommendations.length > 0 && (
                <span className="ml-2 px-2 py-0.5 bg-amber-100 text-amber-700 text-xs rounded-full">
                  {data.recommendations.length}
                </span>
              )}
            </button>
          ))}
        </nav>
      </div>

      {/* Policy View */}
      {activeView === "policy" && (
        <div className="space-y-4">
          {/* Policy Mode Selector */}
          <div className="flex items-center gap-4">
            <span className="text-sm text-slate-600">Policy Mode:</span>
            <div className="flex gap-2">
              {[
                { id: "standard", label: "Standard" },
                { id: "strict", label: "Strict" },
                { id: "report-only", label: "Report-Only" },
              ].map((mode) => (
                <button
                  key={mode.id}
                  onClick={() => setPolicyMode(mode.id as typeof policyMode)}
                  className={`px-3 py-1.5 text-sm rounded-lg transition-colors ${
                    policyMode === mode.id
                      ? "bg-emerald-100 text-emerald-700 font-medium"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>

          {/* Mode Description */}
          <div className="text-sm text-slate-500">
            {policyMode === "standard" && "Balanced policy with explicit sources for each directive."}
            {policyMode === "strict" && "Uses nonces and strict-dynamic for maximum security."}
            {policyMode === "report-only" && "Logs violations without blocking. Use for testing."}
          </div>

          {/* Policy Display */}
          <div className="relative">
            <div className="bg-slate-900 rounded-lg p-4 overflow-x-auto">
              <div className="font-mono text-sm">
                {formatPolicyForDisplay(getCurrentPolicy())}
              </div>
            </div>
            <button
              onClick={copyToClipboard}
              className="absolute top-3 right-3 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-white text-sm rounded transition-colors flex items-center gap-2"
            >
              {copied ? (
                <>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  Copied!
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                  Copy
                </>
              )}
            </button>
          </div>

          {/* Raw Policy String */}
          <div className="mt-4">
            <details className="group">
              <summary className="cursor-pointer text-sm text-slate-600 hover:text-slate-800">
                View as single-line header
              </summary>
              <div className="mt-2 bg-slate-100 rounded-lg p-3">
                <code className="text-xs text-slate-700 break-all">
                  Content-Security-Policy: {getCurrentPolicy()}
                </code>
              </div>
            </details>
          </div>
        </div>
      )}

      {/* Directives View */}
      {activeView === "directives" && (
        <div className="space-y-3">
          {data.directives.map((directive, index) => (
            <DirectiveItem key={index} directive={directive} />
          ))}
        </div>
      )}

      {/* Recommendations View */}
      {activeView === "recommendations" && (
        <div className="space-y-3">
          {data.recommendations.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              <svg className="w-12 h-12 mx-auto mb-3 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p>No specific recommendations. The generated policy follows best practices.</p>
            </div>
          ) : (
            data.recommendations.map((rec, index) => (
              <RecommendationItem key={index} recommendation={rec} />
            ))
          )}
        </div>
      )}
    </div>
  );
}

function DirectiveItem({ directive }: { directive: GeneratedDirective }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="border border-slate-200 rounded-lg overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full px-4 py-3 bg-white hover:bg-slate-50 flex items-center justify-between text-left transition-colors"
      >
        <div className="flex items-center gap-3">
          <code className="font-mono text-sm font-semibold text-emerald-600">
            {directive.name}
          </code>
          {directive.resourceCount > 0 && (
            <span className="px-2 py-0.5 bg-slate-100 text-slate-600 text-xs rounded">
              {directive.resourceCount} resource{directive.resourceCount !== 1 ? "s" : ""}
            </span>
          )}
          {directive.detectedDomains && directive.detectedDomains.length > 0 && (
            <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 text-xs rounded">
              {directive.detectedDomains.length} domain{directive.detectedDomains.length !== 1 ? "s" : ""}
            </span>
          )}
        </div>
        <svg
          className={`w-5 h-5 text-slate-400 transition-transform ${expanded ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {expanded && (
        <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 space-y-3">
          <div>
            <span className="text-sm font-medium text-slate-600">CSP Values:</span>
            <div className="flex flex-wrap gap-2 mt-1">
              {directive.values.length > 0 ? (
                directive.values.map((value, i) => (
                  <code
                    key={i}
                    className="px-2 py-1 bg-white border border-slate-200 rounded text-sm font-mono"
                  >
                    {value}
                  </code>
                ))
              ) : (
                <span className="text-sm text-slate-400 italic">No values (boolean directive)</span>
              )}
            </div>
          </div>
          
          {/* Show detected domains */}
          {directive.detectedDomains && directive.detectedDomains.length > 0 && (
            <div>
              <span className="text-sm font-medium text-slate-600">Detected External Domains:</span>
              <div className="flex flex-wrap gap-2 mt-1">
                {directive.detectedDomains.map((domain, i) => (
                  <span
                    key={i}
                    className="px-2 py-1 bg-emerald-50 border border-emerald-200 rounded text-sm text-emerald-700"
                  >
                    {domain}
                  </span>
                ))}
              </div>
            </div>
          )}
          
          {/* Show detected resources */}
          {directive.detectedResources && directive.detectedResources.length > 0 && (
            <div>
              <span className="text-sm font-medium text-slate-600">
                Resource URLs ({directive.detectedResources.length}):
              </span>
              <div className="mt-1 max-h-40 overflow-y-auto">
                {directive.detectedResources.slice(0, 10).map((res, i) => (
                  <div key={i} className="text-xs py-1 border-b border-slate-100 last:border-0">
                    <span className="text-slate-400">{res.source}:</span>{" "}
                    <code className="text-slate-600 break-all">{res.url}</code>
                  </div>
                ))}
                {directive.detectedResources.length > 10 && (
                  <div className="text-xs text-slate-400 py-1">
                    ...and {directive.detectedResources.length - 10} more
                  </div>
                )}
              </div>
            </div>
          )}
          
          <div>
            <span className="text-sm font-medium text-slate-600">Reason:</span>
            <p className="text-sm text-slate-700 mt-1">{directive.reason}</p>
          </div>
        </div>
      )}
    </div>
  );
}

function RecommendationItem({ recommendation }: { recommendation: CSPRecommendation }) {
  const typeColors = {
    security: "bg-red-50 border-red-200 text-red-700",
    compatibility: "bg-blue-50 border-blue-200 text-blue-700",
    performance: "bg-amber-50 border-amber-200 text-amber-700",
  };

  const typeIcons = {
    security: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
    ),
    compatibility: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
    performance: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
      </svg>
    ),
  };

  return (
    <div className={`border rounded-lg p-4 ${typeColors[recommendation.type]}`}>
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 mt-0.5">{typeIcons[recommendation.type]}</div>
        <div>
          <h4 className="font-medium">{recommendation.title}</h4>
          <p className="text-sm mt-1 opacity-90">{recommendation.description}</p>
          {recommendation.action && (
            <p className="text-sm mt-2 font-medium">
              → {recommendation.action}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
