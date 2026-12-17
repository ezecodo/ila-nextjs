"use client";

// Esqueleto de carga compartido por las pestañas del panel
export default function DashSkeleton({ label, rows = 4 }) {
  return (
    <div role="status" aria-live="polite" className="animate-pulse">
      <span className="sr-only">{label}</span>
      <div className="mb-5 h-6 w-48 bg-gray-200 dark:bg-gray-700" />
      <div className="space-y-3">
        {Array.from({ length: rows }, (_, i) => (
          <div
            key={i}
            className="flex gap-3 border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-800"
          >
            <div className="aspect-[4/3] w-24 shrink-0 bg-gray-200 dark:bg-gray-700" />
            <div className="flex-1 space-y-2 py-1">
              <div className="h-3.5 w-3/4 bg-gray-200 dark:bg-gray-700" />
              <div className="h-3 w-1/2 bg-gray-100 dark:bg-gray-700/60" />
              <div className="h-3 w-1/3 bg-gray-100 dark:bg-gray-700/60" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
