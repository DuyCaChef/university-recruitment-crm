import type { ReactElement } from "react";

const SKELETON_KEYS = ["sk-1", "sk-2", "sk-3", "sk-4", "sk-5"] as const;

/**
 * Skeleton khớp kích thước thật cho bảng Desktop/Tablet và thẻ Mobile (DESIGN_SYSTEM.md Mục 9.2),
 * tránh nhảy bố cục (CLS) khi đang tải danh sách tin tuyển dụng.
 */
export function EmployerJobsSkeleton(): ReactElement {
  return (
    <div aria-label="Đang tải danh sách tin tuyển dụng" role="status">
      {/* Mobile skeleton cards */}
      <div className="space-y-3 bg-canvas p-3.5 md:hidden">
        {SKELETON_KEYS.slice(0, 3).map((key) => (
          <div
            key={key}
            className="space-y-3 rounded-card border border-line bg-surface p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="h-5 w-2/3 animate-pulse rounded-xs bg-subtle" />
              <div className="h-4 w-20 animate-pulse rounded-xs bg-subtle" />
            </div>
            <div className="flex gap-2">
              <div className="h-5 w-24 animate-pulse rounded-pill bg-subtle" />
              <div className="h-5 w-28 animate-pulse rounded-pill bg-subtle" />
            </div>
            <div className="h-16 w-full animate-pulse rounded-input bg-subtle" />
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div className="h-11 animate-pulse rounded-button bg-subtle" />
              <div className="h-11 animate-pulse rounded-button bg-subtle" />
            </div>
          </div>
        ))}
      </div>

      {/* Tablet & Desktop skeleton table */}
      <div className="hidden md:block">
        <div className="grid grid-cols-12 gap-4 border-b border-line bg-subtle px-5 py-3">
          <div className="col-span-5 h-3.5 w-28 animate-pulse rounded-xs bg-line" />
          <div className="col-span-2 h-3.5 w-20 animate-pulse rounded-xs bg-line" />
          <div className="col-span-2 h-3.5 w-20 animate-pulse rounded-xs bg-line" />
          <div className="col-span-3 ml-auto h-3.5 w-24 animate-pulse rounded-xs bg-line" />
        </div>

        <div className="divide-y divide-line">
          {SKELETON_KEYS.map((key) => (
            <div
              key={key}
              className="grid grid-cols-12 items-center gap-4 px-5 py-4"
            >
              <div className="col-span-5 space-y-2">
                <div className="h-4 w-4/5 animate-pulse rounded-xs bg-subtle" />
                <div className="flex gap-2">
                  <div className="h-4 w-24 animate-pulse rounded-pill bg-subtle" />
                  <div className="h-4 w-28 animate-pulse rounded-pill bg-subtle" />
                </div>
              </div>
              <div className="col-span-2">
                <div className="h-4 w-24 animate-pulse rounded-xs bg-subtle" />
              </div>
              <div className="col-span-2">
                <div className="h-4 w-20 animate-pulse rounded-xs bg-subtle" />
              </div>
              <div className="col-span-3 flex justify-end gap-2">
                <div className="h-9 w-20 animate-pulse rounded-button bg-subtle" />
                <div className="h-9 w-24 animate-pulse rounded-button bg-subtle" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
