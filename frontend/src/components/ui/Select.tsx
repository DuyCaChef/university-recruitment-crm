import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
} from "react";
import { AlertCircle, Check, ChevronDown } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import {
  FIELD_BASE_CLASS,
  FIELD_BORDER_DEFAULT,
  FIELD_BORDER_ERROR,
  FIELD_CONTAINER_CLASS,
  FIELD_ERROR_MESSAGE_CLASS,
  FIELD_HELPER_TEXT_CLASS,
  FIELD_LABEL_CLASS,
} from "./fieldStyles";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps {
  id?: string;
  label: string;
  value: string;
  options: readonly SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  error?: string;
  helperText?: string;
  containerClassName?: string;
  className?: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
}

/**
 * Select tùy biến tuân thủ DESIGN_SYSTEM.md §6.2 & §3.4 (không dùng <select> gốc trình duyệt).
 */
export function Select({
  id,
  label,
  value,
  options,
  placeholder = "Chọn một mục",
  disabled = false,
  error,
  helperText,
  containerClassName,
  className,
  onChange,
  onBlur,
}: SelectProps): ReactElement {
  const generatedId = useId();
  const triggerId = id || generatedId;
  const labelId = `${triggerId}-label`;
  const listboxId = `${triggerId}-listbox`;
  const errorId = error ? `${triggerId}-error` : undefined;
  const helperId = helperText ? `${triggerId}-helper` : undefined;
  const describedBy =
    [error ? errorId : null, !error && helperText ? helperId : null]
      .filter(Boolean)
      .join(" ") || undefined;

  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const selectedOption = options.find((opt) => opt.value === value);
  const isEmpty = value.trim().length === 0;
  const shouldShowErrorBorder = Boolean(error) && !isEmpty;

  useEffect(() => {
    if (!open) return;

    const handleOutsideMouseDown = (event: MouseEvent): void => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
        setHighlightedIndex(-1);
        onBlur?.();
      }
    };

    document.addEventListener("mousedown", handleOutsideMouseDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideMouseDown);
    };
  }, [open, onBlur]);

  const openDropdown = (): void => {
    if (disabled) return;
    const currentIndex = options.findIndex((opt) => opt.value === value);
    setHighlightedIndex(currentIndex >= 0 ? currentIndex : 0);
    setOpen(true);
  };

  const closeDropdown = (restoreFocus: boolean): void => {
    setOpen(false);
    setHighlightedIndex(-1);
    onBlur?.();
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  };

  const selectByIndex = (index: number): void => {
    const option = options[index];
    if (!option) return;
    onChange(option.value);
    closeDropdown(true);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    if (disabled) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) {
        openDropdown();
        return;
      }
      setHighlightedIndex((prev) =>
        prev < options.length - 1 ? prev + 1 : 0,
      );
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        openDropdown();
        return;
      }
      setHighlightedIndex((prev) =>
        prev > 0 ? prev - 1 : options.length - 1,
      );
      return;
    }

    if (event.key === "Home" && open) {
      event.preventDefault();
      setHighlightedIndex(0);
      return;
    }

    if (event.key === "End" && open) {
      event.preventDefault();
      setHighlightedIndex(options.length - 1);
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      if (open && highlightedIndex >= 0) {
        event.preventDefault();
        selectByIndex(highlightedIndex);
      }
      return;
    }

    if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      closeDropdown(true);
      return;
    }

    if (event.key === "Tab" && open) {
      setOpen(false);
      setHighlightedIndex(-1);
      onBlur?.();
    }
  };

  return (
    <div
      ref={containerRef}
      className={cn(FIELD_CONTAINER_CLASS, containerClassName)}
    >
      <label
        id={labelId}
        htmlFor={triggerId}
        className={FIELD_LABEL_CLASS}
        title={label}
      >
        {label}
      </label>

      <div className="relative">
        <button
          ref={triggerRef}
          id={triggerId}
          type="button"
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-labelledby={labelId}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          disabled={disabled}
          onClick={() => {
            if (open) {
              closeDropdown(false);
            } else {
              openDropdown();
            }
          }}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            if (!open) onBlur?.();
          }}
          className={cn(
            FIELD_BASE_CLASS,
            "flex h-11 items-center justify-between gap-2 text-left",
            open &&
              !shouldShowErrorBorder &&
              "border-brand-600 ring-4 ring-brand-100",
            shouldShowErrorBorder ? FIELD_BORDER_ERROR : FIELD_BORDER_DEFAULT,
            className,
          )}
        >
          <span
            className={cn(
              "truncate",
              !selectedOption || isEmpty ? "text-ink-3" : "text-ink",
            )}
          >
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          <ChevronDown
            className={cn(
              "h-4 w-4 shrink-0 text-ink-3 transition-transform duration-150",
              open && "rotate-180 text-brand-600",
            )}
            aria-hidden="true"
          />
        </button>

        {open && (
          <ul
            id={listboxId}
            role="listbox"
            aria-labelledby={labelId}
            className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 max-h-60 overflow-y-auto rounded-card border border-line bg-surface p-1.5 shadow-lg"
          >
            {options.map((option, index) => {
              const isSelected = option.value === value;
              const isHighlighted = index === highlightedIndex;

              return (
                <li key={option.value || "__empty__"}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    tabIndex={-1}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    onClick={() => selectByIndex(index)}
                    className={cn(
                      "flex min-h-10 w-full items-center justify-between gap-2 rounded-button px-3 py-2 text-left text-small transition-colors",
                      isSelected
                        ? "bg-brand-100 font-semibold text-brand-800"
                        : isHighlighted
                          ? "bg-brand-200 text-brand-800"
                          : "text-ink hover:bg-brand-200 hover:text-brand-800",
                    )}
                  >
                    <span className="truncate">{option.label}</span>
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
