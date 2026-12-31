import {
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type ReactElement,
} from "react";
import {
  Check,
  Download,
  Eye,
  FileCheck2,
  FileText,
  Loader2,
  Pencil,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Alert, Badge, Button, Input } from "@/components/ui";
import { cn } from "@/shared/lib/cn";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import { formatSize } from "@/shared/lib/format";
import { studentProfileApi } from "../api/studentProfileApi";
import { MAX_CV_BYTES } from "../constants/projectDomains";
import type { ConfirmDeleteTarget, StudentCv } from "../types";

export interface CvsSectionProps {
  cvs: StudentCv[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  isSuspended: boolean;
  isUploading: boolean;
  isSettingDefault: boolean;
  isRenaming: boolean;
  onUploadCv: (
    params: { title: string; isDefault: boolean; file: File },
    callbacks: {
      onSuccess: () => void;
      onError: (err: unknown) => void;
    },
  ) => void;
  onSetDefaultCv: (
    cvId: string,
    callbacks: {
      onSuccess: () => void;
      onError: (err: unknown) => void;
    },
  ) => void;
  onRenameCv: (
    params: { id: string; title: string },
    callbacks: {
      onSuccess: () => void;
      onError: (err: unknown) => void;
    },
  ) => void;
  onRequestDelete: (target: ConfirmDeleteTarget) => void;
  onNotice: (message: string) => void;
  onError: (message: string) => void;
}

export function CvsSection({
  cvs,
  isLoading,
  isError,
  onRetry,
  isSuspended,
  isUploading,
  isSettingDefault,
  isRenaming,
  onUploadCv,
  onSetDefaultCv,
  onRenameCv,
  onRequestDelete,
  onNotice,
  onError,
}: CvsSectionProps): ReactElement {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [cvTitle, setCvTitle] = useState<string>("");
  const [cvDefault, setCvDefault] = useState<boolean>(false);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [cvUploadError, setCvUploadError] = useState<string | null>(null);
  const [renamingCvId, setRenamingCvId] = useState<string | null>(null);
  const [renamingTitle, setRenamingTitle] = useState<string>("");
  const [openingCvAction, setOpeningCvAction] = useState<{
    id: string;
    mode: "preview" | "download";
  } | null>(null);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>): void => {
    setCvUploadError(null);
    const file = event.target.files?.[0] ?? null;
    if (!file) {
      setSelectedFile(null);
      return;
    }

    const isPdf =
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      setSelectedFile(null);
      setCvUploadError("Chỉ chấp nhận tệp CV định dạng PDF (.pdf).");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_CV_BYTES) {
      setSelectedFile(null);
      setCvUploadError("Dung lượng tệp CV không được vượt quá 5 MB.");
      event.target.value = "";
      return;
    }

