import { useRef, type ChangeEvent, type ReactElement } from "react";
import { Camera, LockKeyhole, Mail } from "lucide-react";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import {
  ALLOWED_AVATAR_TYPES,
  MAX_AVATAR_BYTES,
} from "../constants/projectDomains";
import type { StudentProfile, UploadAvatarResponse } from "../types";

export interface AcademicInfoCardProps {
  profile: StudentProfile;
  isSuspended: boolean;
  isUploadingAvatar: boolean;
  isDeletingAvatar: boolean;
  onUploadAvatar: (
    file: File,
    callbacks: {
      onSuccess: (res: UploadAvatarResponse) => void;
      onError: (err: unknown) => void;
    },
  ) => void;
  onRequestDeleteAvatar: () => void;
  onNotice: (message: string) => void;
  onError: (message: string) => void;
}

export function AcademicInfoCard({
  profile,
  isSuspended,
  isUploadingAvatar,
  isDeletingAvatar,
  onUploadAvatar,
  onRequestDeleteAvatar,
  onNotice,
  onError,
}: AcademicInfoCardProps): ReactElement {
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const handleAvatarFileChange = (
    event: ChangeEvent<HTMLInputElement>,
  ): void => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      onError("Chỉ chấp nhận ảnh đại diện định dạng JPG, PNG hoặc WebP.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      onError("Dung lượng ảnh đại diện không được vượt quá 2 MB.");
      event.target.value = "";
      return;
    }

    onUploadAvatar(file, {
      onSuccess: () => {
        if (avatarInputRef.current) avatarInputRef.current.value = "";
        onNotice("Đã cập nhật ảnh đại diện mới.");
      },
      onError: (err) => {
        if (avatarInputRef.current) avatarInputRef.current.value = "";
        onError(extractApiErrorMessage(err, "Không thể tải lên ảnh đại diện."));
      },
    });
  };

  return (
    <div className="overflow-hidden rounded-card border border-line bg-surface shadow-sm">
      {/* Dải định danh thương hiệu AGU (Hero) */}
      <div className="agu-signature-hero relative overflow-hidden p-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-24 h-56 w-56 rounded-full border-[28px] border-white/[0.06]"
        />

        <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center">
          {/* Khối Ảnh đại diện có thể thay đổi */}
          <div className="flex shrink-0 flex-col items-start gap-2 md:items-center">
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={isSuspended || isUploadingAvatar}
              onChange={handleAvatarFileChange}
              className="sr-only"
            />
            <div className="relative">
              <button
                type="button"
                disabled={isSuspended || isUploadingAvatar}
                onClick={() => avatarInputRef.current?.click()}
                title="Nhấn để thay đổi ảnh đại diện (JPG, PNG, WebP tối đa 2MB)"
                aria-label="Thay đổi ảnh đại diện"
                className="group relative flex h-20 w-20 items-center justify-center overflow-hidden rounded-pill bg-sand text-h2 font-extrabold text-[var(--c-signature-hero-from)] ring-4 ring-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-60"
              >
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.fullName || "Ảnh đại diện sinh viên"}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span>
                    {(profile.fullName || "SV").trim().charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="absolute inset-0 flex items-center justify-center bg-ink/45 text-white opacity-0 transition-opacity group-hover:opacity-100">
                  <Camera className="h-5 w-5" aria-hidden="true" />
                </span>
              </button>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-0.5 -right-0.5 flex h-7 w-7 items-center justify-center rounded-pill border-2 border-[var(--c-signature-hero-mid)] bg-sand text-[var(--c-signature-hero-from)] shadow-sm"
              >
                <Camera className="h-3.5 w-3.5" />
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-caption">
              <button
                type="button"
                disabled={isSuspended || isUploadingAvatar}
                onClick={() => avatarInputRef.current?.click()}
                className="inline-flex min-h-11 items-center rounded-pill bg-white/15 px-3 font-semibold text-white transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-50 desktop:min-h-7"
              >
                {isUploadingAvatar ? "Đang tải..." : "Đổi ảnh"}
              </button>
              {profile.avatarUrl && (
                <button
                  type="button"
                  disabled={isSuspended || isDeletingAvatar}
                  onClick={onRequestDeleteAvatar}
                  className="inline-flex min-h-11 items-center rounded-pill bg-white/10 px-2.5 font-semibold text-white/90 transition-colors hover:bg-danger-600 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-50 desktop:min-h-7"
                >
                  Gỡ ảnh
                </button>
              )}
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <h2 className="text-h2 font-bold text-white">
              {profile.fullName || "Sinh viên AGU"}
            </h2>

            {profile.originalFullName &&
              profile.displayName &&
              profile.displayName !== profile.originalFullName && (
                <p className="mt-0.5 text-caption text-white/75">
                  Tên theo hồ sơ gốc AGU: {profile.originalFullName}
                </p>
              )}

            <p className="mt-1.5 inline-flex items-center rounded-pill border border-white/20 bg-white/10 px-2.5 py-0.5 font-mono text-mono font-semibold text-sand tabular-nums">
              {profile.studentCode}
            </p>
            <p className="mt-2 flex items-center gap-2 truncate text-small text-white/90">
              <Mail className="h-4 w-4 shrink-0 text-sand" aria-hidden="true" />
              <span className="truncate">{profile.institutionalEmail}</span>
            </p>
          </div>
        </div>
      </div>

      {/* Dải thông tin học thuật cố định từ dữ liệu gốc */}
      <div className="bg-surface p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <span
            title="Thông tin Khoa, Ngành, Khóa và MSSV do Nhà trường quản lý"
            className="inline-flex items-center gap-1 rounded-pill border border-line bg-subtle px-2.5 py-0.5 text-caption font-medium text-ink-2"
          >
            <LockKeyhole className="h-3 w-3 text-brand-text" aria-hidden="true" />
            Dữ liệu gốc AGU
          </span>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <div>
            <p className="text-caption text-ink-3">Khoa</p>
            <p className="mt-1 text-small font-semibold text-ink">
              {profile.faculty || "Chưa cập nhật"}
            </p>
          </div>
          <div>
            <p className="text-caption text-ink-3">Ngành đào tạo</p>
            <p className="mt-1 text-small font-semibold text-ink">
              {profile.major || "Chưa cập nhật"}
            </p>
          </div>
          <div>
            <p className="text-caption text-ink-3">Khóa tuyển sinh</p>
            <p className="mt-1 text-small font-semibold text-ink tabular-nums">
              {profile.academicYear
                ? `Khóa ${profile.academicYear}`
                : "Chưa cập nhật"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
