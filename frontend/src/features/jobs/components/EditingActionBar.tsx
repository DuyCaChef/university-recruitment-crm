import type { ReactElement } from "react";
import { Circle, Save } from "lucide-react";
import { Button } from "@/components/ui/Button";

export interface EditingActionBarProps {
  dirtyCount: number;
  isSaving: boolean;
  isDisabled?: boolean;
  saveLabel: string;
  onCancel: () => void;
  onSave: () => void;
}

export function EditingActionBar({
  dirtyCount,
  isSaving,
  isDisabled = false,
  saveLabel,
  onCancel,
  onSave,
}: EditingActionBarProps): ReactElement {
  const hasChanges = dirtyCount > 0;

  return (
    <div className="flex flex-wrap items-center justify-end gap-2.5">
      <p
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-2 text-caption font-semibold text-ink-2"
      >
        <Circle
          className={`h-3 w-3 shrink-0 ${
            hasChanges ? "fill-warning-ink text-warning-ink" : "text-ink-3"
          }`}
          aria-hidden="true"
        />
        {hasChanges
          ? `${dirtyCount} thay đổi chưa lưu`
          : "Chưa có thay đổi"}
      </p>

      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="md"
          disabled={isSaving}
          onClick={onCancel}
        >
          Hủy
        </Button>
        <Button
          type="button"
          variant="primary"
          size="md"
          disabled={!hasChanges || isDisabled || isSaving}
          isLoading={isSaving}
          onClick={onSave}
        >
          <Save className="h-4 w-4" aria-hidden="true" />
          <span>{saveLabel}</span>
        </Button>
      </div>
    </div>
  );
}
