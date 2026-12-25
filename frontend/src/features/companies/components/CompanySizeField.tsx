import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
} from "react";
import { AlertCircle, Check, ChevronDown, Users, X } from "lucide-react";
import {
  FIELD_BASE_CLASS,
  FIELD_BORDER_DEFAULT,
  FIELD_BORDER_ERROR,
  FIELD_CONTAINER_CLASS,
  FIELD_ERROR_MESSAGE_CLASS,
  FIELD_HELPER_TEXT_CLASS,
  FIELD_LABEL_CLASS,
} from "@/components/ui";
import { cn } from "@/shared/lib/cn";
import { COMPANY_SIZE_OPTIONS } from "../schemas/companyProfile.schema";

export interface CompanySizeFieldProps {
  id?: string;
  label?: string;
  value: string;
  onChange: (nextValue: string) => void;
  onBlur?: () => void;
  disabled?: boolean;
  error?: string;
  helperText?: string;
  placeholder?: string;
}

export function CompanySizeField({
  id,
  label = "Quy mô nhân sự",
  value,
  onChange,
  onBlur,
  disabled = false,
  error,
  helperText,
  placeholder = "Chọn mức quy mô hoặc tự nhập...",
}: CompanySizeFieldProps): ReactElement {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const listboxId = `${inputId}-listbox`;
  const errorId = error ? `${inputId}-error` : undefined;
  const helperId = helperText ? `${inputId}-helper` : undefined;
  const describedBy =
    [error ? errorId : null, !error && helperText ? helperId : null]
      .filter(Boolean)
      .join(" ") || undefined;

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);

  const openMenu = !disabled && isOpen;
  const trimmedValue = value.trim();
  const isPresetMatch = COMPANY_SIZE_OPTIONS.some(
    (opt) => opt.toLowerCase() === trimmedValue.toLowerCase(),
  );
  const shouldShowErrorBorder = Boolean(error) && trimmedValue.length > 0;

  useEffect(() => {
    if (!openMenu) return;

    const handlePointerDownOutside = (event: MouseEvent): void => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        setHighlightedIndex(-1);
        onBlur?.();
      }
    };

    document.addEventListener("mousedown", handlePointerDownOutside);
    return () => {
      document.removeEventListener("mousedown", handlePointerDownOutside);
    };
  }, [openMenu, onBlur]);

  const handleSelectOption = (option: string): void => {
    onChange(option);
    setIsOpen(false);
    setHighlightedIndex(-1);
    onBlur?.();
  };

  const handleClear = (): void => {
    onChange("");
    setHighlightedIndex(0);
    setIsOpen(true);
    inputRef.current?.focus();
  };

  const handleToggleMenu = (): void => {
    if (disabled) return;
    if (openMenu) {
      setIsOpen(false);
      setHighlightedIndex(-1);
    } else {
      const currentIdx = COMPANY_SIZE_OPTIONS.findIndex(
        (opt) => opt.toLowerCase() === trimmedValue.toLowerCase(),
      );
      setHighlightedIndex(currentIdx >= 0 ? currentIdx : 0);
      setIsOpen(true);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (disabled) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!openMenu) {
        const currentIdx = COMPANY_SIZE_OPTIONS.findIndex(
          (opt) => opt.toLowerCase() === trimmedValue.toLowerCase(),
        );
        setHighlightedIndex(currentIdx >= 0 ? currentIdx : 0);
        setIsOpen(true);
        return;
      }
      setHighlightedIndex((prev) =>
        prev < COMPANY_SIZE_OPTIONS.length - 1 ? prev + 1 : 0,
      );
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!openMenu) {
        setHighlightedIndex(COMPANY_SIZE_OPTIONS.length - 1);
        setIsOpen(true);
        return;
      }
      setHighlightedIndex((prev) =>
        prev > 0 ? prev - 1 : COMPANY_SIZE_OPTIONS.length - 1,
      );
      return;
    }

    if (event.key === "Enter" && openMenu) {
      event.preventDefault();
      if (
        highlightedIndex >= 0 &&
        highlightedIndex < COMPANY_SIZE_OPTIONS.length
      ) {
        handleSelectOption(COMPANY_SIZE_OPTIONS[highlightedIndex]);
      } else {
        setIsOpen(false);
      }
      return;
    }

    if (event.key === "Escape" && openMenu) {
      event.preventDefault();
      event.stopPropagation();
      setIsOpen(false);
      setHighlightedIndex(-1);
      return;
    }

    if (event.key === "Tab") {
      setIsOpen(false);
      setHighlightedIndex(-1);
    }
  };

  return (
    <div ref={containerRef} className={FIELD_CONTAINER_CLASS}>
      <label htmlFor={inputId} className={FIELD_LABEL_CLASS} title={label}>
        {label}
      </label>

      <div className="relative">
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          role="combobox"
          aria-expanded={openMenu}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          autoComplete="off"
          maxLength={50}
          disabled={disabled}
          placeholder={placeholder}
          value={value}
          onFocus={() => {
            if (!disabled) {
              const currentIdx = COMPANY_SIZE_OPTIONS.findIndex(
                (opt) => opt.toLowerCase() === trimmedValue.toLowerCase(),
              );
              setHighlightedIndex(currentIdx);
              setIsOpen(true);
            }
          }}
          onChange={(e) => {
            onChange(e.target.value);
            if (!openMenu) setIsOpen(true);
            setHighlightedIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          className={cn(
            FIELD_BASE_CLASS,
            "h-11",
            !disabled && value.length > 0 ? "pr-[4.5rem]" : "pr-11",
            openMenu && !shouldShowErrorBorder && "border-brand-600 ring-4 ring-brand-100",
            shouldShowErrorBorder ? FIELD_BORDER_ERROR : FIELD_BORDER_DEFAULT,
          )}
        />

        {/* Cụm nút xóa nhanh & đóng/mở danh sách gợi ý */}
        <div className="absolute inset-y-0 right-1.5 flex items-center gap-0.5">
          {!disabled && value.length > 0 && (
            <button
              type="button"
              tabIndex={-1}
              onClick={handleClear}
              aria-label="Xóa quy mô nhân sự"
              title="Xóa để chọn hoặc nhập lại"
              className="flex h-7 w-7 items-center justify-center rounded-button text-ink-3 transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            tabIndex={-1}
            disabled={disabled}
            onClick={handleToggleMenu}
            aria-label={
              openMenu
                ? "Đóng danh sách quy mô nhân sự"
                : "Mở danh sách quy mô nhân sự"
            }
            className="flex h-8 w-8 items-center justify-center rounded-button text-ink-2 transition-colors hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ChevronDown
              className={cn(
                "h-4 w-4 transition-transform duration-150",
                openMenu && "rotate-180 text-brand-600",
              )}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Menu chọn nhanh quy mô chuẩn */}
        {openMenu && (
          <div
            id={listboxId}
            role="listbox"
            aria-label="Danh sách mức quy mô nhân sự gợi ý"
            className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 overflow-hidden rounded-card border border-line bg-surface p-1.5 shadow-lg"
          >
            <div className="px-2.5 py-1.5 text-caption font-semibold uppercase tracking-wide text-ink-3">
              Chọn mức quy mô chuẩn
            </div>

            <ul className="space-y-0.5">
              {COMPANY_SIZE_OPTIONS.map((option, index) => {
                const isSelected =
                  option.toLowerCase() === trimmedValue.toLowerCase();
                const isHighlighted = index === highlightedIndex;

                return (
                  <li key={option}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setHighlightedIndex(index)}
                      onClick={() => handleSelectOption(option)}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-button px-2.5 py-2 text-left text-small transition-colors",
                        isSelected
                          ? "bg-brand-100 font-semibold text-brand-800"
                          : isHighlighted
                            ? "bg-brand-200 text-brand-800"
                            : "text-ink hover:bg-brand-200 hover:text-brand-800",
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <Users
                          className={cn(
                            "h-4 w-4 shrink-0",
                            isSelected ? "text-brand-600" : "text-ink-3",
                          )}
                          aria-hidden="true"
                        />
                        <span>{option}</span>
                      </span>

                      {isSelected && (
                        <Check
                          className="h-4 w-4 shrink-0 text-brand-600"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>

            {trimmedValue.length > 0 && !isPresetMatch && (
              <div className="mt-1 border-t border-line pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onChange(trimmedValue);
                    setIsOpen(false);
                    setHighlightedIndex(-1);
                    onBlur?.();
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-button bg-subtle/70 px-2.5 py-2 text-left text-small text-ink transition-colors hover:bg-brand-200 hover:text-brand-800"
                >
                  <span className="truncate">
                    Dùng quy mô tùy chỉnh:{" "}
                    <strong className="font-semibold">
                      &ldquo;{trimmedValue}&rdquo;
                    </strong>
                  </span>
                  <Check
                    className="h-4 w-4 shrink-0 text-brand-600"
                    aria-hidden="true"
                  />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {error && (
        <p id={errorId} role="alert" className={FIELD_ERROR_MESSAGE_CLASS}>
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          <span>{error}</span>
        </p>
      )}

      {!error && helperText && (
        <p id={helperId} className={FIELD_HELPER_TEXT_CLASS}>
          {helperText}
        </p>
      )}
    </div>
  );
}
