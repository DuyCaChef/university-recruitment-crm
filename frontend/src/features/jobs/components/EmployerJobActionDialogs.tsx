import type { ReactElement } from "react";
import { AlertTriangle, Archive, Send } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FormDialog } from "@/components/ui/FormDialog";
import {
  formatDateOnlyVi,
  formatJobSalaryRange,
} from "../constants/jobDisplay";
import type { EmployerJobItem } from "../types";

export interface SubmitJobConfirmDialogProps {
  open: boolean;
  job: EmployerJobItem;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

/**
 * Hộp thoại xác nhận Gửi duyệt (DRAFT) hoặc Gửi duyệt lại (REJECTED) tin tuyển dụng.
 */
export function SubmitJobConfirmDialog({
  open,
  job,
  isSubmitting,
  onClose,
  onConfirm,
}: SubmitJobConfirmDialogProps): ReactElement {
  const isResubmit = job.status === "REJECTED";

  return (
    <FormDialog
      open={open}
      title={
        isResubmit
          ? "Gửi duyệt lại tin tuyển dụng?"
          : "Gửi tin tuyển dụng xét duyệt?"
      }
      description={
        isResubmit
          ? "Tin sẽ được chuyển về hàng đợi Chờ duyệt của Career Center AGU để thẩm định lại."
          : "Tin sẽ được chuyển sang trạng thái Chờ duyệt và tạm khóa chỉnh sửa cho đến khi có kết quả."
      }
      onClose={() => {
        if (!isSubmitting) onClose();
      }}
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isSubmitting}
            onClick={onClose}
          >
            Hủy
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            isLoading={isSubmitting}
            disabled={isSubmitting}
            onClick={onConfirm}
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>{isResubmit ? "Xác nhận gửi duyệt lại" : "Xác nhận gửi duyệt"}</span>
          </Button>
        </div>
      }
    >
      <div className="space-y-3.5 text-small text-ink-2">
        <div className="space-y-2 rounded-card border border-line bg-canvas p-4">
          <p className="font-semibold text-ink">{job.title}</p>
          <div className="flex flex-wrap items-center justify-between gap-2 text-caption">
            <span>
              Mức lương:{" "}
              <strong className="font-semibold text-ink">
                {formatJobSalaryRange(job.salaryMin, job.salaryMax)}
              </strong>
            </span>
            <span>
              Hạn nộp:{" "}
              <strong className="font-semibold tabular-nums text-ink">
                {formatDateOnlyVi(job.deadline)}
              </strong>
            </span>
          </div>
        </div>

        {isResubmit && job.rejectionReason && (
          <Alert variant="warning" title="Lưu ý đối chiếu">
            Lý do từ chối trước đó sẽ được giữ tạm để cán bộ Career Center AGU
            đối chiếu các nội dung bạn đã khắc phục.
          </Alert>
        )}

        <p>
          Trong lúc tin đang ở trạng thái{" "}
          <strong className="font-semibold text-ink">Chờ duyệt</strong>, bạn sẽ
          không thể chỉnh sửa nội dung cho đến khi Career Center phê duyệt hoặc
          phản hồi yêu cầu điều chỉnh.
        </p>
      </div>
    </FormDialog>
  );
}

export interface CloseJobConfirmDialogProps {
  open: boolean;
  job: EmployerJobItem;
  isCompanySuspended: boolean;
  isClosing: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

/**
 * Hộp thoại xác nhận đóng tin tuyển dụng thủ công (PUBLISHED -> CLOSED).
 * Lưu ý BR-JOB-15: Không hỗ trợ mở lại tin đã đóng trong P0.
 */
export function CloseJobConfirmDialog({
  open,
  job,
  isCompanySuspended,
  isClosing,
  onClose,
  onConfirm,
}: CloseJobConfirmDialogProps): ReactElement {
  return (
    <FormDialog
      open={open}
      title="Đóng tin tuyển dụng này?"
      description="Thao tác này không thể hoàn tác trong phiên bản hiện tại."
      onClose={() => {
        if (!isClosing) onClose();
      }}
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isClosing}
            onClick={onClose}
          >
            Giữ tin đang mở
          </Button>
          <Button
            type="button"
            variant="danger"
            size="sm"
            isLoading={isClosing}
            disabled={isClosing}
            onClick={onConfirm}
          >
            <Archive className="h-4 w-4" aria-hidden="true" />
            <span>Xác nhận đóng tin</span>
          </Button>
        </div>
      }
    >
      <div className="space-y-3.5 text-small text-ink-2">
        <div className="rounded-card border border-line bg-canvas p-4">
          <p className="font-semibold text-ink">{job.title}</p>
          <p className="mt-1 text-caption text-ink-3">
            Hạn nộp hiện tại: {formatDateOnlyVi(job.deadline)}
          </p>
        </div>

        <Alert variant="warning" title="Tin đã đóng không thể mở lại">
          <div className="flex items-start gap-2">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>
              Sau khi xác nhận, tin tuyển dụng sẽ chuyển sang trạng thái{" "}
              <strong>Đã đóng</strong>, ngừng hiển thị công khai và ngừng nhận
              hồ sơ ứng tuyển mới từ sinh viên AGU. Hệ thống không hỗ trợ mở lại
              tin đã đóng.
            </span>
          </div>
        </Alert>

        {isCompanySuspended && (
          <p className="text-caption text-ink-2">
            Dù tài khoản doanh nghiệp đang tạm ngưng, bạn vẫn được phép chủ động
            đóng các tin tuyển dụng đang ở trạng thái Đang tuyển để dừng tiếp
            nhận hồ sơ.
          </p>
        )}
      </div>
    </FormDialog>
  );
}
