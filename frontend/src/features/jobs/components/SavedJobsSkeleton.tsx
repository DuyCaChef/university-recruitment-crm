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
          className="animate-pulse rounded-card border border-line bg-surface p-4 shadow-sm md:px-5 md:py-4"
        >
          <div className="flex flex-col gap-3.5 md:flex-row md:items-stretch md:justify-between md:gap-5">
            {/* Cột trái: Logo tròn + thông tin chính */}
            <div className="flex min-w-0 flex-1 items-start gap-3.5">
              <div className="h-12 w-12 shrink-0 rounded-full border border-line bg-subtle" />

              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-5 w-3/4 rounded-button bg-subtle md:w-2/3" />
                <div className="h-4 w-1/2 rounded-button bg-subtle md:w-2/5" />

                <div className="flex items-center justify-between gap-4 pt-0.5">
                  <div className="h-4 w-28 rounded-pill bg-subtle" />
                  <div className="h-3.5 w-28 rounded-pill bg-subtle" />
                </div>

                <div className="flex flex-wrap gap-2">
                  <div className="h-3.5 w-24 rounded-pill bg-subtle" />
                  <div className="h-3.5 w-24 rounded-pill bg-subtle" />
                  <div className="h-3.5 w-32 rounded-pill bg-subtle" />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <div className="flex flex-wrap gap-1.5">
                    <div className="h-6 w-16 rounded-pill bg-subtle" />
                    <div className="h-6 w-20 rounded-pill bg-subtle" />
                    <div className="h-6 w-14 rounded-pill bg-subtle" />
                  </div>
                  <div className="h-3.5 w-24 rounded-pill bg-subtle" />
                </div>
              </div>
            </div>

            {/* Cột phải: Badge + nút hành động */}
            <div className="flex flex-col gap-3 border-t border-line pt-3 md:w-[228px] md:shrink-0 md:items-end md:justify-between md:border-t-0 md:pt-0">
              <div className="h-6 w-28 rounded-pill bg-subtle" />
              <div className="flex items-center gap-2 md:justify-end">
                <div className="h-11 flex-1 rounded-button bg-subtle desktop:h-9 desktop:w-28 desktop:flex-none" />
                <div className="h-11 w-24 rounded-button bg-subtle desktop:h-9 desktop:w-20" />
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
