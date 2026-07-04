export interface PageResource {
  type: ResourceType;
  url: string;
  source: string; // Where it was found (e.g., "<script src>", "inline script", "stylesheet")
  directive: string; // Which CSP directive controls this
  isInline: boolean;
  snippet?: string; // Code snippet for inline resources
}

export type ResourceType =
  | "script"
  | "style"
  | "image"
  | "font"
  | "media"
  | "frame"
  | "object"
  | "connect"
  | "form"
  | "base";

export interface ResourceAnalysis {
  resources: PageResource[];
  summary: Record<string, number>;
  directiveMapping: Record<string, PageResource[]>;
}

/**
 * Map resource types to their controlling CSP directives
 */
export const RESOURCE_TO_DIRECTIVE: Record<ResourceType, string> = {
  script: "script-src",
  style: "style-src",
  image: "img-src",
  font: "font-src",
  media: "media-src",
  frame: "frame-src",
  object: "object-src",
  connect: "connect-src",
  form: "form-action",
  base: "base-uri",
};

/**
 * Parse HTML and extract all resources with their CSP directive mappings
 */
export function analyzePageResources(html: string, baseUrl: string): ResourceAnalysis {
  const resources: PageResource[] = [];

  // Parse base URL for resolving relative URLs
  let base: URL;
  try {
    base = new URL(baseUrl);
  } catch {
    base = new URL("https://example.com");
  }

  // Extract <script> tags
  const scriptRegex = /<script([^>]*)>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = scriptRegex.exec(html)) !== null) {
    const attrs = match[1];
    const content = match[2]?.trim();

    const srcMatch = attrs.match(/src=["']([^"']+)["']/i);
    if (srcMatch) {
      resources.push({
        type: "script",
        url: resolveUrl(srcMatch[1], base),
        source: "<script src>",
        directive: "script-src",
        isInline: false,
      });
    } else if (content) {
      resources.push({
        type: "script",
        url: "inline",
        source: "Inline <script>",
        directive: "script-src",
        isInline: true,
        snippet: content.length > 100 ? content.substring(0, 100) + "..." : content,
      });
    }
  }

  // Extract <link rel="stylesheet"> and <style> tags
  const linkStyleRegex = /<link([^>]*rel=["']stylesheet["'][^>]*)>/gi;
  while ((match = linkStyleRegex.exec(html)) !== null) {
    const attrs = match[1];
    const hrefMatch = attrs.match(/href=["']([^"']+)["']/i);
    if (hrefMatch) {
      resources.push({
        type: "style",
        url: resolveUrl(hrefMatch[1], base),
        source: "<link rel='stylesheet'>",
        directive: "style-src",
        isInline: false,
      });
    }
  }

  // Inline styles
  const styleRegex = /<style([^>]*)>([\s\S]*?)<\/style>/gi;
  while ((match = styleRegex.exec(html)) !== null) {
    const content = match[2]?.trim();
    if (content) {
      resources.push({
        type: "style",
        url: "inline",
        source: "Inline <style>",
        directive: "style-src",
        isInline: true,
        snippet: content.length > 100 ? content.substring(0, 100) + "..." : content,
      });
    }
  }

  // Extract <img> tags
  const imgRegex = /<img([^>]*)>/gi;
  while ((match = imgRegex.exec(html)) !== null) {
    const attrs = match[1];
    const srcMatch = attrs.match(/src=["']([^"']+)["']/i);
    if (srcMatch && !srcMatch[1].startsWith("data:")) {
      resources.push({
        type: "image",
        url: resolveUrl(srcMatch[1], base),
        source: "<img src>",
        directive: "img-src",
        isInline: false,
      });
    } else if (srcMatch && srcMatch[1].startsWith("data:")) {
      resources.push({
        type: "image",
        url: "data: URI",
        source: "<img src='data:...'>",
        directive: "img-src",
        isInline: true,
        snippet: "data: URI image",
      });
    }
  }

  // Extract <iframe> and <frame> tags
  const frameRegex = /<(iframe|frame)([^>]*)>/gi;
  while ((match = frameRegex.exec(html)) !== null) {
    const attrs = match[2];
    const srcMatch = attrs.match(/src=["']([^"']+)["']/i);
    if (srcMatch) {
      resources.push({
        type: "frame",
        url: resolveUrl(srcMatch[1], base),
        source: `<${match[1]} src>`,
        directive: "frame-src",
        isInline: false,
      });
    }
  }

  // Extract <object>, <embed>, <applet> tags
  const objectRegex = /<(object|embed|applet)([^>]*)>/gi;
  while ((match = objectRegex.exec(html)) !== null) {
    const attrs = match[2];
    const srcMatch = attrs.match(/(data|src)=["']([^"']+)["']/i);
    if (srcMatch) {
      resources.push({
        type: "object",
        url: resolveUrl(srcMatch[2], base),
        source: `<${match[1]}>`,
        directive: "object-src",
        isInline: false,
      });
    }
  }

  // Extract <audio> and <video> tags
  const mediaRegex = /<(audio|video)([^>]*)>/gi;
  while ((match = mediaRegex.exec(html)) !== null) {
    const attrs = match[2];
    const srcMatch = attrs.match(/src=["']([^"']+)["']/i);
    if (srcMatch) {
      resources.push({
        type: "media",
        url: resolveUrl(srcMatch[1], base),
        source: `<${match[1]} src>`,
        directive: "media-src",
        isInline: false,
      });
    }
  }

  // Extract <source> tags (for audio/video)
  const sourceRegex = /<source([^>]*)>/gi;
  while ((match = sourceRegex.exec(html)) !== null) {
    const attrs = match[1];
    const srcMatch = attrs.match(/src=["']([^"']+)["']/i);
    if (srcMatch) {
      resources.push({
        type: "media",
        url: resolveUrl(srcMatch[1], base),
        source: "<source src>",
        directive: "media-src",
        isInline: false,
      });
    }
  }

  // Extract <form> action URLs
  const formRegex = /<form([^>]*)>/gi;
  while ((match = formRegex.exec(html)) !== null) {
    const attrs = match[1];
    const actionMatch = attrs.match(/action=["']([^"']+)["']/i);
    if (actionMatch) {
      resources.push({
        type: "form",
        url: resolveUrl(actionMatch[1], base),
        source: "<form action>",
        directive: "form-action",
        isInline: false,
      });
    }
  }

  // Extract <base> tag
  const baseRegex = /<base([^>]*)>/gi;
  while ((match = baseRegex.exec(html)) !== null) {
    const attrs = match[1];
    const hrefMatch = attrs.match(/href=["']([^"']+)["']/i);
    if (hrefMatch) {
      resources.push({
        type: "base",
        url: hrefMatch[1],
        source: "<base href>",
        directive: "base-uri",
        isInline: false,
      });
    }
  }

  // Extract fonts from CSS @font-face (basic detection)
  const fontFaceRegex = /url\(["']?([^"')]+\.(woff2?|ttf|otf|eot))["']?\)/gi;
  while ((match = fontFaceRegex.exec(html)) !== null) {
    resources.push({
      type: "font",
      url: resolveUrl(match[1], base),
      source: "CSS @font-face",
      directive: "font-src",
      isInline: false,
    });
  }

  // Build summary
  const summary: Record<string, number> = {};
  for (const resource of resources) {
    summary[resource.type] = (summary[resource.type] || 0) + 1;
  }

  // Build directive mapping
  const directiveMapping: Record<string, PageResource[]> = {};
  for (const resource of resources) {
    if (!directiveMapping[resource.directive]) {
      directiveMapping[resource.directive] = [];
    }
    directiveMapping[resource.directive].push(resource);
  }

  return { resources, summary, directiveMapping };
}

/**
 * Resolve relative URL to absolute
 */
function resolveUrl(url: string, base: URL): string {
  if (url.startsWith("//")) {
    return base.protocol + url;
  }
  if (url.startsWith("/")) {
    return base.origin + url;
  }
  if (url.startsWith("http://") || url.startsWith("https://")) {
    return url;
  }
  return new URL(url, base).href;
}

/**
 * Get domain from URL for display
 */
export function getDomainFromUrl(url: string): string {
  if (url === "inline" || url === "data: URI") {
    return url;
  }
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

/**
 * Check if a resource URL is allowed by a CSP directive
 */
export function isResourceAllowed(
  resourceUrl: string,
  isInline: boolean,
  directiveValues: string[]
): { allowed: boolean; matchedBy: string | null } {
  // If no values, nothing is allowed
  if (directiveValues.length === 0) {
    return { allowed: false, matchedBy: null };
  }

  // Check for 'none'
  if (directiveValues.includes("'none'")) {
    return { allowed: false, matchedBy: "'none'" };
  }

  // Check for wildcard
  if (directiveValues.includes("*")) {
    return { allowed: true, matchedBy: "*" };
  }

  // Handle inline resources
  if (isInline) {
    if (directiveValues.includes("'unsafe-inline'")) {
      return { allowed: true, matchedBy: "'unsafe-inline'" };
    }
    // Nonces and hashes would need specific checking
    const hasNonceOrHash = directiveValues.some(
      (v) => v.startsWith("'nonce-") || v.startsWith("'sha")
    );
    if (hasNonceOrHash) {
      return { allowed: true, matchedBy: "nonce/hash (if matching)" };
    }
    return { allowed: false, matchedBy: null };
  }

  // Handle data: URLs
  if (resourceUrl.startsWith("data:") || resourceUrl === "data: URI") {
    if (directiveValues.includes("data:")) {
      return { allowed: true, matchedBy: "data:" };
    }
    return { allowed: false, matchedBy: null };
  }

  // Handle blob: URLs
  if (resourceUrl.startsWith("blob:")) {
    if (directiveValues.includes("blob:")) {
      return { allowed: true, matchedBy: "blob:" };
    }
    return { allowed: false, matchedBy: null };
  }

  // Check 'self'
  if (directiveValues.includes("'self'")) {
    // Would need base URL comparison
    return { allowed: true, matchedBy: "'self' (if same-origin)" };
  }

  // Check against URL patterns
  try {
    const resourceDomain = new URL(resourceUrl).hostname;
    for (const value of directiveValues) {
      if (value.startsWith("https://") || value.startsWith("http://")) {
        const allowedDomain = new URL(value).hostname;
        if (resourceDomain === allowedDomain || allowedDomain.replace("*.", "") === resourceDomain.split(".").slice(-2).join(".")) {
          return { allowed: true, matchedBy: value };
        }
      } else if (value.startsWith("*.")) {
        const baseDomain = value.substring(2);
        if (resourceDomain.endsWith(baseDomain)) {
          return { allowed: true, matchedBy: value };
        }
      } else if (!value.startsWith("'")) {
        // Plain domain
        if (resourceDomain === value || resourceDomain.endsWith("." + value)) {
          return { allowed: true, matchedBy: value };
        }
      }
    }
  } catch {
    // Invalid URL
  }

  return { allowed: false, matchedBy: null };
}
