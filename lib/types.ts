// CSP Directive types
export type RiskLevel = "critical" | "high" | "medium" | "low" | "info";

// Re-export CSP generator types for convenience
export type {
  GeneratedCSP,
  GeneratedDirective,
  CSPRecommendation,
  CSPGeneratorOptions,
} from "./csp-generator";

export interface CSPDirective {
  name: string;
  values: string[];
  raw: string;
}

export interface CSPIssue {
  directive: string;
  issue: string;
  risk: RiskLevel;
  impact: string;
  recommendation: string;
}

export interface ParsedCSP {
  raw: string;
  directives: CSPDirective[];
  issues: CSPIssue[];
  score: number;
  grade: string;
}

export interface AnalysisResult {
  url: string;
  hasCSP: boolean;
  csp: ParsedCSP | null;
  reportOnly: ParsedCSP | null;
  otherSecurityHeaders: Record<string, string>;
  timestamp: string;
  error?: string;
  resourceAnalysis?: {
    resources: Array<{
      type: string;
      url: string;
      source: string;
      directive: string;
      isInline: boolean;
      snippet?: string;
    }>;
    summary: Record<string, number>;
    directiveMapping: Record<string, Array<{
      type: string;
      url: string;
      source: string;
      directive: string;
      isInline: boolean;
      snippet?: string;
    }>>;
  };
}

// Common CSP directive names
export const CSP_DIRECTIVES = [
  "default-src",
  "script-src",
  "style-src",
  "img-src",
  "font-src",
  "connect-src",
  "media-src",
  "object-src",
  "frame-src",
  "child-src",
  "worker-src",
  "frame-ancestors",
  "form-action",
  "base-uri",
  "manifest-src",
  "prefetch-src",
  "navigate-to",
  "report-uri",
  "report-to",
  "upgrade-insecure-requests",
  "block-all-mixed-content",
  "sandbox",
  "plugin-types",
  "require-trusted-types-for",
  "trusted-types",
] as const;

// Security headers to check
export const SECURITY_HEADERS = [
  "x-frame-options",
  "x-content-type-options",
  "x-xss-protection",
  "strict-transport-security",
  "referrer-policy",
  "permissions-policy",
  "cross-origin-opener-policy",
  "cross-origin-resource-policy",
  "cross-origin-embedder-policy",
] as const;
