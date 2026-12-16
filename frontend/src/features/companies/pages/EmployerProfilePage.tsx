import { useRef, useState, type ChangeEvent, type ReactElement } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { isAxiosError } from "axios";
import {
  AlertCircle,
  BadgeCheck,
  Ban,
  Building2,
  Camera,
  CheckCircle2,
  Clock,
  FileCheck2,
  History,
  Lock,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Users,
} from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  FormDialog,
  Input,
  Textarea,
} from "@/components/ui";
import { ERROR_MESSAGES } from "@/shared/constants/errors";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import { cn } from "@/shared/lib/cn";
import { formatDateTime } from "@/shared/lib/formatDate";
import { CompanyContactsPanel } from "../components/CompanyContactsPanel";
import { CompanySizeField } from "../components/CompanySizeField";
import {
  useMyCompany,
  useSubmitCompanyVerification,
  useUpdateMyCompany,
  useUploadCompanyLogo,
} from "../hooks/useCompanyQueries";
import {
  ALLOWED_COMPANY_LOGO_TYPES,
  companyProfileSchema,
  MAX_COMPANY_LOGO_BYTES,
  type CompanyProfileFormValues,
} from "../schemas/companyProfile.schema";
import type { DerivedVerificationDisplayState, MyCompanyProfile } from "../types";
import {
  DERIVED_VERIFICATION_UI,
  RELATIONSHIP_STATUS_META,
  REQUEST_STATUS_META,
} from "../utils/verificationDisplay";

function renderBadgeStateIcon(
  state: DerivedVerificationDisplayState,
): ReactElement {
  switch (state) {
    case "APPROVED":
      return <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case "REJECTED":
      return <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case "SUSPENDED":
      return <Ban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
    case "NOT_SUBMITTED":
    case "PENDING_REVIEW":
    default:
      return <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  }
}

function renderStateIcon(state: DerivedVerificationDisplayState): ReactElement {
  switch (state) {
    case "APPROVED":
      return <BadgeCheck className="h-6 w-6" aria-hidden="true" />;
    case "REJECTED":
      return <AlertCircle className="h-6 w-6" aria-hidden="true" />;
    case "SUSPENDED":
      return <Ban className="h-6 w-6" aria-hidden="true" />;
    case "NOT_SUBMITTED":
    case "PENDING_REVIEW":
    default:
      return <Clock className="h-6 w-6" aria-hidden="true" />;
  }
}

