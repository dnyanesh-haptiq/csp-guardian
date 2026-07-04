"use client";

import { useState, ReactNode } from "react";
import { AnalysisResult } from "@/lib/types";
import { getDomainFromUrl, isResourceAllowed } from "@/lib/resource-analyzer";

interface ComponentMapperProps {
  result: AnalysisResult;
}

type ViewMode = "by-directive" | "by-type" | "all";

const TYPE_ICONS: Record<string, ReactNode> = {
  script: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
    </svg>
  ),
  style: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
    </svg>
  ),
  image: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
  ),
  font: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129" />
    </svg>
  ),
  frame: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z" />
    </svg>
  ),
  media: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  object: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
    </svg>
  ),
  form: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  ),
  connect: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.111 16.404a5.5 5.5 0 017.778 0M12 20h.01m-7.08-7.071c3.904-3.905 10.236-3.905 14.141 0M1.394 9.393c5.857-5.857 15.355-5.857 21.213 0" />
    </svg>
  ),
  base: (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
    </svg>
  ),
};

const TYPE_LABELS: Record<string, string> = {
  script: "Scripts",
  style: "Stylesheets",
  image: "Images",
  font: "Fonts",
  frame: "Frames/Iframes",
  media: "Audio/Video",
  object: "Objects/Embeds",
  form: "Forms",
  connect: "Connections",
  base: "Base URI",
};

