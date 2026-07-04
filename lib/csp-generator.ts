import { ResourceAnalysis, PageResource, getDomainFromUrl } from "./resource-analyzer";

export interface GeneratedCSP {
  policy: string;
  directives: GeneratedDirective[];
  strictMode: string;
  reportOnlyMode: string;
  recommendations: CSPRecommendation[];
}

export interface GeneratedDirective {
  name: string;
  values: string[];
  reason: string;
  resourceCount: number;
  detectedDomains?: string[]; // List of actual domains detected
  detectedResources?: Array<{ url: string; source: string }>; // Details of resources
}

export interface CSPRecommendation {
  type: "security" | "compatibility" | "performance";
  title: string;
  description: string;
  action?: string;
}

/**
 * Generate a CSP policy based on page resources
 */
export function generateCSP(
  resourceAnalysis: ResourceAnalysis,
  baseUrl: string,
  options: CSPGeneratorOptions = {}
): GeneratedCSP {
  const {
    strictMode = false,
    allowInline = false,
    allowEval = false,
    useNonces = true,
    reportUri,
  } = options;

  const directives: GeneratedDirective[] = [];
  const recommendations: CSPRecommendation[] = [];

  let baseDomain: string;
  try {
    baseDomain = new URL(baseUrl).hostname;
  } catch {
    baseDomain = "example.com";
  }

  // Start with default-src 'self' as the baseline
  directives.push({
    name: "default-src",
    values: ["'self'"],
    reason: "Baseline security: only allow resources from same origin by default",
    resourceCount: 0,
  });

  // Analyze scripts
  const scripts = resourceAnalysis.directiveMapping["script-src"] || [];
  const scriptDirective = generateScriptSrcDirective(scripts, baseDomain, {
    allowInline,
    allowEval,
    useNonces,
    strictMode,
  });
  if (scriptDirective.values.length > 0) {
    directives.push(scriptDirective);
  }

  // Check for inline scripts and add recommendation
  const inlineScripts = scripts.filter((r) => r.isInline);
  if (inlineScripts.length > 0 && !allowInline) {
    recommendations.push({
      type: "security",
      title: `${inlineScripts.length} inline script(s) detected`,
      description:
        "Inline scripts are a common XSS attack vector. Consider using nonces or moving scripts to external files.",
      action: useNonces
        ? "Add nonce attributes to inline scripts"
        : "Move inline scripts to external files",
    });
  }

  // Analyze styles
  const styles = resourceAnalysis.directiveMapping["style-src"] || [];
  const styleDirective = generateStyleSrcDirective(styles, baseDomain, {
    allowInline,
    useNonces,
    strictMode,
  });
  if (styleDirective.values.length > 0) {
    directives.push(styleDirective);
  }

  // Check for inline styles
  const inlineStyles = styles.filter((r) => r.isInline);
  if (inlineStyles.length > 0 && !allowInline) {
    recommendations.push({
      type: "security",
      title: `${inlineStyles.length} inline style(s) detected`,
      description:
        "Inline styles can be used for CSS injection attacks. Consider using external stylesheets.",
      action: "Move inline styles to external stylesheets or use nonces",
    });
  }

  // Analyze images
  const images = resourceAnalysis.directiveMapping["img-src"] || [];
  const imgDirective = generateResourceDirective("img-src", images, baseDomain, strictMode);
  if (imgDirective.values.length > 0) {
    directives.push(imgDirective);
  }

  // Analyze fonts
  const fonts = resourceAnalysis.directiveMapping["font-src"] || [];
  const fontDirective = generateResourceDirective("font-src", fonts, baseDomain, strictMode);
  if (fontDirective.values.length > 0) {
    directives.push(fontDirective);
  }

  // Analyze media
  const media = resourceAnalysis.directiveMapping["media-src"] || [];
  const mediaDirective = generateResourceDirective("media-src", media, baseDomain, strictMode);
  if (mediaDirective.values.length > 0) {
    directives.push(mediaDirective);
  }

  // Analyze frames
  const frames = resourceAnalysis.directiveMapping["frame-src"] || [];
  const frameDirective = generateResourceDirective("frame-src", frames, baseDomain, strictMode);
  if (frameDirective.values.length > 0) {
    directives.push(frameDirective);
  }

  // Analyze objects
  const objects = resourceAnalysis.directiveMapping["object-src"] || [];
  if (objects.length === 0) {
    // Always block object-src if not needed
    directives.push({
      name: "object-src",
      values: ["'none'"],
      reason: "Block plugins like Flash, Java which are security risks",
      resourceCount: 0,
    });
  } else {
    const objectDirective = generateResourceDirective("object-src", objects, baseDomain, strictMode);
    directives.push(objectDirective);
    recommendations.push({
      type: "security",
      title: "Object/Embed elements detected",
      description:
        "Plugin-based content (Flash, Java) should be avoided due to security concerns.",
      action: "Consider removing or replacing plugin-based content",
    });
  }

  // Analyze connect-src (API endpoints, WebSocket, etc.)
  const connects = resourceAnalysis.directiveMapping["connect-src"] || [];
  const connectDirective = generateResourceDirective("connect-src", connects, baseDomain, strictMode);
  if (connectDirective.values.length > 0) {
    directives.push(connectDirective);
  }

  // Analyze form actions
  const forms = resourceAnalysis.directiveMapping["form-action"] || [];
  const formDirective = generateResourceDirective("form-action", forms, baseDomain, strictMode);
  if (formDirective.values.length > 0) {
    directives.push(formDirective);
  } else {
    // Restrict form actions to self by default
    directives.push({
      name: "form-action",
      values: ["'self'"],
      reason: "Restrict form submissions to same origin",
      resourceCount: 0,
    });
  }

  // Analyze base-uri
  const bases = resourceAnalysis.directiveMapping["base-uri"] || [];
  if (bases.length === 0) {
    directives.push({
      name: "base-uri",
      values: ["'self'"],
      reason: "Prevent base tag injection attacks",
      resourceCount: 0,
    });
  } else {
    recommendations.push({
      type: "security",
      title: "Base tag detected",
      description:
        "Base tags can be used to redirect relative URLs. Ensure this is intentional.",
    });
  }

  // Add frame-ancestors to prevent clickjacking
  directives.push({
    name: "frame-ancestors",
    values: ["'self'"],
    reason: "Prevent clickjacking by controlling who can embed this page",
    resourceCount: 0,
  });

  // Add upgrade-insecure-requests for HTTPS sites
  try {
    const url = new URL(baseUrl);
    if (url.protocol === "https:") {
      directives.push({
        name: "upgrade-insecure-requests",
        values: [],
        reason: "Automatically upgrade HTTP requests to HTTPS",
        resourceCount: 0,
      });
    }
  } catch {
    // Ignore URL parsing errors
  }

  // Add block-all-mixed-content for strict mode
  if (strictMode) {
    directives.push({
      name: "block-all-mixed-content",
      values: [],
      reason: "Block all mixed (HTTP/HTTPS) content loading",
      resourceCount: 0,
    });
  }

  // Add report-uri if provided
  if (reportUri) {
    directives.push({
      name: "report-uri",
      values: [reportUri],
      reason: "Send CSP violation reports to this endpoint",
      resourceCount: 0,
    });
  }

  // Build the policy string
  const policy = buildPolicyString(directives);
  const strictModePolicy = buildStrictPolicy(directives, useNonces);
  const reportOnlyPolicy = `${policy}; report-uri /csp-report`;

  // Add general recommendations
  recommendations.push({
    type: "compatibility",
    title: "Test in report-only mode first",
    description:
      "Deploy the CSP in report-only mode to identify any resources that might be blocked before enforcing.",
    action: "Use Content-Security-Policy-Report-Only header for testing",
  });

  if (!reportUri) {
    recommendations.push({
      type: "security",
      title: "Set up CSP violation reporting",
      description:
        "Configure a report-uri or report-to endpoint to monitor CSP violations in production.",
      action: "Add report-uri directive with your reporting endpoint",
    });
  }

  return {
    policy,
    directives,
    strictMode: strictModePolicy,
    reportOnlyMode: reportOnlyPolicy,
    recommendations,
  };
}

