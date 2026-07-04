import { NextRequest, NextResponse } from "next/server";
import { parseCSP } from "@/lib/csp-parser";
import { AnalysisResult, SECURITY_HEADERS } from "@/lib/types";
import { analyzePageResources } from "@/lib/resource-analyzer";

export async function POST(request: NextRequest) {
  try {
    const { url } = await request.json();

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
        { error: "Invalid URL format" },
        { status: 400 }
      );
    }

    // Fetch headers from the target URL
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    let response: Response;
    try {
      response = await fetch(targetUrl.toString(), {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
        headers: {
          "User-Agent": "CSP-Guardian/1.0 (Security Analysis Tool)",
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

    // Extract CSP headers
    const cspHeader = response.headers.get("content-security-policy");
    const cspReportOnlyHeader = response.headers.get("content-security-policy-report-only");

    // Extract other security headers
    const otherSecurityHeaders: Record<string, string> = {};
    for (const header of SECURITY_HEADERS) {
      const value = response.headers.get(header);
      if (value) {
        otherSecurityHeaders[header] = value;
      }
    }

    // Get page HTML content for resource analysis
    let resourceAnalysis = undefined;
    try {
      const html = await response.text();
      resourceAnalysis = analyzePageResources(html, targetUrl.toString());
    } catch {
      // Resource analysis is optional, continue without it
    }

    // Build the analysis result
    const result: AnalysisResult = {
      url: targetUrl.toString(),
      hasCSP: !!cspHeader || !!cspReportOnlyHeader,
      csp: cspHeader ? parseCSP(cspHeader) : null,
      reportOnly: cspReportOnlyHeader ? parseCSP(cspReportOnlyHeader) : null,
      otherSecurityHeaders,
      timestamp: new Date().toISOString(),
      resourceAnalysis,
    };

    // Add warning if no CSP at all
    if (!result.hasCSP) {
      result.error = "No Content-Security-Policy header found on this website";
    }

    return NextResponse.json(result);

  } catch (error) {
    console.error("Analysis error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred during analysis" },
      { status: 500 }
    );
  }
}
