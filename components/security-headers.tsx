"use client";

interface SecurityHeadersProps {
  headers: Record<string, string>;
}

const HEADER_INFO: Record<string, { description: string; goodValues?: string[] }> = {
  "x-frame-options": {
    description: "Prevents clickjacking by controlling iframe embedding",
    goodValues: ["DENY", "SAMEORIGIN"],
  },
  "x-content-type-options": {
    description: "Prevents MIME type sniffing",
    goodValues: ["nosniff"],
  },
  "x-xss-protection": {
    description: "Legacy XSS filter (deprecated, CSP is better)",
    goodValues: ["1; mode=block", "0"],
  },
  "strict-transport-security": {
    description: "Forces HTTPS connections (HSTS)",
  },
  "referrer-policy": {
    description: "Controls referrer information sent with requests",
    goodValues: ["no-referrer", "strict-origin-when-cross-origin", "same-origin"],
  },
  "permissions-policy": {
    description: "Controls browser features and APIs",
  },
  "cross-origin-opener-policy": {
    description: "Isolates browsing context from cross-origin documents",
    goodValues: ["same-origin"],
  },
  "cross-origin-resource-policy": {
    description: "Prevents cross-origin reading of resources",
    goodValues: ["same-origin", "same-site"],
  },
  "cross-origin-embedder-policy": {
    description: "Controls embedding of cross-origin resources",
    goodValues: ["require-corp"],
  },
};

const RECOMMENDED_HEADERS = [
  "strict-transport-security",
  "x-content-type-options",
  "x-frame-options",
  "referrer-policy",
];

export function SecurityHeaders({ headers }: SecurityHeadersProps) {
  const presentHeaders = Object.keys(headers);
  const missingRecommended = RECOMMENDED_HEADERS.filter(
    (h) => !presentHeaders.includes(h)
  );

  return (
    <div className="space-y-4">
      {/* Present Headers */}
      {presentHeaders.length > 0 && (
        <div className="space-y-2">
          {presentHeaders.map((header) => (
            <div
              key={header}
              className="flex items-start gap-3 p-3 bg-green-50 border border-green-200 rounded-lg"
            >
              <svg
                className="w-5 h-5 text-green-600 shrink-0 mt-0.5"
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
              <div className="flex-1 min-w-0">
                <div className="font-mono text-sm font-medium text-slate-900">
                  {header}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {HEADER_INFO[header]?.description || "Security header"}
                </div>
                <div className="text-xs font-mono text-slate-600 mt-1 break-all">
                  {headers[header]}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Missing Recommended Headers */}
      {missingRecommended.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium text-slate-700">
            Missing Recommended Headers
          </h4>
          {missingRecommended.map((header) => (
            <div
              key={header}
              className="flex items-start gap-3 p-3 bg-yellow-50 border border-yellow-200 rounded-lg"
            >
              <svg
                className="w-5 h-5 text-yellow-600 shrink-0 mt-0.5"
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
              <div className="flex-1">
                <div className="font-mono text-sm font-medium text-slate-900">
                  {header}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {HEADER_INFO[header]?.description || "Recommended security header"}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {presentHeaders.length === 0 && missingRecommended.length === 0 && (
        <p className="text-sm text-slate-500 italic">
          No additional security headers found
        </p>
      )}
    </div>
  );
}
