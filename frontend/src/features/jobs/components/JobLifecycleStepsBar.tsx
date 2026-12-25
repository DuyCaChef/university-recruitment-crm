import { Fragment, type ReactElement } from "react";
import { Check } from "lucide-react";
import { cn } from "@/shared/lib/cn";

export interface JobLifecycleStepItem {
  step: 1 | 2 | 3 | 4;
  label: string;
  state: "active" | "done" | "todo";
}

export interface JobLifecycleStepsBarProps {
  steps: readonly JobLifecycleStepItem[];
  ariaLabel?: string;
}

/**
 * Thanh tiến trình vòng đời 4 bước phong cách tối giản hiện đại (modern utility stepper)
 * với điểm nhấn vàng hợp kim (`sand`) đồng bộ huy hiệu "Đối tác xác thực AGU" trên nền `.agu-signature-hero`.
 * Lưu ý: không dùng Tailwind opacity modifier (`/80`) trực tiếp trên biến CSS màu tùy biến để tương thích Tailwind v3.
 */
export function JobLifecycleStepsBar({
  steps,
  ariaLabel = "Quy trình vòng đời tin tuyển dụng AGU",
}: JobLifecycleStepsBarProps): ReactElement {
  return (
    <nav
      aria-label={ariaLabel}
      className="mt-4 rounded-card border border-white/15 bg-white/5 px-3.5 py-3 md:px-4"
    >
      <ol className="flex flex-col gap-3 desktop:flex-row desktop:items-center desktop:gap-0">
        {steps.map((item, index) => {
          const isActive = item.state === "active";
          const isDone = item.state === "done";
          const isLast = index === steps.length - 1;

          return (
            <Fragment key={item.step}>
              <li
                aria-current={isActive ? "step" : undefined}
                className="flex min-w-0 items-center gap-2.5 px-2 py-1 desktop:shrink-0"
              >
                <span
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-pill font-mono text-caption font-bold",
                    isActive &&
                      "bg-sand text-[var(--c-signature-hero-from)] ring-4 ring-white/15",
                    isDone &&
                      "border border-sand bg-sand text-[var(--c-signature-hero-from)]",
                    !isActive &&
                      !isDone &&
                      "border border-white/30 bg-transparent text-white/75",
                  )}
                >
                  {isDone ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    item.step
                  )}
                </span>

                <p
                  className={cn(
                    "truncate text-caption leading-tight",
                    isActive &&
                      "border-b-2 border-sand pb-0.5 font-bold text-white",
                    isDone && "font-semibold text-white",
                    !isActive && !isDone && "font-medium text-white/70",
                  )}
                >
                  {item.label}
                </p>
              </li>

              {!isLast && (
                <div
                  aria-hidden="true"
                  className={cn(
                    "hidden h-px min-w-[20px] flex-1 mx-2 desktop:block",
                    isDone ? "bg-sand" : "bg-white/20",
                  )}
                />
              )}
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
