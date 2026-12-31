import { cva } from "class-variance-authority";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 font-semibold rounded-button transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60 disabled:translate-y-0 disabled:shadow-none select-none",
  {
    variants: {
      variant: {
        primary:
          "bg-brand-600 text-white shadow-sm hover:bg-brand-solid-hover active:bg-brand-solid-active",
        secondary:
          "bg-clay-600 text-white shadow-sm hover:opacity-95 active:opacity-100",
        outline:
          "border border-line-strong bg-transparent text-ink hover:border-brand-400 hover:bg-brand-50 active:bg-brand-100",
        ghost:
          "bg-transparent text-brand-text hover:bg-brand-50 active:bg-brand-100",
        success:
          "bg-sage-600 text-white shadow-sm hover:bg-sage-700 active:bg-sage-700",
        danger:
          "bg-danger-600 text-white shadow-sm hover:bg-danger-700 active:bg-danger-700",
      },
      size: {
        sm: "h-9 px-3 text-small",
        md: "h-11 px-4 text-body",
        lg: "h-[52px] px-6 text-body-lg font-semibold",
      },
      fullWidth: {
        true: "w-full",
        false: "",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
      fullWidth: false,
    },
  },
);

export const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-pill px-2.5 py-0.5 text-caption font-semibold tracking-wide uppercase tabular-nums transition-colors",
  {
    variants: {
      variant: {
        success: "bg-success-bg text-success-ink border border-success-border",
        warning: "bg-warning-bg text-warning-ink border border-warning-border",
        danger:  "bg-danger-bg text-danger-ink border border-danger-border",
        info:    "bg-info-bg text-info-ink border border-info-border",
        neutral: "bg-neutral-bg text-neutral-ink border border-neutral-border",
        brand:   "bg-brand-100 text-brand-text border border-brand-200",
        clay:    "bg-clay-100 text-clay-ink border border-clay-600/20",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  },
);

export const alertVariants = cva(
  "relative w-full rounded-card border p-4 text-body transition-colors flex items-start gap-3",
  {
    variants: {
      variant: {
        info:    "bg-info-bg text-info-ink border-info-border",
        success: "bg-success-bg text-success-ink border-success-border",
        warning: "bg-warning-bg text-warning-ink border-warning-border",
        danger:  "bg-danger-bg text-danger-ink border-danger-border",
      },
    },
    defaultVariants: {
      variant: "info",
    },
  },
);

export const bannerVariants = cva(
  "w-full px-4 py-3 text-small font-medium flex items-center justify-between gap-3 border-b transition-colors",
  {
    variants: {
      variant: {
        info:    "bg-info-bg text-info-ink border-info-border",
        warning: "bg-warning-bg text-warning-ink border-warning-border",
        danger:  "bg-danger-bg text-danger-ink border-danger-border",
      },
    },
    defaultVariants: {
      variant: "info",
    },
  },
);
