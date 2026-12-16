import { useEffect, useState, type ReactElement } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Eye,
  Lock,
  Mail,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Star,
  UserCheck,
  UserX,
  Users,
  X,
} from "lucide-react";
import { Alert, Badge, Button, FormDialog, Input } from "@/components/ui";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import { cn } from "@/shared/lib/cn";
import { formatDateTime } from "@/shared/lib/formatDate";
import {
  useCompanyContactDetail,
  useCompanyContacts,
  useCreateCompanyContact,
  useDeactivateCompanyContact,
  useSetPrimaryCompanyContact,
  useUpdateCompanyContact,
} from "../hooks/useCompanyContacts";
import {
  companyContactSchema,
  type CompanyContactFormValues,
} from "../schemas/companyContact.schema";
import type { CompanyContact, ContactStatusFilter } from "../contactTypes";

const PAGE_SIZE = 10;

const STATUS_TABS: {
  value: ContactStatusFilter;
  label: string;
  dotClass: string;
  activeClass: string;
  countClass: string;
}[] = [
  {
    value: "ACTIVE",
    label: "Đang hoạt động",
    dotClass: "bg-success-ink",
    activeClass:
      "border-success-border bg-success-bg text-success-ink shadow-sm",
    countClass: "bg-success-ink/15 text-success-ink",
  },
  {
    value: "INACTIVE",
    label: "Ngừng hoạt động",
    dotClass: "bg-danger-ink",
    activeClass: "border-danger-border bg-danger-bg text-danger-ink shadow-sm",
    countClass: "bg-danger-ink/15 text-danger-ink",
  },
  {
    value: "ALL",
    label: "Tất cả",
    dotClass: "bg-brand-500",
    activeClass: "border-brand-600 bg-brand-600 text-white shadow-sm",
    countClass: "bg-white/20 text-white",
  },
];

interface CompanyContactsPanelProps {
  /** false khi doanh nghiệp SUSPENDED: backend chặn mọi thay đổi danh bạ */
  canManage: boolean;
}

type FormState = { mode: "create" } | { mode: "edit"; contact: CompanyContact };

const CONTACT_BADGE_CLASS =
  "gap-1 whitespace-nowrap px-2 py-0.5 text-[10.5px] leading-4 tracking-normal";

function ContactBadges({ contact }: { contact: CompanyContact }): ReactElement {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {contact.isPrimary && (
        <Badge
          variant="warning"
          className={CONTACT_BADGE_CLASS}
          icon={<Star className="h-3 w-3 shrink-0" aria-hidden="true" />}
        >
          Liên hệ chính
        </Badge>
      )}
      {!contact.isActive && (
        <Badge variant="danger" className={CONTACT_BADGE_CLASS}>
          Ngừng hoạt động
        </Badge>
      )}
      {contact.hasAccount && (
        <Badge variant="info" className={CONTACT_BADGE_CLASS}>
          Có tài khoản
        </Badge>
      )}
    </div>
  );
}

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: string | null | undefined;
}): ReactElement {
  return (
    <div className="grid grid-cols-3 gap-3 py-2.5 text-small">
      <dt className="text-ink-3">{label}</dt>
      <dd className="col-span-2 break-words font-medium text-ink">
        {value || "—"}
      </dd>
    </div>
  );
}

