import type { ReactElement } from "react";

export interface SavedJobsSkeletonProps {
  count?: number;
}

/**
 * Skeleton mô phỏng chính xác bố cục và chiều cao của `SavedJobCard` (tránh layout shift).
 */
export function SavedJobsSkeleton({
  count = 4,
}: SavedJobsSkeletonProps): ReactElement {
  return (
    <div
      role="status"
      aria-label="Đang tải danh sách việc làm đã lưu"
      className="space-y-3"
    >
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="animate-pulse rounded-card border border-line bg-surface p-5 shadow-sm"
        >
          <div className="flex flex-col gap-4 md:flex-row md:items-stretch md:justify-between">
            {/* Cột trái: Logo + thông tin chính */}
            <div className="flex min-w-0 flex-1 items-start gap-4">
              <div className="h-14 w-14 shrink-0 rounded-full border border-line bg-subtle" />

              <div className="min-w-0 flex-1 space-y-2.5">
                <div className="h-5 w-3/4 rounded-button bg-subtle md:w-2/3" />
                <div className="h-4 w-1/2 rounded-button bg-subtle md:w-2/5" />

                <div className="flex flex-wrap gap-2 pt-1">
                  <div className="h-4 w-28 rounded-pill bg-subtle" />
                  <div className="h-4 w-24 rounded-pill bg-subtle" />
                  <div className="h-4 w-24 rounded-pill bg-subtle" />
                  <div className="h-4 w-32 rounded-pill bg-subtle" />
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  <div className="h-6 w-16 rounded-pill bg-subtle" />
                  <div className="h-6 w-20 rounded-pill bg-subtle" />
                  <div className="h-6 w-14 rounded-pill bg-subtle" />
                </div>

                <div className="h-3.5 w-40 rounded-pill bg-subtle pt-1" />
              </div>
            </div>

            {/* Cột phải: Badge + nút hành động */}
            <div className="flex flex-row items-center justify-between gap-3 border-t border-line pt-3 md:w-[220px] md:shrink-0 md:flex-col md:items-end md:justify-between md:border-t-0 md:pt-0">
              <div className="h-6 w-28 rounded-pill bg-subtle" />
              <div className="flex items-center gap-2">
                <div className="h-9 w-24 rounded-button bg-subtle" />
                <div className="h-9 w-20 rounded-button bg-subtle" />
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