export interface CSPGeneratorOptions {
  strictMode?: boolean;
  allowInline?: boolean;
  allowEval?: boolean;
  useNonces?: boolean;
  reportUri?: string;
}

/**
 * Generate script-src directive based on detected scripts
 */
function generateScriptSrcDirective(
  scripts: PageResource[],
  baseDomain: string,
  options: { allowInline: boolean; allowEval: boolean; useNonces: boolean; strictMode: boolean }
): GeneratedDirective {
  const values: string[] = ["'self'"];
  const externalDomains = new Set<string>();
  const detectedResources: Array<{ url: string; source: string }> = [];

  for (const script of scripts) {
    if (!script.isInline && script.url !== "inline") {
      const domain = getDomainFromUrl(script.url);
      if (domain && domain !== baseDomain && domain !== "inline") {
        externalDomains.add(domain);
        detectedResources.push({ url: script.url, source: script.source });
      }
    }
  }

  // Add external domains
  const domainsList = Array.from(externalDomains);
  for (const domain of domainsList) {
    if (options.strictMode) {
      // In strict mode, use full domain with https
      values.push(`https://${domain}`);
    } else {
      values.push(domain);
    }
  }

  // Handle inline scripts
  const hasInlineScripts = scripts.some((s) => s.isInline);
  if (hasInlineScripts) {
    if (options.useNonces) {
      values.push("'nonce-{RANDOM}'");
    } else if (options.allowInline) {
      values.push("'unsafe-inline'");
    }
  }

  // Handle eval (generally discouraged)
  if (options.allowEval) {
    values.push("'unsafe-eval'");
  }

  // Add strict-dynamic for modern browsers in strict mode
  if (options.strictMode && options.useNonces) {
    values.push("'strict-dynamic'");
  }

  return {
    name: "script-src",
    values,
    reason: `Allow scripts from ${domainsList.length > 0 ? `${domainsList.length} external domain(s): ${domainsList.join(", ")}` : "same origin only"}`,
    resourceCount: scripts.length,
    detectedDomains: domainsList,
    detectedResources,
  };
}

