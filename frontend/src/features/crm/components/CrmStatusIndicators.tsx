import type { ReactElement } from "react";
import {
  Award,
  BadgeCheck,
  Ban,
  CheckCircle2,
  Clock,
  Handshake,
  PauseCircle,
  Sparkles,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui";
import { getCompanyInitials } from "@/features/companies/utils/verificationDisplay";
import { cn } from "@/shared/lib/cn";
import {
  RELATIONSHIP_STATUS_META_MAP,
  VERIFICATION_STATUS_META,
  type CompanyRelationshipStatus,
  type CompanyVerificationStatus,
} from "../types";

const STATUS_TEXT_CLASS: Record<string, string> = {
  success: "text-success-ink",
  warning: "text-warning-ink",
  danger: "text-danger-ink",
  info: "text-info-ink",
  clay: "text-clay-ink",
  neutral: "text-neutral-ink",
};

const AVATAR_TONES = [
  "border-brand-200 bg-brand-50 text-brand-700",
  "border-sand/60 bg-sand-100 text-sand-ink",
  "border-success-border/70 bg-success-bg text-success-ink",
  "border-clay-600/25 bg-clay-100 text-clay-ink",
  "border-info-border/60 bg-mauve-100 text-mauve-ink",
] as const;

export function VerificationStatusIcon({
  status,
  className = "h-3.5 w-3.5 shrink-0",
}: {
  status: CompanyVerificationStatus;
  className?: string;
}): ReactElement {
  switch (status) {
    case "APPROVED":
      return <BadgeCheck className={className} aria-hidden="true" />;
    case "REJECTED":
      return <XCircle className={className} aria-hidden="true" />;
    case "SUSPENDED":
      return <Ban className={className} aria-hidden="true" />;
    case "PENDING":
    default:
      return <Clock className={className} aria-hidden="true" />;
  }
}

export function RelationshipStatusIcon({
  status,
  className = "h-3.5 w-3.5 shrink-0",
}: {
  status: CompanyRelationshipStatus;
  className?: string;
}): ReactElement {
  switch (status) {
    case "NEW":
      return <Sparkles className={className} aria-hidden="true" />;
    case "POTENTIAL":
      return <TrendingUp className={className} aria-hidden="true" />;
    case "ACTIVE":
      return <Handshake className={className} aria-hidden="true" />;
    case "PARTNER":
      return <Award className={className} aria-hidden="true" />;
    case "INACTIVE":
    default:
      return <PauseCircle className={className} aria-hidden="true" />;
  }
}

/** Avatar tròn đồng nhất cho doanh nghiệp (logo hoặc 2 chữ cái pastel) */
export function CrmCompanyAvatar({
  name,
  logoUrl,
  size = "md",
  className,
}: {
  name: string;
  logoUrl: string | null;
  size?: "md" | "lg";
  className?: string;
}): ReactElement {
  const sizeClass =
    size === "lg" ? "h-14 w-14 text-h3 md:h-16 md:w-16" : "h-10 w-10 text-small";

  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt={`Logo ${name}`}
        className={cn(
          "shrink-0 rounded-full border border-line bg-surface object-cover shadow-sm",
          sizeClass,
          className,
        )}
      />
    );
  }

  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  const toneClass = AVATAR_TONES[hash % AVATAR_TONES.length];

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full border font-bold",
        sizeClass,
        toneClass,
        className,
      )}
    >
      {getCompanyInitials(name)}
    </div>
  );
}

/** Inline Status Indicator (DESIGN_SYSTEM.md 6.3 & 6.5 — không nền, không viền) */
export function VerificationStatusInline({
  status,
  labelOverride,
}: {
  status: CompanyVerificationStatus;
  labelOverride?: string;
}): ReactElement {
  const meta = VERIFICATION_STATUS_META[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap text-small font-semibold",
        STATUS_TEXT_CLASS[meta.variant] ?? "text-ink",
      )}
    >
      <VerificationStatusIcon status={status} />
      <span>{labelOverride || meta.label}</span>
    </span>
  );
}

/** Inline Status Indicator (DESIGN_SYSTEM.md 6.3 & 6.5 — không nền, không viền) */
export function RelationshipStatusInline({
  status,
  labelOverride,
}: {
  status: CompanyRelationshipStatus;
  labelOverride?: string;
}): ReactElement {
  const meta = RELATIONSHIP_STATUS_META_MAP[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap text-small font-semibold",
        STATUS_TEXT_CLASS[meta.variant] ?? "text-ink",
      )}
    >
      <RelationshipStatusIcon status={status} />
      <span>{labelOverride || meta.label}</span>
    </span>
  );
}

/** Inline Status Indicator cho trạng thái hoạt động của Contact trong bảng */
export function ContactActiveStatusInline({
  isActive,
}: {
  isActive: boolean;
}): ReactElement {
  return isActive ? (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-small font-semibold text-success-ink">
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Đang hoạt động</span>
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-small font-semibold text-danger-ink">
      <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Ngừng hoạt động</span>
    </span>
  );
}

/** Badge đầy đủ cho Hero / Header (DESIGN_SYSTEM.md 6.3) */
export function VerificationHeroBadge({
  status,
  label,
}: {
  status: CompanyVerificationStatus;
  label?: string;
}): ReactElement {
  const meta = VERIFICATION_STATUS_META[status];
  return (
    <Badge
      variant={meta.variant}
      className="px-3 py-1 normal-case tracking-normal shadow-sm"
      icon={<VerificationStatusIcon status={status} />}
    >
      {label || meta.label}
    </Badge>
  );
}

/** Badge đầy đủ cho Hero / Header (DESIGN_SYSTEM.md 6.3) */
export function RelationshipHeroBadge({
  status,
  label,
}: {
  status: CompanyRelationshipStatus;
  label?: string;
}): ReactElement {
  const meta = RELATIONSHIP_STATUS_META_MAP[status];
  return (
    <Badge
      variant={meta.variant}
      className="px-3 py-1 normal-case tracking-normal shadow-sm"
      icon={<RelationshipStatusIcon status={status} />}
    >
      {label || meta.label}
    </Badge>
  );
}
