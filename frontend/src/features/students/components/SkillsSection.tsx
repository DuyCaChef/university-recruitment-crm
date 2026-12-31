import { useState, type ReactElement } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { isAxiosError } from "axios";
import { Pencil, Plus, RefreshCw, Save, Trash2, Wrench } from "lucide-react";
import {
  Alert,
  Button,
  Input,
  Select,
  type SelectOption,
} from "@/components/ui";
import { FormDialog } from "@/components/ui/FormDialog";
import { cn } from "@/shared/lib/cn";
import { extractApiErrorMessage } from "@/shared/lib/apiError";
import { PROFICIENCY_OPTIONS } from "../constants/projectDomains";
import {
  skillFormSchema,
  type SkillFormValues,
} from "../schemas/studentProfile.schema";
import type { ConfirmDeleteTarget, SkillPayload, StudentSkill } from "../types";

export interface SkillsSectionProps {
  skills: StudentSkill[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  defaultSkillPlaceholder: string;
  isSuspended: boolean;
  isSaving: boolean;
  onSaveSkill: (
    params: { id?: string; payload: SkillPayload },
    callbacks: {
      onSuccess: () => void;
      onError: (err: unknown) => void;
    },
  ) => void;
  onRequestDelete: (target: ConfirmDeleteTarget) => void;
  onNotice: (message: string) => void;
  onError: (message: string) => void;
}

const PROFICIENCY_SELECT_OPTIONS: readonly SelectOption[] = [
  { value: "", label: "Không chỉ định" },
  ...PROFICIENCY_OPTIONS.map((level) => ({ value: level, label: level })),
];

function getSkillToneClasses(proficiency: string | null): {
  chip: string;
  level: string;
} {
  if (proficiency === "Chuyên sâu" || proficiency === "Thành thạo") {
    return {
      chip: "border-brand-200 bg-brand-50",
      level: "text-brand-text font-medium",
    };
  }
  if (proficiency === "Khá") {
    return {
      chip: "border-info-border/60 bg-mist-100/70",
      level: "text-mist-ink font-medium",
    };
  }
  return {
    chip: "border-line bg-canvas",
    level: "text-ink-2",
  };
}

export function SkillsSection({
  skills,
  isLoading,
  isError,
  onRetry,
  defaultSkillPlaceholder,
  isSuspended,
  isSaving,
  onSaveSkill,
  onRequestDelete,
  onNotice,
  onError,
}: SkillsSectionProps): ReactElement {
  const [modalState, setModalState] = useState<{
    open: boolean;
    editing: StudentSkill | null;
  }>({ open: false, editing: null });

  const skillForm = useForm<SkillFormValues>({
    resolver: zodResolver(skillFormSchema),
    mode: "onBlur",
    defaultValues: { skillName: "", proficiency: "" },
  });

  const openCreateModal = (): void => {
    skillForm.reset({ skillName: "", proficiency: "" });
    setModalState({ open: true, editing: null });
  };

  const openEditModal = (skill: StudentSkill): void => {
    skillForm.reset({
      skillName: skill.skillName,
      proficiency: skill.proficiency ?? "",
    });
    setModalState({ open: true, editing: skill });
  };

  const handleSubmit = (values: SkillFormValues): void => {
    if (isSuspended) return;
    const editingId = modalState.editing?.id;
    onSaveSkill(
      {
        id: editingId,
        payload: {
          skillName: values.skillName.trim(),
          proficiency: values.proficiency.trim() || null,
        },
      },
      {
        onSuccess: () => {
          setModalState({ open: false, editing: null });
          skillForm.reset();
          onNotice(
            editingId
              ? "Đã cập nhật kỹ năng."
              : "Đã thêm kỹ năng chuyên môn mới.",
          );
        },
        onError: (err) => {
          if (isAxiosError(err) && err.response?.status === 409) {
            skillForm.setError("skillName", {
              type: "server",
              message: "Kỹ năng này đã tồn tại trong hồ sơ của bạn.",
            });
            return;
          }
          onError(
            extractApiErrorMessage(err, "Không thể lưu thông tin kỹ năng."),
          );
        },
      },
    );
  };

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-h3 text-ink">Kỹ năng chuyên môn</h2>
          <p className="mt-1 text-small text-ink-2">
            Các kỹ năng chuyên môn, công cụ làm việc hoặc kỹ năng mềm của bạn.
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={openCreateModal}
          disabled={isSuspended}
        >
          <Plus className="h-4 w-4" />
          Thêm kỹ năng
        </Button>
      </div>

      {isLoading ? (
        <div
          role="status"
          aria-busy="true"
          aria-label="Đang tải danh sách kỹ năng"
          className="flex animate-pulse flex-wrap gap-2.5"
        >
          <div className="h-10 w-36 rounded-pill bg-subtle" />
          <div className="h-10 w-44 rounded-pill bg-subtle" />
          <div className="h-10 w-32 rounded-pill bg-subtle" />
          <div className="h-10 w-40 rounded-pill bg-subtle" />
        </div>
      ) : isError ? (
        <Alert variant="danger" title="Không thể tải danh sách kỹ năng">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <span>
              Đã có lỗi xảy ra khi tải kỹ năng chuyên môn. Vui lòng thử lại.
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
      ) : skills.length === 0 ? (
        <div className="rounded-card border border-dashed border-line-strong px-4 py-8 text-center">
          <Wrench className="mx-auto h-8 w-8 text-ink-3" aria-hidden="true" />
          <p className="mt-3 text-small font-semibold text-ink">
            Chưa có kỹ năng chuyên môn nào
          </p>
          <p className="mt-1 text-small text-ink-2">
            Thêm kỹ năng chuyên môn hoặc công cụ làm việc để Nhà tuyển dụng dễ
            tìm thấy hồ sơ của bạn.
          </p>
          {!isSuspended && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="mt-4"
              onClick={openCreateModal}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Thêm kỹ năng đầu tiên
            </Button>
          )}
        </div>
      ) : (
        <ul className="flex flex-wrap gap-2.5" aria-label="Danh sách kỹ năng">
          {skills.map((skill) => {
            const tone = getSkillToneClasses(skill.proficiency);
            return (
              <li
                key={skill.id}
                className={cn(
                  "inline-flex max-w-full items-center gap-1.5 rounded-pill border py-1 pl-3.5 pr-1.5 transition-colors",
                  tone.chip,
                )}
              >
                <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-0.5 py-1">
                  <span className="truncate text-small font-semibold text-ink">
                    {skill.skillName}
                  </span>
                  {skill.proficiency && (
                    <span className={cn("text-caption", tone.level)}>
                      · {skill.proficiency}
                    </span>
                  )}
                </div>
                <div className="flex shrink-0 items-center">
                  <button
                    type="button"
                    disabled={isSuspended}
                    aria-label={`Sửa kỹ năng ${skill.skillName}`}
                    onClick={() => openEditModal(skill)}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-pill text-ink-3 transition-colors hover:bg-surface hover:text-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:pointer-events-none disabled:opacity-40 desktop:h-7 desktop:w-7"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={isSuspended}
                    aria-label={`Xóa kỹ năng ${skill.skillName}`}
                    onClick={() =>
                      onRequestDelete({
                        type: "skill",
                        id: skill.id,
                        label: skill.skillName,
                      })
                    }
                    className="inline-flex h-11 w-11 items-center justify-center rounded-pill text-ink-3 transition-colors hover:bg-danger-bg hover:text-danger-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:pointer-events-none disabled:opacity-40 desktop:h-7 desktop:w-7"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Modal Thêm / Sửa Kỹ năng */}
      <FormDialog
        open={modalState.open}
        title={
          modalState.editing ? "Cập nhật kỹ năng" : "Thêm kỹ năng chuyên môn"
        }
        description="Mỗi kỹ năng chỉ xuất hiện một lần trong hồ sơ của bạn."
        onClose={() => setModalState({ open: false, editing: null })}
        footer={
          <div className="flex items-center justify-between gap-3">
            <span className="text-caption text-ink-3">* Trường bắt buộc</span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSaving}
                onClick={() => setModalState({ open: false, editing: null })}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                form="skill-modal-form"
                size="sm"
                isLoading={isSaving}
                disabled={isSuspended || isSaving}
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>
                  {modalState.editing ? "Cập nhật" : "Thêm kỹ năng"}
                </span>
              </Button>
            </div>
          </div>
        }
      >
        <form
          id="skill-modal-form"
          className="space-y-4"
          noValidate
          onSubmit={skillForm.handleSubmit(handleSubmit)}
        >
          <Input
            id="skill-name"
            label="Tên kỹ năng *"
            placeholder={defaultSkillPlaceholder}
            maxLength={100}
            disabled={isSuspended || isSaving}
            error={skillForm.formState.errors.skillName?.message}
            {...skillForm.register("skillName")}
          />

          <Controller
            name="proficiency"
            control={skillForm.control}
            render={({ field, fieldState }) => (
              <Select
                id="skill-proficiency"
                label="Mức độ thành thạo"
                value={field.value}
                options={PROFICIENCY_SELECT_OPTIONS}
                disabled={isSuspended || isSaving}
                error={fieldState.error?.message}
                onChange={field.onChange}
                onBlur={field.onBlur}
              />
            )}
          />
        </form>
      </FormDialog>
    </>
  );
}
