import { useState, type FormEvent, type ReactElement } from "react";
import { Check, Info } from "lucide-react";
import { Alert, Button, FormDialog, Textarea } from "@/components/ui";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import { cn } from "@/shared/lib/cn";
import { useUpdateCompanyRelationship } from "../hooks/useCrmCompanies";
import {
  RELATIONSHIP_FILTER_OPTIONS,
  RELATIONSHIP_STATUS_META_MAP,
  type CompanyRelationshipStatus,
  type UpdateCompanyRelationshipResponse,
} from "../types";
import { RelationshipStatusIcon } from "./CrmStatusIndicators";

const MAX_REASON_LENGTH = 500;

export interface UpdateRelationshipModalProps {
  open: boolean;
  companyId: string;
  companyName: string;
  currentStatus: CompanyRelationshipStatus;
  initialStatus?: CompanyRelationshipStatus;
  availableStatuses?: CompanyRelationshipStatus[];
  onClose: () => void;
  onUpdated: (result: UpdateCompanyRelationshipResponse) => void;
}

/**
 * FormDialog cập nhật trạng thái quan hệ đối tác CRM
 * gọi PATCH /career-center/companies/:id/relationship.
 */
export function UpdateRelationshipModal({
  open,
  companyId,
  companyName,
  currentStatus,
  initialStatus,
  availableStatuses,
  onClose,
  onUpdated,
}: UpdateRelationshipModalProps): ReactElement | null {
  const [selectedStatus, setSelectedStatus] =
    useState<CompanyRelationshipStatus>(initialStatus ?? currentStatus);
  const [reason, setReason] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mutation = useUpdateCompanyRelationship(companyId);

  const options = availableStatuses?.length
    ? RELATIONSHIP_FILTER_OPTIONS.filter((opt) =>
        availableStatuses.includes(opt.value),
      )
    : RELATIONSHIP_FILTER_OPTIONS;

  const isUnchanged = selectedStatus === currentStatus;
  const trimmedReason = reason.trim();
  const isReasonTooLong = trimmedReason.length > MAX_REASON_LENGTH;

  const handleClose = (): void => {
    if (mutation.isPending) return;
    onClose();
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (isUnchanged || isReasonTooLong || mutation.isPending) return;

    setErrorMsg(null);
    mutation.mutate(
      {
        relationshipStatus: selectedStatus,
        ...(trimmedReason ? { reason: trimmedReason } : {}),
      },
      {
        onSuccess: (result) => {
          onUpdated(result);
        },
        onError: (err) => {
          setErrorMsg(
            extractApiErrorMessage(
              err,
              "Không thể cập nhật trạng thái quan hệ hợp tác.",
            ),
          );
        },
      },
    );
  };

  return (
    <FormDialog
      open={open}
      size="lg"
      title="Cập nhật quan hệ hợp tác CRM"
      description={`Điều chỉnh phân loại quan hệ đối tác cho ${companyName}.`}
      onClose={handleClose}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-caption text-ink-3">
            {isUnchanged
              ? "Chọn trạng thái mới khác trạng thái hiện tại để lưu."
              : `Sẽ chuyển: ${RELATIONSHIP_STATUS_META_MAP[currentStatus].label} → ${RELATIONSHIP_STATUS_META_MAP[selectedStatus].label}`}
          </p>
          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={mutation.isPending}
              onClick={handleClose}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              form="crm-update-relationship-form"
              variant="primary"
              size="sm"
              isLoading={mutation.isPending}
              disabled={isUnchanged || isReasonTooLong || mutation.isPending}
            >
              Lưu phân loại
            </Button>
          </div>
        </div>
      }
    >
      <form
        id="crm-update-relationship-form"
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4"
      >
        {errorMsg && (
          <Alert variant="danger" title="Cập nhật thất bại">
            {errorMsg}
          </Alert>
        )}

        <fieldset className="space-y-2">
          <legend className="text-small font-semibold text-ink">
            Chọn trạng thái quan hệ mới *
          </legend>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {options.map((opt) => {
              const isSelected = selectedStatus === opt.value;
              const isCurrent = currentStatus === opt.value;

              return (
                <label
                  key={opt.value}
                  className={cn(
                    "relative flex cursor-pointer items-start gap-3 rounded-card border p-3 transition-all focus-within:ring-2 focus-within:ring-focus",
                    isSelected
                      ? "border-brand-600 bg-brand-50/80 ring-1 ring-brand-600/30"
                      : "border-line bg-surface hover:border-brand-400 hover:bg-brand-50/35",
                  )}
                >
                  <input
                    type="radio"
                    name="relationshipStatus"
                    value={opt.value}
                    checked={isSelected}
                    disabled={mutation.isPending}
                    onChange={() => setSelectedStatus(opt.value)}
                    className="sr-only"
                  />
                  <span
                    className={cn(
                      "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-button border",
                      isSelected
                        ? "border-brand-500 bg-brand-600 text-white"
                        : "border-line bg-canvas text-ink-2",
                    )}
                    aria-hidden="true"
                  >
                    <RelationshipStatusIcon
                      status={opt.value}
                      className="h-4 w-4 shrink-0"
                    />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-small font-bold text-ink">
                        {opt.label}
                      </span>
                      {isCurrent ? (
                        <span className="rounded-pill border border-line bg-canvas px-2 py-0.5 text-[10px] font-semibold uppercase text-ink-3">
                          Hiện tại
                        </span>
                      ) : isSelected ? (
                        <Check
                          className="h-4 w-4 shrink-0 text-brand-600"
                          aria-hidden="true"
                        />
                      ) : null}
                    </span>
                    <span className="mt-0.5 block text-caption leading-snug text-ink-2">
                      {opt.description}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="space-y-1">
          <Textarea
            id="crm-relationship-reason"
            label="Lý do / Ghi chú điều chỉnh (không bắt buộc)"
            placeholder="VD: Doanh nghiệp đã ký kết MOU tiếp nhận sinh viên thực tập học kỳ II năm học 2026..."
            rows={3}
            maxLength={MAX_REASON_LENGTH}
            disabled={mutation.isPending}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            error={
              isReasonTooLong
                ? `Lý do cập nhật không được vượt quá ${MAX_REASON_LENGTH} ký tự.`
                : undefined
            }
          />
          <div className="flex items-center justify-between text-caption text-ink-3">
            <span>Ghi chú sẽ được lưu vào nhật ký kiểm toán hệ thống.</span>
            <span className="tabular-nums">
              {reason.length}/{MAX_REASON_LENGTH}
            </span>
          </div>
        </div>

        <div className="flex items-start gap-2 rounded-card border border-line bg-subtle/70 p-3 text-caption text-ink-2">
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-brand-600"
            aria-hidden="true"
          />
          <span>
            Thao tác này chỉ thay đổi <strong>trạng thái quan hệ CRM</strong> và
            không làm thay đổi trạng thái thẩm định pháp nhân của doanh nghiệp.
          </span>
        </div>
      </form>
    </FormDialog>
  );
}
