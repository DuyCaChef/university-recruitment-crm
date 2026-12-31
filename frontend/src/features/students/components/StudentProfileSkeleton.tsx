import type { ReactElement } from "react";

/**
 * Skeleton mô phỏng bố cục trang Hồ sơ sinh viên (/student/profile) để tránh CLS.
 */
export function StudentProfileSkeleton(): ReactElement {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Đang tải hồ sơ sinh viên"
      className="animate-pulse space-y-6"
    >
      {/* Header trang */}
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="space-y-2">
          <div className="h-7 w-48 rounded-button bg-subtle" />
          <div className="h-4 w-80 max-w-full rounded-button bg-subtle" />
        </div>
        <div className="h-6 w-24 rounded-pill bg-subtle" />
      </div>

      {/* Thanh hoàn thiện hồ sơ */}
      <div className="rounded-card border border-line bg-surface p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="h-4 w-44 rounded-button bg-subtle" />
          <div className="h-4 w-28 rounded-button bg-subtle" />
        </div>
        <div className="mt-2.5 h-2 w-full rounded-pill bg-subtle" />
      </div>

      {/* Khối 1: AcademicInfoCard + VisibilityToggleCard */}
      <div className="grid gap-4 desktop:grid-cols-[minmax(0,1.55fr)_minmax(280px,.45fr)]">
        <div className="rounded-card border border-line bg-surface p-5 shadow-sm">
          <div className="flex flex-col gap-4 md:flex-row md:items-center">
            <div className="flex shrink-0 flex-col items-start gap-2 md:items-center">
              <div className="h-20 w-20 rounded-pill bg-subtle" />
              <div className="h-4 w-16 rounded-pill bg-subtle" />
            </div>
            <div className="flex-1 space-y-2.5">
              <div className="h-5 w-52 rounded-button bg-subtle" />
              <div className="h-4 w-28 rounded-button bg-subtle" />
              <div className="h-4 w-60 max-w-full rounded-button bg-subtle" />
            </div>
          </div>
          <div className="mt-5 grid gap-3 border-t border-line pt-5 md:grid-cols-3">
            <div className="space-y-1.5">
              <div className="h-3 w-12 rounded-pill bg-subtle" />
              <div className="h-4 w-36 rounded-button bg-subtle" />
            </div>
            <div className="space-y-1.5">
              <div className="h-3 w-20 rounded-pill bg-subtle" />
              <div className="h-4 w-40 rounded-button bg-subtle" />
            </div>
            <div className="space-y-1.5">
              <div className="h-3 w-24 rounded-pill bg-subtle" />
              <div className="h-4 w-20 rounded-button bg-subtle" />
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-card border border-line bg-surface p-5 shadow-sm">
          <div className="space-y-3">
            <div className="flex items-start justify-between">
              <div className="h-10 w-10 rounded-card bg-subtle" />
              <div className="h-7 w-12 rounded-pill bg-subtle" />
            </div>
            <div className="h-5 w-40 rounded-button bg-subtle" />
            <div className="h-12 w-full rounded-button bg-subtle" />
          </div>
          <div className="mt-4 border-t border-line pt-3">
            <div className="h-8 w-full rounded-button bg-subtle" />
          </div>
        </div>
      </div>

      {/* Khối 2: PersonalInfoForm */}
      <div className="rounded-card border border-line bg-surface p-5 shadow-sm">
        <div className="space-y-2">
          <div className="h-5 w-40 rounded-button bg-subtle" />
          <div className="h-4 w-72 max-w-full rounded-button bg-subtle" />
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="h-11 rounded-input bg-subtle md:col-span-2" />
          <div className="h-11 rounded-input bg-subtle" />
          <div className="h-11 rounded-input bg-subtle" />
          <div className="h-11 rounded-input bg-subtle" />
          <div className="h-11 rounded-input bg-subtle" />
          <div className="h-11 rounded-input bg-subtle md:col-span-2" />
          <div className="h-24 rounded-input bg-subtle md:col-span-2" />
        </div>
      </div>

      {/* Khối 3: Hồ sơ năng lực */}
      <div className="rounded-card border border-line bg-surface p-5 shadow-sm">
        <div className="flex gap-3 border-b border-line pb-3">
          <div className="h-8 w-24 rounded-button bg-subtle" />
          <div className="h-8 w-28 rounded-button bg-subtle" />
          <div className="h-8 w-32 rounded-button bg-subtle" />
        </div>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <div className="h-10 w-36 rounded-pill bg-subtle" />
          <div className="h-10 w-44 rounded-pill bg-subtle" />
          <div className="h-10 w-32 rounded-pill bg-subtle" />
          <div className="h-10 w-40 rounded-pill bg-subtle" />
        </div>
      </div>
    </div>
  );
}