function normalizeWebsiteForSubmit(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

interface EmployerProfileContentProps {
  company: MyCompanyProfile;
}

function EmployerProfileContent({
  company,
}: EmployerProfileContentProps): ReactElement {
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"profile" | "contacts">("profile");

  const updateMutation = useUpdateMyCompany();
  const uploadLogoMutation = useUploadCompanyLogo();
  const submitVerificationMutation = useSubmitCompanyVerification();

  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<CompanyProfileFormValues>({
    resolver: zodResolver(companyProfileSchema),
    mode: "onBlur",
    values: {
      name: company.name ?? "",
      email: company.email ?? "",
      taxCode: company.taxCode ?? "",
      phone: company.phone ?? "",
      website: company.website ?? "",
      address: company.address ?? "",
      industry: company.industry ?? "",
      companySize: company.companySize ?? "",
      description: company.description ?? "",
    },
  });

  const watchedDescription =
    useWatch({ control, name: "description" }) ?? "";

  const stateUi = DERIVED_VERIFICATION_UI[company.displayVerificationState];
  const relationshipMeta = RELATIONSHIP_STATUS_META[company.relationshipStatus];
  const isApproved = company.displayVerificationState === "APPROVED";
  const latestRequest = company.verificationRequests[0] ?? null;
  const approvedAt =
    company.verificationRequests.find((req) => req.status === "APPROVED")
      ?.reviewedAt ?? null;
  const isEditable = company.canEditProfile;
  const isResubmit = company.displayVerificationState === "REJECTED";
  const isAnyMutationPending =
    updateMutation.isPending ||
    uploadLogoMutation.isPending ||
    submitVerificationMutation.isPending ||
    isSubmitting;

  const showSuccess = (message: string): void => {
    setErrorNotice(null);
    setNotice(message);
  };

  const showError = (message: string): void => {
    setNotice(null);
    setErrorNotice(message);
  };

  const handleSaveProfile = (values: CompanyProfileFormValues): void => {
    if (!isEditable) return;

    const cleanTaxCode = values.taxCode.replace(/\s+/g, "").trim();
    const cleanPhone = values.phone.replace(/[\s.-]/g, "").trim();

    updateMutation.mutate(
      {
        name: values.name.trim(),
        email: values.email.trim().toLowerCase(),
        taxCode: cleanTaxCode ? cleanTaxCode : null,
        phone: cleanPhone ? cleanPhone : null,
        website: normalizeWebsiteForSubmit(values.website),
        address: values.address.trim() ? values.address.trim() : null,
        industry: values.industry.trim() ? values.industry.trim() : null,
        companySize: values.companySize.trim() ? values.companySize.trim() : null,
        description: values.description.trim() ? values.description.trim() : null,
      },
      {
        onSuccess: () => {
          showSuccess("Đã lưu thông tin hồ sơ doanh nghiệp.");
        },
        onError: (err) => {
          if (isAxiosError<{ errorCode?: string; message?: string | string[] }>(err)) {
            const errorCode = err.response?.data?.errorCode;
            if (errorCode === "E02") {
              setError("taxCode", {
                type: "server",
                message: ERROR_MESSAGES.E02,
              });
            }
          }
          showError(
            extractApiErrorMessage(err, "Không thể cập nhật hồ sơ doanh nghiệp."),
          );
        },
      },
    );
  };

  const handleLogoFileChange = (event: ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0];
    if (!file || !isEditable) {
      event.target.value = "";
      return;
    }

    if (
      !ALLOWED_COMPANY_LOGO_TYPES.includes(
        file.type as (typeof ALLOWED_COMPANY_LOGO_TYPES)[number],
      )
    ) {
      showError("Chỉ chấp nhận logo định dạng PNG, JPG hoặc WEBP.");
      event.target.value = "";
      return;
    }

    if (file.size <= 0 || file.size > MAX_COMPANY_LOGO_BYTES) {
      showError("Dung lượng tệp logo phải lớn hơn 0 và không vượt quá 5MB.");
      event.target.value = "";
      return;
    }

    uploadLogoMutation.mutate(file, {
      onSuccess: () => {
        if (logoInputRef.current) logoInputRef.current.value = "";
        showSuccess("Đã cập nhật logo doanh nghiệp thành công.");
      },
      onError: (err) => {
        if (logoInputRef.current) logoInputRef.current.value = "";
        showError(
          extractApiErrorMessage(err, "Không thể tải lên logo doanh nghiệp."),
        );
      },
    });
  };

  const handleConfirmSubmitVerification = (): void => {
    submitVerificationMutation.mutate(undefined, {
      onSuccess: (res) => {
        setConfirmSubmitOpen(false);
        showSuccess(
          res.isResubmit
            ? "Đã nộp lại hồ sơ xét duyệt thành công. Hồ sơ đang chờ Career Center AGU thẩm định."
            : "Đã gửi yêu cầu xét duyệt thành công. Hồ sơ đang chờ Career Center AGU thẩm định.",
        );
      },
      onError: (err) => {
        setConfirmSubmitOpen(false);
        showError(
          extractApiErrorMessage(
            err,
            "Không thể gửi yêu cầu xét duyệt doanh nghiệp.",
          ),
        );
      },
    });
  };

  const companyInitial =
    (company.name.trim() || "DN").charAt(0).toUpperCase();

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Header trang & Huy hiệu trạng thái dẫn xuất */}
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-pill border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-caption font-semibold text-brand-700">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Hồ sơ đối tác doanh nghiệp</span>
          </span>
          <h1 className="mt-2 text-h1 text-ink">
            Hồ sơ Doanh nghiệp &amp; Xác thực
          </h1>
          <p className="mt-1 text-small text-ink-2">
            Hoàn thiện thông tin pháp nhân, logo đại diện và theo dõi tiến độ
            thẩm định tại Career Center AGU
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 md:pt-1">
          <Badge
            variant={stateUi.badgeVariant}
            className="px-3 py-1 shadow-sm"
            icon={renderBadgeStateIcon(company.displayVerificationState)}
          >
            {company.displayVerificationLabel || stateUi.badgeLabel}
          </Badge>
          <Badge
            variant={relationshipMeta.variant}
            className="px-3 py-1 shadow-sm"
            icon={
              <span
                className={cn(
                  "h-2 w-2 shrink-0 rounded-full",
                  relationshipMeta.dotClass,
                )}
                aria-hidden="true"
              />
            }
          >
            CRM: {relationshipMeta.label}
          </Badge>
        </div>
      </div>

      {/* Thông báo thao tác (Success / Error) */}
      {notice && (
        <Alert variant="success" title="Thành công">
          {notice}
        </Alert>
      )}
      {errorNotice && (
        <Alert variant="danger" title="Không thể thực hiện">
          {errorNotice}
        </Alert>
      )}

      {/* Tab điều hướng: Hồ sơ & xác thực / Danh bạ liên hệ */}
      <div
        role="tablist"
        aria-label="Phần hồ sơ doanh nghiệp"
        className="flex gap-1.5 border-b border-line"
      >
        {(
          [
            {
              key: "profile",
              label: "Hồ sơ & Xác thực",
              Icon: Building2,
            },
            {
              key: "contacts",
              label: "Danh bạ liên hệ",
              Icon: Users,
            },
          ] as const
        ).map(({ key, label, Icon }) => {
          const isSelected = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(key)}
              className={cn(
                "-mb-px inline-flex items-center gap-2 rounded-t-button border-b-2 px-4 py-2.5 text-small font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                isSelected
                  ? "border-brand-600 bg-brand-50/80 text-brand-700"
                  : "border-transparent text-ink-2 hover:bg-subtle/60 hover:text-ink",
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0",
                  isSelected ? "text-brand-600" : "text-ink-3",
                )}
                aria-hidden="true"
              />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === "contacts" ? (
        <CompanyContactsPanel
          canManage={company.verificationStatus !== "SUSPENDED"}
        />
      ) : (
        <>
          {/* Thẻ trạng thái xác thực & Hành động Submit / Resubmit (Trust Seal Banner) */}
          <section
            aria-label="Trạng thái xét duyệt doanh nghiệp"
            className={cn(
              "relative overflow-hidden rounded-panel border p-5 shadow-sm transition-colors md:p-6",
              isApproved
                ? "agu-signature-hero border-brand-700/20 text-white shadow-md"
                : company.displayVerificationState === "NOT_SUBMITTED" ||
                  company.displayVerificationState === "PENDING_REVIEW"
                  ? "border-warning-border bg-warning-bg/75"
                  : "border-danger-border bg-danger-bg/75",
            )}
          >
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex items-start gap-4">
                <div
                  className={cn(
                    "flex h-12 w-12 shrink-0 items-center justify-center rounded-card",
                    isApproved
                      ? "bg-sand/15 text-sand"
                      : company.displayVerificationState === "NOT_SUBMITTED" ||
                        company.displayVerificationState === "PENDING_REVIEW"
                        ? "border border-warning-border bg-surface text-warning-ink shadow-sm"
                        : "border border-danger-border bg-surface text-danger-ink shadow-sm",
                  )}
                >
                  {renderStateIcon(company.displayVerificationState)}
                </div>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2
                      className={cn(
                        "text-h3 font-bold",
                        isApproved ? "text-white" : "text-ink",
                      )}
                    >
                      {stateUi.title}
                    </h2>
                    {stateUi.canRecruit && (
                      <span className="inline-flex items-center gap-1 rounded-pill bg-sand/20 px-2.5 py-0.5 text-caption font-semibold text-sand">
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Đã mở khóa tuyển dụng</span>
                      </span>
                    )}
                  </div>
                  <p
                    className={cn(
                      "max-w-2xl text-small leading-relaxed",
                      isApproved ? "text-white/85" : "text-ink-2",
                    )}
                  >
                    {stateUi.description}
                  </p>
                </div>
              </div>

              {company.canSubmit ? (
                <div className="flex shrink-0 flex-col items-start gap-1.5 md:items-end">
                  <Button
                    type="button"
                    variant="primary"
                    size="md"
                    isLoading={submitVerificationMutation.isPending}
                    disabled={isDirty || isAnyMutationPending}
                    onClick={() => setConfirmSubmitOpen(true)}
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {isResubmit ? "Nộp lại hồ sơ" : "Gửi yêu cầu xét duyệt"}
                    </span>
                  </Button>
                  {isDirty && (
                    <span className="text-small font-medium text-warning-ink">
                      Hãy lưu thay đổi hồ sơ trước khi gửi xét duyệt
                    </span>
                  )}
                </div>
              ) : (
                <div className="flex shrink-0 flex-col items-start gap-2 md:items-end">
                  {(isApproved ? approvedAt : latestRequest?.createdAt) && (
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-pill border px-3 py-1 text-caption font-medium tabular-nums",
                        isApproved
                          ? "border-white/20 bg-white/10 text-white/90"
                          : "border-line bg-surface/80 text-ink-2",
                      )}
                    >
                      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {isApproved && approvedAt
                          ? `Đã duyệt: ${formatDateTime(approvedAt)}`
                          : `Gửi lúc: ${formatDateTime(latestRequest.createdAt)}`}
                      </span>
                    </span>
                  )}
                  {company.verificationRequests.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        document
                          .getElementById("verification-history-section")
                          ?.scrollIntoView({ behavior: "smooth", block: "start" })
                      }
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-button border px-3 py-1.5 text-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                        isApproved
                          ? "border-white/20 bg-white/10 text-white hover:bg-white/20"
                          : "border-line-strong bg-surface text-ink hover:bg-subtle",
                      )}
                    >
                      <History className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Xem lịch sử duyệt</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Khung lý do từ chối khi REJECTED */}
            {company.displayVerificationState === "REJECTED" && (
              <Alert
                variant="danger"
                title="Lý do từ chối từ Career Center AGU"
                className="mt-4"
              >
                <p className="text-small font-medium leading-relaxed text-danger-ink">
                  {company.latestRejectionReason ??
                    "Career Center chưa ghi chú chi tiết. Vui lòng kiểm tra lại thông tin pháp nhân và nộp lại hồ sơ."}
                </p>
              </Alert>
            )}

            {/* Thông báo khóa chỉnh sửa khi canEditProfile === false */}
            {!isEditable && (
              <div
                className={cn(
                  "mt-4 flex items-center gap-2.5 rounded-card border px-4 py-2.5 text-small",
                  isApproved
                    ? "border-white/15 bg-white/10 text-white/90"
                    : "border-line bg-surface/85 text-ink-2",
                )}
              >
                <Lock
                  className={cn(
                    "h-4 w-4 shrink-0",
                    isApproved ? "text-sand" : "text-ink-3",
                  )}
                  aria-hidden="true"
                />
                <span>
                  {company.displayVerificationState === "PENDING_REVIEW"
                    ? "Các trường thông tin và chức năng thay đổi logo đang được khóa trong lúc Career Center thẩm định hồ sơ."
                    : company.displayVerificationState === "APPROVED"
                      ? "Hồ sơ pháp nhân đã được xác minh (APPROVED), biểu mẫu tiền thẩm định được khóa để bảo toàn thông tin đã duyệt."
                      : "Tài khoản đang tạm ngưng hoạt động (SUSPENDED), chức năng chỉnh sửa hồ sơ hiện đang bị khóa."}
                </span>
              </div>
            )}
          </section>

          {/* Khối Logo & Form cập nhật hồ sơ doanh nghiệp */}
          <div className="grid grid-cols-1 gap-6 desktop:grid-cols-3">
            {/* Cột Logo doanh nghiệp */}
            <section
              aria-label="Logo doanh nghiệp"
              className="rounded-panel border border-line bg-surface p-5 shadow-sm md:p-6"
            >
              <h2 className="text-h3 font-bold text-ink">Logo doanh nghiệp</h2>
              <p className="mt-1 text-small text-ink-2">
                Hiển thị trên hồ sơ đối tác và các tin tuyển dụng tại Cổng Việc làm
                AGU. Hỗ trợ PNG, JPG, WEBP tối đa 5MB.
              </p>

              <div className="mt-5 flex flex-col items-center gap-4 rounded-card border border-dashed border-line-strong bg-subtle/60 p-6 text-center">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={!isEditable || uploadLogoMutation.isPending}
                  onChange={handleLogoFileChange}
                  className="sr-only"
                />

                <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-card border border-line bg-surface shadow-sm">
                  {company.logoUrl ? (
                    <img
                      src={company.logoUrl}
                      alt={`Logo ${company.name}`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-h2 font-bold text-brand-600">
                      {companyInitial}
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <p className="text-small font-semibold text-ink">
                    {company.logoUrl ? "Logo hiện tại" : "Chưa có logo đại diện"}
                  </p>
                  <p className="text-small text-ink-3">
                    Ảnh tỉ lệ vuông (VD: 512×512px) sẽ hiển thị sắc nét nhất
                  </p>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  isLoading={uploadLogoMutation.isPending}
                  disabled={!isEditable || isAnyMutationPending}
                  onClick={() => logoInputRef.current?.click()}
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {company.logoUrl ? "Thay đổi logo" : "Tải lên logo"}
                  </span>
                </Button>
              </div>
            </section>

            {/* Cột Form thông tin pháp nhân */}
            <section
              aria-label="Thông tin pháp nhân doanh nghiệp"
              className="rounded-panel border border-line bg-surface p-5 shadow-sm md:p-6 desktop:col-span-2"
            >
              <div className="mb-5 flex items-center gap-2 border-b border-line pb-3">
                <Building2 className="h-5 w-5 text-brand-600" aria-hidden="true" />
                <div>
                  <h2 className="text-h3 font-bold text-ink">
                    Thông tin pháp nhân &amp; Liên hệ
                  </h2>
                  <p className="text-small text-ink-2">
                    Các trường có dấu (*) là thông tin bắt buộc để gửi xét duyệt
                  </p>
                </div>
              </div>

              <form
                onSubmit={handleSubmit(handleSaveProfile)}
                noValidate
                className="space-y-4"
              >
                <Input
                  id="company-name"
                  label="Tên pháp nhân doanh nghiệp *"
                  placeholder="VD: Công ty Cổ phần Công nghệ ABC An Giang"
                  disabled={!isEditable || isAnyMutationPending}
                  error={errors.name?.message}
                  {...register("name")}
                />

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <Input
                    id="company-email"
                    type="email"
                    label="Email doanh nghiệp *"
                    placeholder="VD: contact@doanhnghiep.vn"
                    disabled={!isEditable || isAnyMutationPending}
                    error={errors.email?.message}
                    {...register("email")}
                  />

                  <Input
                    id="company-tax-code"
                    className="text-mono font-mono"
                    label="Mã số thuế"
                    placeholder="VD: 1601234567 hoặc 1601234567-001"
                    helperText="Không bắt buộc; nếu nhập gồm 10 hoặc 13 chữ số và duy nhất."
                    disabled={!isEditable || isAnyMutationPending}
                    error={errors.taxCode?.message}
                    {...register("taxCode")}
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <Input
                    id="company-phone"
                    type="tel"
                    label="Số điện thoại tổng đài"
                    placeholder="VD: 02963841123"
                    disabled={!isEditable || isAnyMutationPending}
                    error={errors.phone?.message}
                    {...register("phone")}
                  />

                  <Input
                    id="company-website"
                    type="url"
                    label="Website"
                    placeholder="VD: https://doanhnghiep.vn"
                    disabled={!isEditable || isAnyMutationPending}
                    error={errors.website?.message}
                    {...register("website")}
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <Input
                    id="company-industry"
                    label="Lĩnh vực hoạt động"
                    placeholder="VD: Công nghệ thông tin, Nông nghiệp công nghệ cao..."
                    disabled={!isEditable || isAnyMutationPending}
                    error={errors.industry?.message}
                    {...register("industry")}
                  />

                  <Controller
                    name="companySize"
                    control={control}
                    render={({ field }) => (
                      <CompanySizeField
                        id="company-size"
                        label="Quy mô nhân sự"
                        placeholder="Chọn mức quy mô hoặc tự nhập..."
                        value={field.value ?? ""}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        disabled={!isEditable || isAnyMutationPending}
                        error={errors.companySize?.message}
                      />
                    )}
                  />
                </div>

                <Input
                  id="company-address"
                  label="Địa chỉ trụ sở / Chi nhánh"
                  placeholder="VD: Số 18 Ung Văn Khiêm, P. Đông Xuyên, TP. Long Xuyên, An Giang"
                  disabled={!isEditable || isAnyMutationPending}
                  error={errors.address?.message}
                  {...register("address")}
                />

                <div className="space-y-1">
                  <Textarea
                    id="company-description"
                    label="Giới thiệu doanh nghiệp"
                    placeholder="Mô tả về lĩnh vực, văn hóa làm việc và nhu cầu tuyển dụng sinh viên AGU..."
                    rows={4}
                    disabled={!isEditable || isAnyMutationPending}
                    error={errors.description?.message}
                    {...register("description")}
                  />
                  <div className="flex justify-end text-caption text-ink-3 tabular-nums">
                    {watchedDescription.length}/1000 ký tự
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-4">
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    isLoading={updateMutation.isPending}
                    disabled={!isEditable || !isDirty || isAnyMutationPending}
                  >
                    <Save className="h-4 w-4" aria-hidden="true" />
                    <span>Lưu thay đổi</span>
                  </Button>
                </div>
              </form>
            </section>
          </div>

          {/* Lịch sử các lần gửi yêu cầu xét duyệt */}
          <section
            id="verification-history-section"
            aria-label="Lịch sử xét duyệt doanh nghiệp"
            className="rounded-panel border border-line bg-surface p-5 shadow-sm md:p-6"
          >
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History className="h-5 w-5 text-brand-600" aria-hidden="true" />
                <h2 className="text-h3 font-bold text-ink">
                  Lịch sử gửi yêu cầu xét duyệt
                </h2>
              </div>
              <span className="text-caption font-medium text-ink-3 tabular-nums">
                Tổng số lần gửi: {company.verificationRequests.length}
              </span>
            </div>

            {company.verificationRequests.length === 0 ? (
              <div className="rounded-card border border-line bg-subtle/60 p-6 text-center">
                <FileCheck2
                  className="mx-auto h-8 w-8 text-ink-3"
                  aria-hidden="true"
                />
                <p className="mt-2 text-small font-semibold text-ink">
                  Chưa có yêu cầu xét duyệt nào được gửi
                </p>
                <p className="mt-1 text-small text-ink-2">
                  Hãy kiểm tra kỹ thông tin pháp nhân phía trên và bấm &ldquo;Gửi
                  yêu cầu xét duyệt&rdquo; để Career Center tiếp nhận hồ sơ.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-small">
                  <thead>
                    <tr className="border-b border-line text-caption uppercase text-ink-3">
                      <th className="py-2.5 pr-4 font-semibold">Lần gửi</th>
                      <th className="py-2.5 pr-4 font-semibold">Thời điểm gửi</th>
                      <th className="py-2.5 pr-4 font-semibold">Trạng thái</th>
                      <th className="py-2.5 pr-4 font-semibold">Đơn vị xử lý</th>
                      <th className="py-2.5 pr-4 font-semibold">Thời điểm duyệt</th>
                      <th className="py-2.5 font-semibold">Lý do / Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {company.verificationRequests.map((req, index) => {
                      const attemptNumber =
                        company.verificationRequests.length - index;
                      const meta = REQUEST_STATUS_META[req.status];

                      return (
                        <tr key={req.id} className="align-top">
                          <td className="py-3 pr-4 text-small font-semibold text-ink tabular-nums">
                            #{attemptNumber}
                          </td>
                          <td className="py-3 pr-4 text-small text-ink-2 tabular-nums">
                            {formatDateTime(req.createdAt)}
                          </td>
                          <td className="py-3 pr-4">
                            <Badge
                              variant={meta.variant}
                              icon={
                                <span
                                  className={cn(
                                    "h-1.5 w-1.5 shrink-0 rounded-full",
                                    meta.dotClass,
                                  )}
                                  aria-hidden="true"
                                />
                              }
                            >
                              {meta.label}
                            </Badge>
                          </td>
                          <td className="py-3 pr-4 text-small text-ink-2">
                            {req.reviewedBy ?? "—"}
                          </td>
                          <td className="py-3 pr-4 text-small text-ink-2 tabular-nums">
                            {req.reviewedAt ? formatDateTime(req.reviewedAt) : "—"}
                          </td>
                          <td className="py-3 text-small text-ink">
                            {req.reason ? (
                              <span className="text-danger-ink font-medium">
                                {req.reason}
                              </span>
                            ) : (
                              <span className="text-ink-3">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

        </>
      )}

      {/* Dialog xác nhận gửi / nộp lại hồ sơ xét duyệt */}
      <FormDialog
        open={confirmSubmitOpen}
        title={
          isResubmit
            ? "Xác nhận nộp lại hồ sơ xét duyệt"
            : "Xác nhận gửi yêu cầu xét duyệt"
        }
        description="Hồ sơ sẽ được đưa vào hàng đợi kiểm duyệt của Career Center AGU."
        onClose={() => {
          if (!submitVerificationMutation.isPending) {
            setConfirmSubmitOpen(false);
          }
        }}
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={submitVerificationMutation.isPending}
              onClick={() => setConfirmSubmitOpen(false)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              isLoading={submitVerificationMutation.isPending}
              onClick={handleConfirmSubmitVerification}
            >
              {isResubmit ? "Xác nhận nộp lại" : "Xác nhận gửi duyệt"}
            </Button>
          </div>
        }
      >
        <div className="space-y-3 text-small text-ink-2">
          <p>
            Bạn chuẩn bị gửi hồ sơ của{" "}
            <strong className="text-ink">{company.name}</strong> tới Trung tâm
            Hướng nghiệp &amp; Hỗ trợ Sinh viên AGU để thẩm định pháp nhân.
          </p>
          <Alert variant="info">
            Trong suốt thời gian yêu cầu ở trạng thái{" "}
            <strong>Đang chờ duyệt</strong>, bạn sẽ không thể chỉnh sửa hồ sơ
            hay thay đổi logo cho đến khi Career Center phản hồi kết quả.
          </Alert>
        </div>
      </FormDialog>
    </div>
  );
}

export default function EmployerProfilePage(): ReactElement {
  const { data: company, isPending, isError, error, refetch } = useMyCompany();

  if (isPending) {
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        <div className="h-32 animate-pulse rounded-panel border border-line bg-surface" />
        <div className="h-80 animate-pulse rounded-panel border border-line bg-surface" />
      </div>
    );
  }

  if (isError || !company) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Alert variant="danger" title="Không thể tải hồ sơ doanh nghiệp">
          {extractApiErrorMessage(
            error,
            "Đã xảy ra lỗi khi tải thông tin hồ sơ doanh nghiệp từ máy chủ.",
          )}
        </Alert>
        <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>Thử tải lại</span>
        </Button>
      </div>
    );
  }

  return <EmployerProfileContent company={company} />;
}
