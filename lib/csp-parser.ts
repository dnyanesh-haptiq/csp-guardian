import { CSPDirective, ParsedCSP, CSPIssue, RiskLevel } from "./types";

/**
 * Parse a raw CSP header string into structured directives
 */
export function parseCSP(raw: string): ParsedCSP {
  const directives: CSPDirective[] = [];

  // Split by semicolon and process each directive
  const parts = raw.split(";").map((p) => p.trim()).filter(Boolean);

  for (const part of parts) {
    const tokens = part.split(/\s+/);
    const name = tokens[0]?.toLowerCase() || "";
    const values = tokens.slice(1);

    directives.push({
      name,
      values,
      raw: part,
    });
  }

  // Analyze for issues
  const issues = analyzeDirectives(directives);

  // Calculate score
  const { score, grade } = calculateScore(directives, issues);

  return {
    raw,
    directives,
    issues,
    score,
    grade,
  };
}

/**
 * Analyze directives for security issues
 */
function analyzeDirectives(directives: CSPDirective[]): CSPIssue[] {
  const issues: CSPIssue[] = [];
  const directiveMap = new Map(directives.map((d) => [d.name, d]));

  // Check for missing important directives
  if (!directiveMap.has("default-src")) {
    issues.push({
      directive: "default-src",
      issue: "Missing default-src directive",
      risk: "high",
      impact: "Without a default-src, undefined resource types may load from any source",
      recommendation: "Add `default-src 'self'` as a baseline policy",
    });
  }

  if (!directiveMap.has("script-src") && !directiveMap.has("default-src")) {
    issues.push({
      directive: "script-src",
      issue: "No script-src or default-src defined",
      risk: "critical",
      impact: "Scripts can be loaded from any source, enabling XSS attacks",
      recommendation: "Add `script-src 'self'` to restrict script sources",
    });
  }

  if (!directiveMap.has("object-src")) {
    issues.push({
      directive: "object-src",
      issue: "Missing object-src directive",
      risk: "medium",
      impact: "Plugins like Flash can be embedded, potentially bypassing CSP",
      recommendation: "Add `object-src 'none'` to block plugin content",
    });
  }

  if (!directiveMap.has("base-uri")) {
    issues.push({
      directive: "base-uri",
      issue: "Missing base-uri directive",
      risk: "medium",
      impact: "Attackers could inject a <base> tag to hijack relative URLs",
      recommendation: "Add `base-uri 'self'` or `base-uri 'none'`",
    });
  }

  if (!directiveMap.has("frame-ancestors")) {
    issues.push({
      directive: "frame-ancestors",
      issue: "Missing frame-ancestors directive",
      risk: "medium",
      impact: "Page can be embedded in iframes, enabling clickjacking attacks",
      recommendation: "Add `frame-ancestors 'self'` or `frame-ancestors 'none'`",
    });
  }

  if (!directiveMap.has("form-action")) {
    issues.push({
      directive: "form-action",
      issue: "Missing form-action directive",
      risk: "low",
      impact: "Forms can submit data to any destination",
      recommendation: "Add `form-action 'self'` to restrict form submissions",
    });
  }

  // Analyze each directive for risky values
  for (const directive of directives) {
    const valueIssues = analyzeDirectiveValues(directive);
    issues.push(...valueIssues);
  }

  return issues;
}

/**
 * Analyze individual directive values for risky patterns
 */
function analyzeDirectiveValues(directive: CSPDirective): CSPIssue[] {
  const issues: CSPIssue[] = [];
  const { name, values } = directive;

  // Check for unsafe-inline
  if (values.includes("'unsafe-inline'")) {
    const risk: RiskLevel = name.includes("script") ? "critical" : "high";
    issues.push({
      directive: name,
      issue: `Uses 'unsafe-inline'`,
      risk,
      impact:
        name.includes("script")
          ? "Allows inline scripts, making XSS attacks trivial"
          : "Allows inline styles, which can be exploited for data exfiltration",
      recommendation:
        name.includes("script")
          ? "Remove 'unsafe-inline' and use nonces or hashes for inline scripts"
          : "Remove 'unsafe-inline' and use nonces or hashes for inline styles",
    });
  }

  // Check for unsafe-eval
  if (values.includes("'unsafe-eval'")) {
    issues.push({
      directive: name,
      issue: `Uses 'unsafe-eval'`,
      risk: "critical",
      impact: "Allows eval(), Function(), and similar APIs that can execute arbitrary code",
      recommendation: "Remove 'unsafe-eval' and refactor code to avoid eval-like functions",
    });
  }

  // Check for unsafe-hashes
  if (values.includes("'unsafe-hashes'")) {
    issues.push({
      directive: name,
      issue: `Uses 'unsafe-hashes'`,
      risk: "medium",
      impact: "Allows specific inline event handlers, reducing security",
      recommendation: "Move event handlers to external scripts and remove 'unsafe-hashes'",
    });
  }

  // Check for wildcard
  if (values.includes("*")) {
    issues.push({
      directive: name,
      issue: "Uses wildcard (*) source",
      risk: "critical",
      impact: "Allows loading resources from any source, defeating the purpose of CSP",
      recommendation: "Replace wildcard with specific trusted domains",
    });
  }

  // Check for data: URI
  if (values.includes("data:")) {
    const risk: RiskLevel = name.includes("script") ? "critical" : "medium";
    issues.push({
      directive: name,
      issue: "Allows data: URIs",
      risk,
      impact:
        name.includes("script")
          ? "data: URIs can contain executable scripts, enabling XSS"
          : "data: URIs can be used for data exfiltration or injection",
      recommendation: `Remove 'data:' from ${name} unless absolutely necessary`,
    });
  }

  // Check for blob: URI in script-src
  if (values.includes("blob:") && name.includes("script")) {
    issues.push({
      directive: name,
      issue: "Allows blob: URIs for scripts",
      risk: "high",
      impact: "blob: URIs can be used to execute dynamically created scripts",
      recommendation: "Remove 'blob:' from script-src unless required for Web Workers",
    });
  }

  // Check for http: sources (non-HTTPS)
  const httpSources = values.filter(
    (v) => v.startsWith("http:") || v.startsWith("http://")
  );
  if (httpSources.length > 0) {
    issues.push({
      directive: name,
      issue: `Allows non-HTTPS sources: ${httpSources.join(", ")}`,
      risk: "high",
      impact: "Resources loaded over HTTP can be tampered with (MITM attacks)",
      recommendation: "Use HTTPS for all sources or add 'upgrade-insecure-requests'",
    });
  }

  // Check for overly broad domain wildcards
  const broadWildcards = values.filter((v) => /^\*\./.test(v) || /^https?:\/\/\*\./.test(v));
  if (broadWildcards.length > 0) {
    issues.push({
      directive: name,
      issue: `Uses broad subdomain wildcards: ${broadWildcards.join(", ")}`,
      risk: "medium",
      impact: "Any subdomain can serve content, increasing attack surface",
      recommendation: "Specify exact subdomains instead of wildcards where possible",
    });
  }

  // Check for 'none' used incorrectly with other values
  if (values.includes("'none'") && values.length > 1) {
    issues.push({
      directive: name,
      issue: "'none' used with other values",
      risk: "info",
      impact: "When 'none' is present, other values are ignored",
      recommendation: "Remove other values or remove 'none'",
    });
  }

  return issues;
}