export function ComponentMapper({ result }: ComponentMapperProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("by-directive");
  const [expandedDirective, setExpandedDirective] = useState<string | null>(null);

  const { resourceAnalysis, csp } = result;

  if (!resourceAnalysis || resourceAnalysis.resources.length === 0) {
    return (
      <div className="text-center py-8">
        <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-3">
          <svg className="w-6 h-6 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M12 12h.01M12 12h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <p className="text-slate-600">No resources detected on this page</p>
        <p className="text-sm text-slate-400 mt-1">
          The page might be using dynamic loading or server-side rendering
        </p>
      </div>
    );
  }

  // Get CSP directive values map
  const directiveValuesMap = new Map<string, string[]>();
  if (csp) {
    for (const directive of csp.directives) {
      directiveValuesMap.set(directive.name, directive.values);
    }
  }

  // Get default-src values as fallback
  const defaultSrcValues = directiveValuesMap.get("default-src") || [];

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {Object.entries(resourceAnalysis.summary).map(([type, count]) => (
          <div key={type} className="flex items-center gap-2 p-3 bg-slate-50 rounded-lg">
            <div className="text-slate-500">{TYPE_ICONS[type] || TYPE_ICONS.script}</div>
            <div>
              <p className="text-lg font-semibold text-slate-900">{count}</p>
              <p className="text-xs text-slate-500">{TYPE_LABELS[type] || type}</p>
            </div>
          </div>
        ))}
      </div>

      {/* View Mode Toggle */}
      <div className="flex gap-1 bg-slate-100 rounded-lg p-1 w-fit">
        <button
          onClick={() => setViewMode("by-directive")}
          className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
            viewMode === "by-directive"
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          By Directive
        </button>
        <button
          onClick={() => setViewMode("by-type")}
          className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
            viewMode === "by-type"
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          By Type
        </button>
        <button
          onClick={() => setViewMode("all")}
          className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
            viewMode === "all"
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          All Resources
        </button>
      </div>

      {/* Resources by Directive */}
      {viewMode === "by-directive" && (
        <div className="space-y-3">
          {Object.entries(resourceAnalysis.directiveMapping).map(([directive, resources]) => {
            const directiveValues = directiveValuesMap.get(directive) || defaultSrcValues;
            const isExpanded = expandedDirective === directive;

            return (
              <div key={directive} className="border border-slate-200 rounded-lg overflow-hidden">
                <button
                  onClick={() => setExpandedDirective(isExpanded ? null : directive)}
                  className="w-full flex items-center justify-between p-4 bg-slate-50 hover:bg-slate-100 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <code className="text-sm font-semibold text-slate-700 bg-white px-2 py-1 rounded border">
                      {directive}
                    </code>
                    <span className="text-sm text-slate-500">
                      {resources.length} resource{resources.length !== 1 ? "s" : ""}
                    </span>
                    {!directiveValuesMap.has(directive) && defaultSrcValues.length > 0 && (
                      <span className="text-xs px-2 py-0.5 bg-blue-100 text-blue-700 rounded">
                        using default-src
                      </span>
                    )}
                    {!directiveValuesMap.has(directive) && defaultSrcValues.length === 0 && (
                      <span className="text-xs px-2 py-0.5 bg-red-100 text-red-700 rounded">
                        not defined
                      </span>
                    )}
                  </div>
                  <svg
                    className={`w-5 h-5 text-slate-400 transition-transform ${isExpanded ? "rotate-180" : ""}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {isExpanded && (
                  <div className="p-4 space-y-2">
                    {resources.map((resource, idx) => (
                      <ResourceItem
                        key={idx}
                        resource={resource}
                        directiveValues={directiveValues}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Resources by Type */}
      {viewMode === "by-type" && (
        <div className="space-y-3">
          {Object.entries(
            resourceAnalysis.resources.reduce((acc, resource) => {
              if (!acc[resource.type]) acc[resource.type] = [];
              acc[resource.type].push(resource);
              return acc;
            }, {} as Record<string, typeof resourceAnalysis.resources>)
          ).map(([type, resources]) => (
            <div key={type} className="border border-slate-200 rounded-lg overflow-hidden">
              <div className="flex items-center gap-2 p-4 bg-slate-50 border-b border-slate-200">
                <div className="text-slate-500">{TYPE_ICONS[type]}</div>
                <span className="font-medium text-slate-900">{TYPE_LABELS[type] || type}</span>
                <span className="text-sm text-slate-500">({resources.length})</span>
              </div>
              <div className="p-4 space-y-2">
                {resources.map((resource, idx) => {
                  const directiveValues = directiveValuesMap.get(resource.directive) || defaultSrcValues;
                  return (
                    <ResourceItem
                      key={idx}
                      resource={resource}
                      directiveValues={directiveValues}
                      showDirective
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* All Resources */}
      {viewMode === "all" && (
        <div className="border border-slate-200 rounded-lg overflow-hidden">
          <div className="max-h-96 overflow-y-auto p-4 space-y-2">
            {resourceAnalysis.resources.map((resource, idx) => {
              const directiveValues = directiveValuesMap.get(resource.directive) || defaultSrcValues;
              return (
                <ResourceItem
                  key={idx}
                  resource={resource}
                  directiveValues={directiveValues}
                  showDirective
                />
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

interface ResourceItemProps {
  resource: {
    type: string;
    url: string;
    source: string;
    directive: string;
    isInline: boolean;
    snippet?: string;
  };
  directiveValues: string[];
  showDirective?: boolean;
}

function ResourceItem({ resource, directiveValues, showDirective }: ResourceItemProps) {
  const { allowed, matchedBy } = isResourceAllowed(
    resource.url,
    resource.isInline,
    directiveValues
  );

  return (
    <div
      className={`flex items-start gap-3 p-3 rounded-lg border ${
        allowed
          ? "bg-green-50 border-green-200"
          : "bg-red-50 border-red-200"
      }`}
    >
      {/* Status Icon */}
      <div className="mt-0.5">
        {allowed ? (
          <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        ) : (
          <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        )}
      </div>

      {/* Resource Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap mb-1">
          <span className="text-slate-500">{TYPE_ICONS[resource.type]}</span>
          <span className="text-xs text-slate-500">{resource.source}</span>
          {showDirective && (
            <code className="text-xs bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded">
              {resource.directive}
            </code>
          )}
        </div>

        {resource.isInline ? (
          <div>
            <span className="text-sm font-medium text-slate-700">Inline {resource.type}</span>
            {resource.snippet && (
              <pre className="mt-1 p-2 bg-white rounded border border-slate-200 text-xs text-slate-600 overflow-x-auto">
                {resource.snippet}
              </pre>
            )}
          </div>
        ) : (
          <p className="text-sm font-mono text-slate-700 break-all">
            {getDomainFromUrl(resource.url)}
          </p>
        )}

        {/* CSP Match Info */}
        <p className={`text-xs mt-1 ${allowed ? "text-green-700" : "text-red-700"}`}>
          {allowed
            ? `Allowed by: ${matchedBy}`
            : directiveValues.length > 0
            ? "Not matched by any CSP value"
            : "No CSP directive defined"}
        </p>
      </div>
    </div>
  );
}