export function CompanyContactsPanel({
  canManage,
}: CompanyContactsPanelProps): ReactElement {
  const [status, setStatus] = useState<ContactStatusFilter>("ACTIVE");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [formState, setFormState] = useState<FormState | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [primaryTarget, setPrimaryTarget] = useState<CompanyContact | null>(
    null,
  );
  const [deactivateTarget, setDeactivateTarget] =
    useState<CompanyContact | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);

  // Debounce ô tìm kiếm để tránh gọi API theo từng phím
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const { data, isPending, isError, error, isFetching, refetch } =
    useCompanyContacts({ page, limit: PAGE_SIZE, status, search });

  const detailQuery = useCompanyContactDetail(detailId);
  const createMutation = useCreateCompanyContact();
  const updateMutation = useUpdateCompanyContact();
  const setPrimaryMutation = useSetPrimaryCompanyContact();
  const deactivateMutation = useDeactivateCompanyContact();

  const items = data?.items ?? [];
  const meta = data?.meta;
  const totalPages = meta?.totalPages ?? 1;

  // Nếu trang hiện tại vượt quá tổng số trang (sau khi vô hiệu hóa), lùi về trang cuối
  const overflowPage =
    meta && meta.totalPages > 0 && page > meta.totalPages
      ? meta.totalPages
      : null;
  if (overflowPage !== null) {
    setPage(overflowPage);
  }

  const showSuccess = (message: string): void => {
    setErrorNotice(null);
    setNotice(message);
  };
  const showError = (message: string): void => {
    setNotice(null);
    setErrorNotice(message);
  };

  /* ── Form thêm / sửa ─────────────────────────────────────────────────── */

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<CompanyContactFormValues>({
    resolver: zodResolver(companyContactSchema),
    mode: "onBlur",
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      position: "",
      isPrimary: false,
    },
  });

  const openCreate = (): void => {
    reset({
      fullName: "",
      email: "",
      phone: "",
      position: "",
      isPrimary: false,
    });
    setDialogError(null);
    setFormState({ mode: "create" });
  };

  const openEdit = (contact: CompanyContact): void => {
    reset({
      fullName: contact.fullName,
      email: contact.email,
      phone: contact.phone ?? "",
      position: contact.position ?? "",
      isPrimary: contact.isPrimary,
    });
    setDialogError(null);
    setDetailId(null);
    setFormState({ mode: "edit", contact });
  };

  const closeForm = (): void => {
    if (createMutation.isPending || updateMutation.isPending) return;
    setFormState(null);
  };

  const submitForm = (values: CompanyContactFormValues): void => {
    if (!formState) return;
    const phone = values.phone.replace(/[\s.-]/g, "");
    const common = {
      fullName: values.fullName.trim(),
      email: values.email.trim().toLowerCase(),
      phone: phone ? phone : null,
      position: values.position.trim() ? values.position.trim() : null,
    };

    if (formState.mode === "create") {
      createMutation.mutate(
        { ...common, isPrimary: values.isPrimary },
        {
          onSuccess: (created) => {
            setFormState(null);
            setPage(1);
            showSuccess(
              created.isPrimary
                ? `Đã thêm ${created.fullName} và đặt làm người liên hệ chính.`
                : `Đã thêm người liên hệ ${created.fullName}.`,
            );
          },
          onError: (err) =>
            setDialogError(
              extractApiErrorMessage(err, "Không thể thêm người liên hệ."),
            ),
        },
      );
      return;
    }

    const { contact } = formState;
    updateMutation.mutate(
      {
        contactId: contact.id,
        payload: {
          ...common,
          // Backend chỉ chấp nhận nâng lên Primary, không cho tự hạ quyền
          ...(values.isPrimary && !contact.isPrimary
            ? { isPrimary: true }
            : {}),
        },
      },
      {
        onSuccess: (updated) => {
          setFormState(null);
          showSuccess(`Đã cập nhật người liên hệ ${updated.fullName}.`);
        },
        onError: (err) =>
          setDialogError(
            extractApiErrorMessage(err, "Không thể cập nhật người liên hệ."),
          ),
      },
    );
  };

  /* ── Đặt Primary / Deactivate ────────────────────────────────────────── */

  const confirmSetPrimary = (): void => {
    if (!primaryTarget) return;
    setPrimaryMutation.mutate(primaryTarget.id, {
      onSuccess: (updated) => {
        setPrimaryTarget(null);
        showSuccess(`${updated.fullName} hiện là người liên hệ chính.`);
      },
      onError: (err) => {
        setPrimaryTarget(null);
        showError(
          extractApiErrorMessage(err, "Không thể đặt người liên hệ chính."),
        );
      },
    });
  };

  const confirmDeactivate = (): void => {
    if (!deactivateTarget) return;
    deactivateMutation.mutate(deactivateTarget.id, {
      onSuccess: (updated) => {
        setDeactivateTarget(null);
        setDetailId(null);
        showSuccess(`Đã vô hiệu hóa người liên hệ ${updated.fullName}.`);
      },
      onError: (err) => {
        setDeactivateTarget(null);
        showError(
          extractApiErrorMessage(err, "Không thể vô hiệu hóa người liên hệ."),
        );
      },
    });
  };

  const isFormBusy = createMutation.isPending || updateMutation.isPending;
  const editingContact = formState?.mode === "edit" ? formState.contact : null;
  const hasNoPrimary = data !== undefined && data.primaryContactId === null;

  /** Nút thao tác dùng chung cho bảng và dialog chi tiết */
  const renderActions = (
    contact: CompanyContact,
    opts?: { withView?: boolean },
  ): ReactElement => (
    <div className="flex flex-wrap items-center justify-end gap-1">
      {opts?.withView !== false && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setDetailId(contact.id)}
          aria-label={`Xem chi tiết ${contact.fullName}`}
        >
          <Eye className="h-4 w-4" aria-hidden="true" />
          <span>Xem</span>
        </Button>
      )}
      {contact.isActive && (
        <>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!canManage}
            onClick={() => openEdit(contact)}
            aria-label={`Sửa ${contact.fullName}`}
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
            <span>Sửa</span>
          </Button>
          {!contact.isPrimary && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={!canManage}
              onClick={() => setPrimaryTarget(contact)}
              aria-label={`Đặt ${contact.fullName} làm liên hệ chính`}
            >
              <UserCheck className="h-4 w-4" aria-hidden="true" />
              <span>Đặt chính</span>
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!canManage || contact.isPrimary}
            title={
              contact.isPrimary
                ? "Hãy chuyển vai trò liên hệ chính cho người khác trước khi vô hiệu hóa."
                : undefined
            }
            onClick={() => setDeactivateTarget(contact)}
            aria-label={`Vô hiệu hóa ${contact.fullName}`}
            className="text-danger-ink"
          >
            <UserX className="h-4 w-4" aria-hidden="true" />
            <span>Vô hiệu</span>
          </Button>
        </>
      )}
    </div>
  );

  return (
    <section
      aria-label="Danh bạ người liên hệ doanh nghiệp"
      className="space-y-4"
    >
      <div className="rounded-panel border border-line bg-surface p-5 shadow-sm md:p-6">
        {/* Tiêu đề & thao tác chính */}
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div className="flex items-start gap-2">
            <Users className="mt-0.5 h-5 w-5 text-brand-600" aria-hidden="true" />
            <div>
              <h2 className="text-h3 font-bold text-ink">
                Danh bạ người liên hệ
              </h2>
              <p className="text-small text-ink-2">
                Quản lý các đầu mối tuyển dụng của doanh nghiệp. Liên hệ chính
                là người Career Center ưu tiên liên lạc.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="primary"
            size="md"
            disabled={!canManage}
            onClick={openCreate}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Thêm người liên hệ</span>
          </Button>
        </div>

        {!canManage && (
          <div className="mt-4 flex items-center gap-2.5 rounded-card border border-line bg-subtle px-4 py-3 text-small text-ink-2">
            <Lock className="h-4 w-4 shrink-0 text-ink-3" aria-hidden="true" />
            <span>
              Doanh nghiệp đang tạm ngưng hoạt động (SUSPENDED), không thể thay
              đổi danh bạ người liên hệ.
            </span>
          </div>
        )}

        {notice && (
          <Alert variant="success" title="Thành công" className="mt-4">
            {notice}
          </Alert>
        )}
        {errorNotice && (
          <Alert variant="danger" title="Không thể thực hiện" className="mt-4">
            {errorNotice}
          </Alert>
        )}
        {hasNoPrimary && (
          <Alert
            variant="warning"
            title="Chưa có người liên hệ chính"
            className="mt-4"
          >
            Hãy đặt một người liên hệ đang hoạt động làm liên hệ chính để Career
            Center có đầu mối làm việc.
          </Alert>
        )}

        {/* Bộ lọc */}
        <div className="mt-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div
            role="tablist"
            aria-label="Lọc theo trạng thái"
            className="flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-pill border border-line bg-canvas p-1 no-scrollbar md:w-fit"
          >
            {STATUS_TABS.map((tab) => {
              const isSelected = status === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    setStatus(tab.value);
                    setPage(1);
                  }}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-pill border px-3 py-1.5 text-small font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                    isSelected
                      ? tab.activeClass
                      : "border-transparent text-ink-2 hover:bg-surface/80 hover:text-ink",
                  )}
                >
                  <span
                    className={cn(
                      "h-2 w-2 shrink-0 rounded-full",
                      isSelected && tab.value === "ALL"
                        ? "bg-white"
                        : tab.dotClass,
                    )}
                    aria-hidden="true"
                  />
                  <span>{tab.label}</span>
                  {isSelected && meta && !isPending && (
                    <span
                      className={cn(
                        "rounded-pill px-1.5 py-0.5 text-[11px] leading-none tabular-nums",
                        tab.countClass,
                      )}
                    >
                      {meta.total}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              maxLength={100}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Tìm theo tên, email, SĐT, chức vụ"
              aria-label="Tìm kiếm người liên hệ"
              className="h-10 w-full rounded-button border border-line-strong bg-surface pl-9 pr-8 text-small text-ink placeholder:text-ink-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus [&::-webkit-search-cancel-button]:appearance-none"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput("")}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xs p-1 text-ink-3 transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Danh sách */}
        <div className="mt-4">
          {isPending ? (
            <div className="space-y-2" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-14 animate-pulse rounded-card border border-line bg-subtle"
                />
              ))}
            </div>
          ) : isError ? (
            <div className="space-y-3">
              <Alert variant="danger" title="Không thể tải danh bạ">
                {extractApiErrorMessage(
                  error,
                  "Đã xảy ra lỗi khi tải danh sách người liên hệ.",
                )}
              </Alert>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void refetch()}
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Thử tải lại</span>
              </Button>
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-card border border-line bg-subtle/60 p-8 text-center">
              <Users className="mx-auto h-8 w-8 text-ink-3" aria-hidden="true" />
              <p className="mt-2 text-small font-semibold text-ink">
                {search || status !== "ACTIVE"
                  ? "Không tìm thấy người liên hệ phù hợp"
                  : "Chưa có người liên hệ nào"}
              </p>
              <p className="mt-1 text-small text-ink-2">
                {search || status !== "ACTIVE"
                  ? "Hãy thử đổi từ khóa hoặc bộ lọc trạng thái."
                  : "Thêm người liên hệ đầu tiên để bắt đầu."}
              </p>
            </div>
          ) : (
            <div
              className={cn("transition-opacity", isFetching && "opacity-60")}
            >
              {/* Danh sách dạng Card cho Mobile (< 768px) — không trượt ngang */}
              <div className="space-y-3 md:hidden">
                {items.map((contact) => (
                  <article
                    key={contact.id}
                    className={cn(
                      "rounded-card border p-4 transition-colors",
                      !contact.isActive
                        ? "border-line bg-subtle/60 text-ink-3"
                        : contact.isPrimary
                          ? "border-warning-border/70 bg-warning-bg/20"
                          : "border-line bg-surface",
                    )}
                  >
                    <div className="space-y-1.5">
                      <h3
                        className={cn(
                          "text-body font-bold leading-snug",
                          contact.isActive ? "text-ink" : "text-ink-2",
                        )}
                      >
                        {contact.fullName}
                      </h3>
                      <ContactBadges contact={contact} />
                    </div>

                    <div className="mt-3 space-y-1.5 text-small">
                      <div className="flex items-center gap-2 text-ink-2">
                        <Briefcase
                          className="h-3.5 w-3.5 shrink-0 text-ink-3"
                          aria-hidden="true"
                        />
                        <span className="truncate">
                          {contact.position ?? "Chưa cập nhật chức vụ"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-ink-2">
                        <Mail
                          className="h-3.5 w-3.5 shrink-0 text-brand-500"
                          aria-hidden="true"
                        />
                        <span className="break-all">{contact.email}</span>
                      </div>
                      <div className="flex items-center gap-2 text-ink-2 tabular-nums">
                        <Phone
                          className="h-3.5 w-3.5 shrink-0 text-ink-3"
                          aria-hidden="true"
                        />
                        <span>{contact.phone ?? "Chưa cập nhật SĐT"}</span>
                      </div>
                    </div>

                    <div className="mt-3 border-t border-line/70 pt-2.5">
                      <div className="flex flex-wrap items-center justify-end gap-1">
                        {renderActions(contact)}
                      </div>
                    </div>
                  </article>
                ))}
              </div>

              {/* Bảng đầy đủ cho Tablet & Desktop (>= 768px) */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-small">
                  <thead>
                    <tr className="border-b border-line text-caption uppercase text-ink-3">
                      <th className="py-2.5 pr-4 font-semibold">
                        Người liên hệ
                      </th>
                      <th className="py-2.5 pr-4 font-semibold">Email</th>
                      <th className="py-2.5 pr-4 font-semibold">SĐT</th>
                      <th className="py-2.5 pr-4 font-semibold">Chức vụ</th>
                      <th className="py-2.5 text-right font-semibold">
                        Thao tác
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {items.map((contact) => (
                      <tr
                        key={contact.id}
                        className={cn(
                          "align-top",
                          !contact.isActive && "bg-subtle/50 text-ink-3",
                        )}
                      >
                        <td className="min-w-[180px] py-3 pr-4">
                          <p
                            className={cn(
                              "text-small font-semibold leading-snug",
                              contact.isActive ? "text-ink" : "text-ink-2",
                            )}
                          >
                            {contact.fullName}
                          </p>
                          <div className="mt-1">
                            <ContactBadges contact={contact} />
                          </div>
                        </td>
                        <td className="py-3 pr-4 break-words">
                          {contact.email}
                        </td>
                        <td className="py-3 pr-4 whitespace-nowrap tabular-nums">
                          {contact.phone ?? "—"}
                        </td>
                        <td className="py-3 pr-4">{contact.position ?? "—"}</td>
                        <td className="py-3">{renderActions(contact)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Phân trang */}
        {meta && meta.total > 0 && (
          <div className="mt-4 flex flex-col items-center justify-between gap-3 border-t border-line pt-4 md:flex-row">
            <span className="text-small text-ink-2 tabular-nums">
              Trang {meta.page}/{Math.max(totalPages, 1)} · {meta.total} người
              liên hệ
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1 || isFetching}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>Trước</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= totalPages || isFetching}
                onClick={() => setPage((p) => p + 1)}
              >
                <span>Sau</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Dialog thêm / sửa */}
      <FormDialog
        open={formState !== null}
        title={
          formState?.mode === "edit"
            ? "Cập nhật người liên hệ"
            : "Thêm người liên hệ"
        }
        description="Thông tin này hiển thị cho Career Center khi làm việc với doanh nghiệp."
        onClose={closeForm}
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isFormBusy}
              onClick={closeForm}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              form="company-contact-form"
              variant="primary"
              size="sm"
              isLoading={isFormBusy}
              disabled={isFormBusy || (formState?.mode === "edit" && !isDirty)}
            >
              {formState?.mode === "edit" ? "Lưu thay đổi" : "Thêm liên hệ"}
            </Button>
          </div>
        }
      >
        <form
          id="company-contact-form"
          onSubmit={handleSubmit(submitForm)}
          noValidate
          className="space-y-4"
        >
          {dialogError && (
            <Alert variant="danger" title="Không thể lưu">
              {dialogError}
            </Alert>
          )}
          <Input
            id="contact-full-name"
            label="Họ và tên *"
            placeholder="VD: Nguyễn Thị Minh Thư"
            disabled={isFormBusy}
            error={errors.fullName?.message}
            {...register("fullName")}
          />
          <Input
            id="contact-email"
            type="email"
            label="Email *"
            placeholder="VD: thu.nguyen@congty.vn"
            disabled={isFormBusy}
            error={errors.email?.message}
            {...register("email")}
          />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Input
              id="contact-phone"
              type="tel"
              label="Số điện thoại"
              placeholder="VD: 0912345678"
              disabled={isFormBusy}
              error={errors.phone?.message}
              {...register("phone")}
            />
            <Input
              id="contact-position"
              label="Chức vụ"
              placeholder="VD: Trưởng phòng Nhân sự"
              disabled={isFormBusy}
              error={errors.position?.message}
              {...register("position")}
            />
          </div>
          <label className="flex items-start gap-2.5 text-small text-ink">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 rounded border-line-strong"
              disabled={isFormBusy || Boolean(editingContact?.isPrimary)}
              {...register("isPrimary")}
            />
            <span>
              <span className="font-medium">Đặt làm người liên hệ chính</span>
              <span className="block text-ink-3">
                {editingContact?.isPrimary
                  ? "Người này đang là liên hệ chính. Để thay đổi, hãy đặt người khác làm liên hệ chính."
                  : "Người liên hệ chính hiện tại (nếu có) sẽ được chuyển thành liên hệ thường."}
              </span>
            </span>
          </label>
        </form>
      </FormDialog>

      {/* Dialog chi tiết */}
      <FormDialog
        open={detailId !== null}
        title="Chi tiết người liên hệ"
        onClose={() => setDetailId(null)}
        footer={
          detailQuery.data ? (
            renderActions(detailQuery.data, { withView: false })
          ) : undefined
        }
      >
        {detailQuery.isPending ? (
          <div className="h-40 animate-pulse rounded-card bg-subtle" />
        ) : detailQuery.isError || !detailQuery.data ? (
          <Alert variant="danger" title="Không thể tải chi tiết">
            {extractApiErrorMessage(
              detailQuery.error,
              "Không tìm thấy người liên hệ này.",
            )}
          </Alert>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h4 className="text-body font-bold text-ink">
                {detailQuery.data.fullName}
              </h4>
              <ContactBadges contact={detailQuery.data} />
            </div>
            <dl className="divide-y divide-line">
              <DetailRow label="Email" value={detailQuery.data.email} />
              <DetailRow label="Số điện thoại" value={detailQuery.data.phone} />
              <DetailRow label="Chức vụ" value={detailQuery.data.position} />
              <DetailRow
                label="Trạng thái"
                value={
                  detailQuery.data.isActive
                    ? "Đang hoạt động"
                    : "Ngừng hoạt động"
                }
              />
              <DetailRow
                label="Tài khoản đăng nhập"
                value={detailQuery.data.hasAccount ? "Đã liên kết" : "Chưa có"}
              />
              <DetailRow
                label="Ngày tạo"
                value={formatDateTime(detailQuery.data.createdAt)}
              />
              <DetailRow
                label="Cập nhật cuối"
                value={formatDateTime(detailQuery.data.updatedAt)}
              />
            </dl>
          </div>
        )}
      </FormDialog>

      {/* Xác nhận đặt Primary */}
      <FormDialog
        open={primaryTarget !== null}
        title="Đặt làm người liên hệ chính"
        onClose={() => {
          if (!setPrimaryMutation.isPending) setPrimaryTarget(null);
        }}
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={setPrimaryMutation.isPending}
              onClick={() => setPrimaryTarget(null)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              isLoading={setPrimaryMutation.isPending}
              onClick={confirmSetPrimary}
            >
              Xác nhận
            </Button>
          </div>
        }
      >
        <p className="text-small text-ink-2">
          Đặt <strong className="text-ink">{primaryTarget?.fullName}</strong>{" "}
          làm người liên hệ chính? Người liên hệ chính hiện tại sẽ chuyển thành
          liên hệ thường.
        </p>
      </FormDialog>

      {/* Xác nhận deactivate */}
      <FormDialog
        open={deactivateTarget !== null}
        title="Vô hiệu hóa người liên hệ"
        onClose={() => {
          if (!deactivateMutation.isPending) setDeactivateTarget(null);
        }}
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={deactivateMutation.isPending}
              onClick={() => setDeactivateTarget(null)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              isLoading={deactivateMutation.isPending}
              onClick={confirmDeactivate}
            >
              Vô hiệu hóa
            </Button>
          </div>
        }
      >
        <div className="space-y-3 text-small text-ink-2">
          <p>
            Bạn chuẩn bị vô hiệu hóa{" "}
            <strong className="text-ink">{deactivateTarget?.fullName}</strong>.
          </p>
          <Alert variant="info">
            Đây là vô hiệu hóa mềm: lịch sử được giữ nguyên và tài khoản đăng
            nhập (nếu có) không bị xóa. Bản ghi vẫn xem được ở bộ lọc “Ngừng
            hoạt động”, nhưng không thể sửa hay đặt làm liên hệ chính.
          </Alert>
        </div>
      </FormDialog>
    </section>
  );
}