/**
 * Generate style-src directive based on detected styles
 */
function generateStyleSrcDirective(
  styles: PageResource[],
  baseDomain: string,
  options: { allowInline: boolean; useNonces: boolean; strictMode: boolean }
): GeneratedDirective {
  const values: string[] = ["'self'"];
  const externalDomains = new Set<string>();
  const detectedResources: Array<{ url: string; source: string }> = [];

  for (const style of styles) {
    if (!style.isInline && style.url !== "inline") {
      const domain = getDomainFromUrl(style.url);
      if (domain && domain !== baseDomain && domain !== "inline") {
        externalDomains.add(domain);
        detectedResources.push({ url: style.url, source: style.source });
      }
    }
  }

  // Add external domains
  const domainsList = Array.from(externalDomains);
  for (const domain of domainsList) {
    if (options.strictMode) {
      values.push(`https://${domain}`);
    } else {
      values.push(domain);
    }
  }

  // Handle inline styles
  const hasInlineStyles = styles.some((s) => s.isInline);
  if (hasInlineStyles) {
    if (options.useNonces) {
      values.push("'nonce-{RANDOM}'");
    } else if (options.allowInline) {
      values.push("'unsafe-inline'");
    }
  }

  return {
    name: "style-src",
    values,
    reason: `Allow styles from ${domainsList.length > 0 ? `${domainsList.length} external domain(s): ${domainsList.join(", ")}` : "same origin only"}`,
    resourceCount: styles.length,
    detectedDomains: domainsList,
    detectedResources,
  };
}

/**
 * Generate a generic resource directive (img-src, font-src, etc.)
 */
function generateResourceDirective(
  directiveName: string,
  resources: PageResource[],
  baseDomain: string,
  strictMode: boolean
): GeneratedDirective {
  const values: string[] = ["'self'"];
  const externalDomains = new Set<string>();
  const detectedResources: Array<{ url: string; source: string }> = [];
  let hasDataUrls = false;
  let hasBlobUrls = false;

  for (const resource of resources) {
    if (resource.url === "data: URI" || resource.url.startsWith("data:")) {
      hasDataUrls = true;
    } else if (resource.url.startsWith("blob:")) {
      hasBlobUrls = true;
    } else if (!resource.isInline && resource.url !== "inline") {
      const domain = getDomainFromUrl(resource.url);
      if (domain && domain !== baseDomain && domain !== "inline" && domain !== "data: URI") {
        externalDomains.add(domain);
        detectedResources.push({ url: resource.url, source: resource.source });
      }
    }
  }

  // Add external domains
  const domainsList = Array.from(externalDomains);
  for (const domain of domainsList) {
    if (strictMode) {
      values.push(`https://${domain}`);
    } else {
      values.push(domain);
    }
  }

  // Add data: if needed (common for images)
  if (hasDataUrls) {
    values.push("data:");
  }

  // Add blob: if needed
  if (hasBlobUrls) {
    values.push("blob:");
  }

  const directiveLabel = directiveName.replace("-src", "").replace("-", " ");
  return {
    name: directiveName,
    values,
    reason: `Allow ${directiveLabel} from ${
      domainsList.length > 0 ? `${domainsList.length} external domain(s): ${domainsList.join(", ")}` : "same origin only"
    }${hasDataUrls ? " + data URIs" : ""}${hasBlobUrls ? " + blob URIs" : ""}`,
    resourceCount: resources.length,
    detectedDomains: domainsList,
    detectedResources,
  };
}

/**
 * Build the final CSP policy string
 */
function buildPolicyString(directives: GeneratedDirective[]): string {
  return directives
    .map((d) => {
      if (d.values.length === 0) {
        return d.name;
      }
      return `${d.name} ${d.values.join(" ")}`;
    })
    .join("; ");
}

/**
 * Build a strict CSP policy with nonces and strict-dynamic
 */
function buildStrictPolicy(
  directives: GeneratedDirective[],
  useNonces: boolean
): string {
  const strictDirectives = directives.map((d) => {
    if (d.name === "script-src" && useNonces) {
      // For strict CSP, use only nonce and strict-dynamic
      return {
        ...d,
        values: ["'nonce-{RANDOM}'", "'strict-dynamic'"],
      };
    }
    if (d.name === "style-src" && useNonces) {
      return {
        ...d,
        values: ["'self'", "'nonce-{RANDOM}'"],
      };
    }
    return d;
  });

  return buildPolicyString(strictDirectives);
}

/**
 * Generate a nonce for inline scripts/styles
 */
export function generateNonce(): string {
  const array = new Uint8Array(16);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(array);
  } else {
    // Fallback for non-browser environments
    for (let i = 0; i < array.length; i++) {
      array[i] = Math.floor(Math.random() * 256);
    }
  }
  return btoa(String.fromCharCode.apply(null, Array.from(array)));
}

/**
 * Format CSP policy for display
 */
export function formatCSPForDisplay(policy: string): string {
  return policy
    .split(";")
    .map((d) => d.trim())
    .filter((d) => d)
    .join(";\n");
}
