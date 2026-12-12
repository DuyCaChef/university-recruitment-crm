import { type ReactElement } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, XCircle } from "lucide-react";
import { Alert, Button, FormDialog, Textarea } from "@/components/ui";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import {
  rejectCompanySchema,
  type RejectCompanyFormValues,
} from "../schemas/companyProfile.schema";

export interface ApproveCompanyDialogProps {
  target: { companyId: string; companyName: string } | null;
  isPending: boolean;
  error: unknown;
  onClose: () => void;
  onConfirm: () => void;
}

export function ApproveCompanyDialog({
  target,
  isPending,
  error,
  onClose,
  onConfirm,
}: ApproveCompanyDialogProps): ReactElement {
  return (
    <FormDialog
      open={Boolean(target)}
      title="Phê duyệt hồ sơ doanh nghiệp"
      description="Xác nhận doanh nghiệp đủ điều kiện tham gia tuyển dụng sinh viên AGU."
      onClose={() => {
        if (!isPending) onClose();
      }}
      footer={
        <div className="flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={onClose}
          >
            Hủy
          </Button>
          <Button
            type="button"
            variant="success"
            size="sm"
            isLoading={isPending}
            onClick={onConfirm}
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Xác nhận phê duyệt</span>
          </Button>
        </div>
      }
    >
      <div className="space-y-3 text-small text-ink-2">
        {error ? (
          <Alert variant="danger" title="Phê duyệt thất bại">
            {extractApiErrorMessage(
              error,
              "Không thể phê duyệt doanh nghiệp. Vui lòng thử lại.",
            )}
          </Alert>
        ) : null}

        <p>
          Bạn có chắc chắn muốn phê duyệt doanh nghiệp{" "}
          <strong className="text-ink">{target?.companyName}</strong> sang trạng
          thái <strong className="text-success-ink">APPROVED</strong>?
        </p>

        <Alert variant="info">
          Sau khi phê duyệt, doanh nghiệp sẽ được mở khóa quyền tạo, gửi duyệt
          tin tuyển dụng và điều phối ứng viên.
        </Alert>
      </div>
    </FormDialog>
  );
}

export interface RejectCompanyDialogProps {
  target: { companyId: string; companyName: string } | null;
  isPending: boolean;
  error: unknown;
  onClose: () => void;
  onSubmitReason: (reason: string) => void;
}

function RejectCompanyFormBody({
  companyName,
  isPending,
  error,
  onClose,
  onSubmitReason,
}: {
  companyName: string;
  isPending: boolean;
  error: unknown;
  onClose: () => void;
  onSubmitReason: (reason: string) => void;
}): ReactElement {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<RejectCompanyFormValues>({
    resolver: zodResolver(rejectCompanySchema),
    mode: "onBlur",
    defaultValues: {
      rejectionReason: "",
    },
  });

  const reasonVal = useWatch({ control, name: "rejectionReason" }) ?? "";

  const handleFormSubmit = (values: RejectCompanyFormValues): void => {
    onSubmitReason(values.rejectionReason.trim());
  };

  return (
    <form
      id="reject-company-form"
      onSubmit={handleSubmit(handleFormSubmit)}
      noValidate
      className="space-y-4"
    >
      {error ? (
        <Alert variant="danger" title="Từ chối hồ sơ thất bại">
          {extractApiErrorMessage(
            error,
            "Không thể từ chối hồ sơ doanh nghiệp. Vui lòng thử lại.",
          )}
        </Alert>
      ) : null}

      <p className="text-small text-ink-2">
        Vui lòng nhập lý do từ chối cụ thể cho{" "}
        <strong className="text-ink">{companyName}</strong>. Doanh nghiệp sẽ
        nhận được lý do này để chỉnh sửa và nộp lại hồ sơ.
      </p>

      <div className="space-y-1">
        <Textarea
          id="company-rejection-reason"
          label="Lý do từ chối *"
          placeholder="VD: Mã số thuế chưa trùng khớp với Cổng thông tin đăng ký doanh nghiệp quốc gia hoặc email doanh nghiệp chưa rõ ràng..."
          rows={4}
          disabled={isPending}
          error={errors.rejectionReason?.message}
          {...register("rejectionReason")}
        />
        <div className="flex justify-end text-caption text-ink-3 tabular-nums">
          {reasonVal.length}/2000 ký tự
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-line pt-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isPending}
          onClick={onClose}
        >
          Hủy
        </Button>
        <Button
          type="submit"
          variant="danger"
          size="sm"
          isLoading={isPending}
        >
          <XCircle className="h-4 w-4" aria-hidden="true" />
          <span>Xác nhận từ chối</span>
        </Button>
      </div>
    </form>
  );
}

export function RejectCompanyDialog({
  target,
  isPending,
  error,
  onClose,
  onSubmitReason,
}: RejectCompanyDialogProps): ReactElement {
  return (
    <FormDialog
      open={Boolean(target)}
      title="Từ chối hồ sơ doanh nghiệp"
      description="Bắt buộc nhập lý do từ chối để doanh nghiệp biết cần bổ sung gì."
      onClose={() => {
        if (!isPending) onClose();
      }}
    >
      {target && (
        <RejectCompanyFormBody
          key={target.companyId}
          companyName={target.companyName}
          isPending={isPending}
          error={error}
          onClose={onClose}
          onSubmitReason={onSubmitReason}
        />
      )}
    </FormDialog>
  );
}