    setSelectedFile(file);
    if (!cvTitle.trim()) {
      const baseName = file.name.replace(/\.pdf$/i, "").slice(0, 150);
      setCvTitle(baseName);
    }
  };

  const handleDroppedFile = (file: File | undefined): void => {
    if (!file) return;
    setCvUploadError(null);

    const isPdf =
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      setSelectedFile(null);
      setCvUploadError("Chỉ chấp nhận tệp CV định dạng PDF (.pdf).");
      return;
    }

    if (file.size > MAX_CV_BYTES) {
      setSelectedFile(null);
      setCvUploadError("Dung lượng tệp CV không được vượt quá 5 MB.");
      return;
    }

    setSelectedFile(file);
    if (!cvTitle.trim()) {
      setCvTitle(file.name.replace(/\.pdf$/i, "").slice(0, 150));
    }
  };

  const handleDragOver = (event: DragEvent<HTMLButtonElement>): void => {
    event.preventDefault();
    if (!isSuspended && !isUploading) setIsDraggingFile(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLButtonElement>): void => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsDraggingFile(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLButtonElement>): void => {
    event.preventDefault();
    setIsDraggingFile(false);
    if (isSuspended || isUploading) return;
    handleDroppedFile(event.dataTransfer.files[0]);
  };

  const handleRemoveSelectedFile = (): void => {
    setSelectedFile(null);
    setCvTitle("");
    setCvDefault(false);
    setCvUploadError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleUploadSubmit = (): void => {
    if (isSuspended) return;
    if (!selectedFile) {
      setCvUploadError("Vui lòng chọn tệp CV định dạng PDF.");
      return;
    }
    if (!cvTitle.trim()) {
      setCvUploadError("Vui lòng nhập tên gợi nhớ cho bản CV.");
      return;
    }

    onUploadCv(
      {
        title: cvTitle.trim(),
        isDefault: cvDefault,
        file: selectedFile,
      },
      {
        onSuccess: () => {
          setSelectedFile(null);
          setCvTitle("");
          setCvDefault(false);
          setCvUploadError(null);
          if (fileInputRef.current) fileInputRef.current.value = "";
          onNotice("Đã tải lên bản CV mới vào kho lưu trữ.");
        },
        onError: (err) => {
          setCvUploadError(
            extractApiErrorMessage(
              err,
              "Tải lên CV thất bại. Vui lòng thử lại.",
            ),
          );
        },
      },
    );
  };

  const handleSetDefault = (cvId: string): void => {
    if (isSuspended) return;
    onSetDefaultCv(cvId, {
      onSuccess: () => {
        onNotice("Đã cập nhật CV mặc định cho các lần ứng tuyển.");
      },
      onError: (err) => {
        onError(extractApiErrorMessage(err, "Không thể đặt CV mặc định."));
      },
    });
  };

  const handlePreviewCv = async (cv: StudentCv): Promise<void> => {
    if (isSuspended || openingCvAction) return;
    setOpeningCvAction({ id: cv.id, mode: "preview" });
    try {
      const result = await studentProfileApi.getCvDownloadUrl(cv.id);
      if (!result.url) {
        onError("Không lấy được đường dẫn xem trước tệp CV.");
        return;
      }
      window.open(result.url, "_blank", "noopener,noreferrer");
    } catch (err) {
      onError(extractApiErrorMessage(err, "Không thể mở xem trước tệp CV."));
    } finally {
      setOpeningCvAction(null);
    }
  };

  const handleDownloadCv = async (cv: StudentCv): Promise<void> => {
    if (isSuspended || openingCvAction) return;
    setOpeningCvAction({ id: cv.id, mode: "download" });
    try {
      const result = await studentProfileApi.getCvDownloadUrl(cv.id);
      if (!result.url) {
        onError("Không lấy được đường dẫn tải tệp CV.");
        return;
      }

      const fileName =
        cv.file?.originalName ||
        `${cv.title.trim().replace(/[\\/:*?"<>|]/g, "_") || "CV"}.pdf`;

      try {
        const response = await fetch(result.url);
        if (!response.ok) {
          throw new Error("Download fetch failed");
        }
        const blob = await response.blob();
        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      } catch {
        // Fallback nếu MinIO presigned URL chặn CORS fetch blob
        const link = document.createElement("a");
        link.href = result.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        link.remove();
      }
    } catch (err) {
      onError(extractApiErrorMessage(err, "Không thể tải xuống tệp CV."));
    } finally {
      setOpeningCvAction(null);
    }
  };

  const startRenaming = (cv: StudentCv): void => {
    if (isSuspended) return;
    setRenamingCvId(cv.id);
    setRenamingTitle(cv.title);
  };

  const submitRename = (cvId: string): void => {
    if (isSuspended) return;
    const trimmed = renamingTitle.trim();
    if (!trimmed) return;

    onRenameCv(
      { id: cvId, title: trimmed },
      {
        onSuccess: () => {
          setRenamingCvId(null);
          setRenamingTitle("");
          onNotice("Đã đổi tên gợi nhớ cho bản CV.");
        },
        onError: (err) => {
          onError(extractApiErrorMessage(err, "Không thể đổi tên CV."));
        },
      },
    );
  };

  return (
    <section
      id="cvs-section"
      className="rounded-card border border-line bg-surface p-5 shadow-sm"
    >
      <div>
        <div className="flex items-center gap-2.5">
          <FileText
            className="h-5 w-5 shrink-0 text-brand-600"
            aria-hidden="true"
          />
          <h2 className="text-h2 text-ink">Kho lưu trữ CV</h2>
        </div>
        <p className="mt-1 text-small text-ink-2">
          Quản lý nhiều phiên bản CV định dạng PDF cho từng vị trí ứng tuyển.
        </p>
      </div>

      <div className="mt-5 grid gap-4 desktop:grid-cols-[minmax(0,1fr)_340px]">
        {/* Danh sách CV hiện có */}
        <div className="space-y-3">
          {isLoading ? (
            <div
              role="status"
              aria-busy="true"
              aria-label="Đang tải kho lưu trữ CV"
              className="animate-pulse space-y-3"
            >
              <div className="h-20 rounded-card bg-subtle" />
              <div className="h-20 rounded-card bg-subtle" />
            </div>
          ) : isError ? (
            <Alert variant="danger" title="Không thể tải kho lưu trữ CV">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <span>
                  Đã có lỗi xảy ra khi tải danh sách CV. Vui lòng thử lại.
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={onRetry}
                  className="shrink-0 bg-surface"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>Thử lại</span>
                </Button>
              </div>
            </Alert>
          ) : cvs.length === 0 ? (
            <div className="rounded-card border border-dashed border-line-strong py-10 text-center">
              <FileText className="mx-auto h-8 w-8 text-ink-3" />
              <p className="mt-3 text-small font-semibold text-ink">
                Chưa có CV trong kho cá nhân
              </p>
              <p className="mt-1 text-small text-ink-2">
                Tải lên bản PDF đầu tiên để sẵn sàng nộp đơn ứng tuyển.
              </p>
            </div>
          ) : (
            cvs.map((cv) => (
              <div
                key={cv.id}
                className={cn(
                  "flex flex-col gap-3 rounded-input border p-4 transition-colors md:flex-row md:items-center",
                  cv.isDefault
                    ? "border-brand-300 bg-brand-50/45"
                    : "border-line bg-surface",
                )}
              >
                <div
                  className={cn(
                    "flex h-11 w-11 shrink-0 items-center justify-center rounded-input",
                    cv.isDefault
                      ? "bg-brand-600 text-white"
                      : "bg-subtle text-ink-2",
                  )}
                >
                  <FileText className="h-5 w-5" aria-hidden="true" />
                </div>

                <div className="min-w-0 flex-1">
                  {renamingCvId === cv.id ? (
                    <div className="flex flex-col gap-2 md:flex-row md:items-center">
                      <input
                        type="text"
                        value={renamingTitle}
                        maxLength={150}
                        disabled={isSuspended || isRenaming}
                        onChange={(e) => setRenamingTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            submitRename(cv.id);
                          } else if (e.key === "Escape") {
                            setRenamingCvId(null);
                          }
                        }}
                        aria-label="Tên gợi nhớ mới cho CV"
                        className="h-9 flex-1 rounded-input border-2 border-brand-600 bg-surface px-3 text-small text-ink focus:outline-none"
                      />
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          isLoading={isRenaming}
                          disabled={
                            isSuspended || !renamingTitle.trim() || isRenaming
                          }
                          onClick={() => submitRename(cv.id)}
                        >
                          Lưu
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={isRenaming}
                          onClick={() => setRenamingCvId(null)}
                        >
                          Hủy
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-small font-bold text-ink">
                          {cv.title}
                        </p>
                        {cv.isDefault && (
                          <Badge variant="brand">Mặc định</Badge>
                        )}
                      </div>
                      <p className="mt-1 text-caption text-ink-3 tabular-nums">
                        {cv.file?.originalName ?? "CV.pdf"} ·{" "}
                        {formatSize(cv.file?.sizeBytes ?? 0)}
                      </p>
                    </>
                  )}
                </div>

                {renamingCvId !== cv.id && (
                  <div className="flex flex-wrap items-center gap-1">
                    {!cv.isDefault && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={isSuspended || isSettingDefault}
                        onClick={() => handleSetDefault(cv.id)}
                      >
                        <Check className="h-4 w-4" aria-hidden="true" />
                        Đặt mặc định
                      </Button>
                    )}
                    <button
                      type="button"
                      title="Xem trước"
                      aria-label={`Xem trước ${cv.title}`}
                      disabled={isSuspended || openingCvAction?.id === cv.id}
                      onClick={() => void handlePreviewCv(cv)}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-button text-ink-2 hover:bg-brand-50 hover:text-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:pointer-events-none disabled:opacity-40 desktop:h-9 desktop:w-9"
                    >
                      {openingCvAction?.id === cv.id &&
                      openingCvAction.mode === "preview" ? (
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      title="Đổi tên gợi nhớ"
                      disabled={isSuspended}
                      aria-label={`Đổi tên ${cv.title}`}
                      onClick={() => startRenaming(cv)}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-button text-ink-2 hover:bg-brand-50 hover:text-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:pointer-events-none disabled:opacity-40 desktop:h-9 desktop:w-9"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      title="Tải xuống"
                      aria-label={`Tải xuống ${cv.title}`}
                      disabled={isSuspended || openingCvAction?.id === cv.id}
                      onClick={() => void handleDownloadCv(cv)}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-button text-ink-2 hover:bg-brand-50 hover:text-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:pointer-events-none disabled:opacity-40 desktop:h-9 desktop:w-9"
                    >
                      {openingCvAction?.id === cv.id &&
                      openingCvAction.mode === "download" ? (
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <Download className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      title="Xóa CV"
                      disabled={isSuspended}
                      aria-label={`Xóa ${cv.title}`}
                      onClick={() =>
                        onRequestDelete({
                          type: "cv",
                          id: cv.id,
                          label: cv.title,
                          isDefaultCv: cv.isDefault,
                        })
                      }
                      className="inline-flex h-11 w-11 items-center justify-center rounded-button text-ink-2 hover:bg-danger-bg hover:text-danger-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:pointer-events-none disabled:opacity-40 desktop:h-9 desktop:w-9"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Form tải lên CV mới */}
        <div className="rounded-input border border-line bg-canvas p-4">
          <h3 className="text-h3 text-ink">Tải CV mới</h3>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            disabled={isSuspended || isUploading}
            onChange={handleFileChange}
            className="sr-only"
          />
          <div className="relative mt-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isSuspended || isUploading}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={cn(
                "flex w-full flex-col items-center rounded-card border border-dashed px-3 py-5 text-center transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                isDraggingFile
                  ? "border-brand-600 bg-brand-50"
                  : selectedFile
                    ? "border-success-border bg-success-bg/30"
                    : "border-line-strong bg-surface hover:border-brand-400",
              )}
            >
              {selectedFile ? (
                <FileCheck2
                  className="h-5 w-5 text-success-ink"
                  aria-hidden="true"
                />
              ) : (
                <Upload
                  className={cn(
                    "h-5 w-5",
                    isDraggingFile ? "text-brand-text" : "text-brand-600",
                  )}
                  aria-hidden="true"
                />
              )}
              <span className="mt-2 line-clamp-1 text-small font-semibold text-ink">
                {selectedFile ? selectedFile.name : "Kéo thả hoặc Chọn tệp PDF"}
              </span>
              <span
                className={cn(
                  "mt-1 text-caption",
                  selectedFile ? "text-success-ink" : "text-ink-3",
                )}
              >
                {selectedFile
                  ? "Tệp hợp lệ · Sẵn sàng tải lên"
                  : "Định dạng .pdf · Tối đa 5 MB"}
              </span>
            </button>
            {selectedFile && (
              <button
                type="button"
                onClick={handleRemoveSelectedFile}
                disabled={isSuspended || isUploading}
                aria-label="Bỏ tệp CV đã chọn"
                title="Bỏ tệp đã chọn"
                className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface text-ink-2 shadow-sm transition-colors hover:bg-danger-bg hover:text-danger-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-60 desktop:h-8 desktop:w-8"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {cvUploadError && (
            <p role="alert" className="mt-2 text-small text-danger-ink">
              {cvUploadError}
            </p>
          )}

          <Input
            id="cv-upload-title"
            label="Tên gợi nhớ *"
            value={cvTitle}
            disabled={isSuspended || isUploading}
            onChange={(event) => setCvTitle(event.target.value)}
            maxLength={150}
            containerClassName="mt-3"
            placeholder="VD: CV Thực tập sinh / CV Ứng tuyển"
          />

          <label className="mt-3 flex items-center gap-2 text-small text-ink-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={cvDefault}
              disabled={isSuspended || isUploading}
              onChange={(event) => setCvDefault(event.target.checked)}
              className="h-4 w-4 accent-brand-600"
            />
            Đặt làm CV mặc định
          </label>

          <Button
            type="button"
            size="md"
            fullWidth
            className="mt-4"
            onClick={handleUploadSubmit}
            isLoading={isUploading}
            disabled={
              !selectedFile || !cvTitle.trim() || isSuspended || isUploading
            }
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Tải lên CV</span>
          </Button>
        </div>
      </div>
    </section>
  );
}
