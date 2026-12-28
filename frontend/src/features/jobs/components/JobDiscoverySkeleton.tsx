import type { ReactElement } from "react";

export interface JobDiscoverySkeletonProps {
  count?: number;
}

/**
 * JobDiscoverySkeleton — Khung chờ đúng bố cục thẻ JobDiscoveryCard để chống nhảy bố cục (CLS).
 */
export function JobDiscoverySkeleton({
  count = 6,
}: JobDiscoverySkeletonProps): ReactElement {
  return (
    <div
      role="status"
      aria-label="Đang tải danh sách việc làm"
      className="grid grid-cols-1 gap-4 desktop:grid-cols-2"
    >
      {Array.from({ length: count }, (_, idx) => (
        <div
          key={idx}
          className="flex flex-col rounded-card border border-line bg-surface p-5 shadow-sm"
        >
          <div className="flex items-start gap-3.5">
            <div className="h-12 w-12 shrink-0 animate-pulse rounded-input bg-subtle" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="h-5 w-4/5 animate-pulse rounded-button bg-subtle" />
              <div className="h-4 w-1/2 animate-pulse rounded-button bg-subtle" />
              <div className="h-3 w-2/5 animate-pulse rounded-button bg-subtle" />
            </div>
          </div>

          <div className="mt-4 h-10 w-full animate-pulse rounded-input bg-canvas" />

          <div className="mt-3.5 flex flex-wrap gap-2">
            <div className="h-4 w-24 animate-pulse rounded-button bg-subtle" />
            <div className="h-4 w-28 animate-pulse rounded-button bg-subtle" />
            <div className="h-4 w-24 animate-pulse rounded-button bg-subtle" />
          </div>

          <div className="mt-3.5 flex flex-wrap gap-1.5">
            <div className="h-6 w-16 animate-pulse rounded-pill bg-subtle" />
            <div className="h-6 w-20 animate-pulse rounded-pill bg-subtle" />
            <div className="h-6 w-14 animate-pulse rounded-pill bg-subtle" />
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-line pt-3.5">
            <div className="h-4 w-20 animate-pulse rounded-button bg-subtle" />
            <div className="h-6 w-24 animate-pulse rounded-button bg-subtle" />
          </div>
        </div>
      ))}
    </div>
  );
}