/**
 * Calculate security score based on directives and issues
 */
function calculateScore(
  directives: CSPDirective[],
  issues: CSPIssue[]
): { score: number; grade: string } {
  let score = 100;

  // Deduct points based on issue severity
  for (const issue of issues) {
    switch (issue.risk) {
      case "critical":
        score -= 25;
        break;
      case "high":
        score -= 15;
        break;
      case "medium":
        score -= 10;
        break;
      case "low":
        score -= 5;
        break;
      case "info":
        score -= 2;
        break;
    }
  }

  // Bonus points for good practices
  const directiveNames = directives.map((d) => d.name);

  if (directiveNames.includes("upgrade-insecure-requests")) {
    score += 5;
  }
  if (directiveNames.includes("block-all-mixed-content")) {
    score += 3;
  }

  // Check for nonces or hashes (good practice)
  const hasNonceOrHash = directives.some((d) =>
    d.values.some((v) => v.startsWith("'nonce-") || v.startsWith("'sha"))
  );
  if (hasNonceOrHash) {
    score += 10;
  }

  // Check for strict-dynamic
  const hasStrictDynamic = directives.some((d) =>
    d.values.includes("'strict-dynamic'")
  );
  if (hasStrictDynamic) {
    score += 5;
  }

  // Ensure score is within bounds
  score = Math.max(0, Math.min(100, score));

  // Calculate grade
  let grade: string;
  if (score >= 90) grade = "A";
  else if (score >= 80) grade = "B";
  else if (score >= 70) grade = "C";
  else if (score >= 60) grade = "D";
  else if (score >= 50) grade = "E";
  else grade = "F";

  return { score, grade };
}

/**
 * Get directive description
 */
export function getDirectiveDescription(name: string): string {
  const descriptions: Record<string, string> = {
    "default-src": "Fallback for other fetch directives",
    "script-src": "Valid sources for JavaScript",
    "style-src": "Valid sources for stylesheets",
    "img-src": "Valid sources for images",
    "font-src": "Valid sources for fonts",
    "connect-src": "Valid sources for fetch, XHR, WebSocket, etc.",
    "media-src": "Valid sources for <audio> and <video>",
    "object-src": "Valid sources for <object>, <embed>, and <applet>",
    "frame-src": "Valid sources for <frame> and <iframe>",
    "child-src": "Valid sources for web workers and nested contexts",
    "worker-src": "Valid sources for Worker, SharedWorker, ServiceWorker",
    "frame-ancestors": "Valid parents that can embed this page",
    "form-action": "Valid targets for form submissions",
    "base-uri": "Valid URLs for <base> element",
    "manifest-src": "Valid sources for web app manifests",
    "prefetch-src": "Valid sources for prefetch and prerender",
    "navigate-to": "Valid URLs the document can navigate to",
    "report-uri": "URL to send violation reports (deprecated)",
    "report-to": "Reporting group for violation reports",
    "upgrade-insecure-requests": "Upgrade HTTP requests to HTTPS",
    "block-all-mixed-content": "Block HTTP content on HTTPS pages",
    "sandbox": "Apply sandbox restrictions to the page",
    "plugin-types": "Allowed MIME types for plugins",
    "require-trusted-types-for": "Require Trusted Types for scripts",
    "trusted-types": "Restrict Trusted Types policy creation",
  };

  return descriptions[name] || "Custom or unknown directive";
}
