import { NextRequest, NextResponse } from "next/server";
import { analyzePageResources } from "@/lib/resource-analyzer";
import { generateCSP, GeneratedCSP, CSPGeneratorOptions } from "@/lib/csp-generator";

export interface GenerateCSPRequest {
  url: string;
  options?: CSPGeneratorOptions;
}

export interface GenerateCSPResponse extends GeneratedCSP {
  url: string;
  timestamp: string;
  resourceSummary: Record<string, number>;
  error?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body: GenerateCSPRequest = await request.json();
    const { url, options = {} } = body;

    if (!url) {
      return NextResponse.json(
        { error: "URL is required" },
        { status: 400 }
      );
    }

    // Validate URL
    let targetUrl: URL;
    try {
      targetUrl = new URL(url);
      if (!["http:", "https:"].includes(targetUrl.protocol)) {
        throw new Error("Invalid protocol");
      }
    } catch {
      return NextResponse.json(
        { error: "Invalid URL format. Please provide a valid HTTP or HTTPS URL." },
        { status: 400 }
      );
    }

    // Fetch the page content
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000);

    let response: Response;
    try {
      response = await fetch(targetUrl.toString(), {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
        headers: {
          "User-Agent": "CSP-Guardian/1.0 (CSP Generation Tool)",
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        },
      });
    } catch (fetchError) {
      clearTimeout(timeoutId);
      const errorMessage = fetchError instanceof Error
        ? fetchError.message
        : "Unknown error";

      if (errorMessage.includes("abort")) {
        return NextResponse.json(
          { error: "Request timeout - the website took too long to respond" },
          { status: 504 }
        );
      }

      return NextResponse.json(
        { error: `Failed to fetch URL: ${errorMessage}` },
        { status: 502 }
      );
    } finally {
      clearTimeout(timeoutId);
    }

    // Check content type
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
      return NextResponse.json(
        { error: "The URL does not appear to be an HTML page. CSP generation requires HTML content." },
        { status: 400 }
      );
    }

    // Get HTML content
    let html: string;
    try {
      html = await response.text();
    } catch {
      return NextResponse.json(
        { error: "Failed to read page content" },
        { status: 502 }
      );
    }

    if (!html || html.trim().length === 0) {
      return NextResponse.json(
        { error: "Page returned empty content" },
        { status: 400 }
      );
    }

    // Analyze page resources
    const resourceAnalysis = analyzePageResources(html, targetUrl.toString());

    // Generate CSP based on resources
    const generatedCSP = generateCSP(resourceAnalysis, targetUrl.toString(), {
      strictMode: options.strictMode ?? false,
      allowInline: options.allowInline ?? false,
      allowEval: options.allowEval ?? false,
      useNonces: options.useNonces ?? true,
      reportUri: options.reportUri,
    });

    // Build response
    const result: GenerateCSPResponse = {
      url: targetUrl.toString(),
      timestamp: new Date().toISOString(),
      resourceSummary: resourceAnalysis.summary,
      ...generatedCSP,
    };

    return NextResponse.json(result);

  } catch (error) {
    console.error("CSP generation error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred during CSP generation" },
      { status: 500 }
    );
  }
}
