    "use client";

import { CSPDirective } from "@/lib/types";
import { getDirectiveDescription } from "@/lib/csp-parser";

interface DirectiveCardProps {
  directive: CSPDirective;
}

export function DirectiveCard({ directive }: DirectiveCardProps) {
  const description = getDirectiveDescription(directive.name);

  return (
    <div className="border border-slate-200 rounded-lg p-4">
      <div className="flex items-start justify-between gap-2 mb-2">
        <h4 className="font-mono font-semibold text-slate-900">
          {directive.name}
        </h4>
      </div>
      <p className="text-xs text-slate-500 mb-3">{description}</p>
      <div className="flex flex-wrap gap-1.5">
        {directive.values.length > 0 ? (
          directive.values.map((value, idx) => (
            <ValueTag key={idx} value={value} />
          ))
        ) : (
          <span className="text-sm text-slate-400 italic">No values (boolean directive)</span>
        )}
      </div>
    </div>
  );
}

function ValueTag({ value }: { value: string }) {
  // Determine tag color based on value type
  let colorClasses = "bg-slate-100 text-slate-700";

  if (value === "'self'") {
    colorClasses = "bg-green-100 text-green-700";
  } else if (value === "'none'") {
    colorClasses = "bg-slate-200 text-slate-600";
  } else if (value === "'unsafe-inline'" || value === "'unsafe-eval'" || value === "'unsafe-hashes'") {
    colorClasses = "bg-red-100 text-red-700";
  } else if (value === "*" || value === "data:" || value === "blob:") {
    colorClasses = "bg-orange-100 text-orange-700";
  } else if (value.startsWith("'nonce-") || value.startsWith("'sha")) {
    colorClasses = "bg-blue-100 text-blue-700";
  } else if (value === "'strict-dynamic'") {
    colorClasses = "bg-purple-100 text-purple-700";
  } else if (value.startsWith("https://") || value.startsWith("https:")) {
    colorClasses = "bg-green-50 text-green-700";
  } else if (value.startsWith("http://") || value.startsWith("http:")) {
    colorClasses = "bg-red-50 text-red-700";
  }

  return (
    <span
      className={`inline-block px-2 py-1 text-xs font-mono rounded ${colorClasses} break-all`}
    >
      {value}
    </span>
  );
}
