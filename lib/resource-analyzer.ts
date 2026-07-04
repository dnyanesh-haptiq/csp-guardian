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
    
    // Extract srcset for responsive images
    const srcsetMatch = attrs.match(/srcset=["']([^"']+)["']/i);
    if (srcsetMatch) {
      const srcsetUrls = srcsetMatch[1].split(",").map(s => s.trim().split(/\s+/)[0]);
      for (const srcsetUrl of srcsetUrls) {
        if (srcsetUrl && !srcsetUrl.startsWith("data:")) {
          resources.push({
            type: "image",
            url: resolveUrl(srcsetUrl, base),
            source: "<img srcset>",
            directive: "img-src",
            isInline: false,
          });
        }
      }
    }
  }

  // Extract <picture> source elements
  const pictureSourceRegex = /<source([^>]*srcset[^>]*)>/gi;
  while ((match = pictureSourceRegex.exec(html)) !== null) {
    const attrs = match[1];
    const srcsetMatch = attrs.match(/srcset=["']([^"']+)["']/i);
    if (srcsetMatch) {
      const srcsetUrls = srcsetMatch[1].split(",").map(s => s.trim().split(/\s+/)[0]);
      for (const srcsetUrl of srcsetUrls) {
        if (srcsetUrl && !srcsetUrl.startsWith("data:")) {
          resources.push({
            type: "image",
            url: resolveUrl(srcsetUrl, base),
            source: "<picture source srcset>",
            directive: "img-src",
            isInline: false,
          });
        }
      }
    }
  }

  // Extract <link> tags for preload, prefetch, preconnect, dns-prefetch
  const linkRegex = /<link([^>]*)>/gi;
  while ((match = linkRegex.exec(html)) !== null) {
    const attrs = match[1];
    const relMatch = attrs.match(/rel=["']([^"']+)["']/i);
    const hrefMatch = attrs.match(/href=["']([^"']+)["']/i);
    const asMatch = attrs.match(/as=["']([^"']+)["']/i);
    
    if (hrefMatch && relMatch) {
      const rel = relMatch[1].toLowerCase();
      const href = hrefMatch[1];
      const asType = asMatch ? asMatch[1].toLowerCase() : "";
      
      if (rel === "preconnect" || rel === "dns-prefetch") {
        // These indicate domains that will be connected to
        resources.push({
          type: "connect",
          url: href,
          source: `<link rel="${rel}">`,
          directive: "connect-src",
          isInline: false,
        });
      } else if (rel === "preload" || rel === "prefetch" || rel === "modulepreload") {
        // Map to appropriate directive based on 'as' attribute
        let directive = "default-src";
        let type: ResourceType = "script";
        
        if (asType === "script") {
          directive = "script-src";
          type = "script";
        } else if (asType === "style") {
          directive = "style-src";
          type = "style";
        } else if (asType === "image") {
          directive = "img-src";
          type = "image";
        } else if (asType === "font") {
          directive = "font-src";
          type = "font";
        } else if (asType === "fetch") {
          directive = "connect-src";
          type = "connect";
        } else if (asType === "audio" || asType === "video") {
          directive = "media-src";
          type = "media";
        }
        
        resources.push({
          type,
          url: resolveUrl(href, base),
          source: `<link rel="${rel}" as="${asType}">`,
          directive,
          isInline: false,
        });
      } else if (rel === "icon" || rel === "apple-touch-icon" || rel === "shortcut icon") {
        resources.push({
          type: "image",
          url: resolveUrl(href, base),
          source: `<link rel="${rel}">`,
          directive: "img-src",
          isInline: false,
        });
      }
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

  // Extract all CSS url() references for images/backgrounds
  const cssUrlRegex = /url\(["']?([^"')]+\.(png|jpg|jpeg|gif|svg|webp|avif|ico))["']?\)/gi;
  while ((match = cssUrlRegex.exec(html)) !== null) {
    resources.push({
      type: "image",
      url: resolveUrl(match[1], base),
      source: "CSS url()",
      directive: "img-src",
      isInline: false,
    });
  }

  // Extract API/fetch calls from inline scripts (basic heuristic)
  const fetchRegex = /fetch\s*\(\s*["'`]([^"'`]+)["'`]/gi;
  while ((match = fetchRegex.exec(html)) !== null) {
    const fetchUrl = match[1];
    if (fetchUrl.startsWith("http://") || fetchUrl.startsWith("https://") || fetchUrl.startsWith("//")) {
      resources.push({
        type: "connect",
        url: resolveUrl(fetchUrl, base),
        source: "fetch() call",
        directive: "connect-src",
        isInline: false,
      });
    }
  }

  // Extract XMLHttpRequest URLs
  const xhrRegex = /\.open\s*\(\s*["'](?:GET|POST|PUT|DELETE|PATCH)["']\s*,\s*["'`]([^"'`]+)["'`]/gi;
  while ((match = xhrRegex.exec(html)) !== null) {
    const xhrUrl = match[1];
    if (xhrUrl.startsWith("http://") || xhrUrl.startsWith("https://") || xhrUrl.startsWith("//")) {
      resources.push({
        type: "connect",
        url: resolveUrl(xhrUrl, base),
        source: "XMLHttpRequest",
        directive: "connect-src",
        isInline: false,
      });
    }
  }

  // Extract WebSocket connections
  const wsRegex = /new\s+WebSocket\s*\(\s*["'`](wss?:\/\/[^"'`]+)["'`]/gi;
  while ((match = wsRegex.exec(html)) !== null) {
    resources.push({
      type: "connect",
      url: match[1],
      source: "WebSocket",
      directive: "connect-src",
      isInline: false,
    });
  }

  // Extract EventSource connections
  const eventSourceRegex = /new\s+EventSource\s*\(\s*["'`]([^"'`]+)["'`]/gi;
  while ((match = eventSourceRegex.exec(html)) !== null) {
    resources.push({
      type: "connect",
      url: resolveUrl(match[1], base),
      source: "EventSource",
      directive: "connect-src",
      isInline: false,
    });
  }

  // Detect common CDN patterns and add them
  const commonCDNPatterns = [
    { pattern: /fonts\.googleapis\.com/i, type: "style" as ResourceType, directive: "style-src" },
    { pattern: /fonts\.gstatic\.com/i, type: "font" as ResourceType, directive: "font-src" },
    { pattern: /cdn\.jsdelivr\.net/i, type: "script" as ResourceType, directive: "script-src" },
    { pattern: /cdnjs\.cloudflare\.com/i, type: "script" as ResourceType, directive: "script-src" },
    { pattern: /unpkg\.com/i, type: "script" as ResourceType, directive: "script-src" },
    { pattern: /ajax\.googleapis\.com/i, type: "script" as ResourceType, directive: "script-src" },
    { pattern: /stackpath\.bootstrapcdn\.com/i, type: "script" as ResourceType, directive: "script-src" },
    { pattern: /maxcdn\.bootstrapcdn\.com/i, type: "style" as ResourceType, directive: "style-src" },
    { pattern: /code\.jquery\.com/i, type: "script" as ResourceType, directive: "script-src" },
    { pattern: /www\.google-analytics\.com/i, type: "script" as ResourceType, directive: "script-src" },
    { pattern: /www\.googletagmanager\.com/i, type: "script" as ResourceType, directive: "script-src" },
    { pattern: /connect\.facebook\.net/i, type: "script" as ResourceType, directive: "script-src" },
    { pattern: /platform\.twitter\.com/i, type: "script" as ResourceType, directive: "script-src" },
  ];

  // Find all URLs in the HTML and check against CDN patterns
  const allUrlsRegex = /https?:\/\/[^\s"'<>]+/gi;
  const foundUrls = new Set<string>();
  while ((match = allUrlsRegex.exec(html)) !== null) {
    foundUrls.add(match[0]);
  }

  for (const url of foundUrls) {
    for (const cdn of commonCDNPatterns) {
      if (cdn.pattern.test(url) && !resources.some(r => r.url === url)) {
        resources.push({
          type: cdn.type,
          url: url.split(/[?#]/)[0], // Remove query params
          source: "CDN detection",
          directive: cdn.directive,
          isInline: false,
        });
        break;
      }
    }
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
