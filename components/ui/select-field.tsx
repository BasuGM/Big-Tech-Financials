"use client";

import { Select } from "@base-ui/react/select";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "cn";

export type SelectOption<T extends string | number> = {
  value: T;
  label: string;
  disabled?: boolean;
};

export function SelectField<T extends string | number>({
  value,
  onValueChange,
  options,
  className,
  label,
}: {
  value: T;
  onValueChange: (value: T) => void;
  options: SelectOption<T>[];
  className?: string;
  label: string;
}) {
  return (
    <Select.Root
      modal={false}
      value={value}
      items={options}
      onValueChange={(next) => {
        if (next !== null) onValueChange(next);
      }}
    >
      <Select.Trigger
        aria-label={label}
        className={cn(
          "group inline-flex h-11 min-w-36 items-center justify-between gap-3 rounded-[6px] border border-input bg-white px-3 text-left text-sm text-body outline-none transition-colors duration-150 hover:border-[#c5d7f6] data-popup-open:border-primary",
          className,
        )}
      >
        <Select.Value className="min-w-0 flex-1 truncate" />
        <Select.Icon className="shrink-0 text-[#5c616b] transition-transform duration-150 group-data-[popup-open]:rotate-180">
          <ChevronDown className="size-4" />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner className="z-50 outline-none" sideOffset={6} align="start" alignItemWithTrigger={false}>
          <Select.Popup className="max-h-72 w-max min-w-(--anchor-width) origin-(--transform-origin) overflow-y-auto rounded-[8px] border border-line bg-white p-1 shadow-[var(--shadow-pop)] outline-none data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0">
            <Select.List>
              {options.map((option) => (
                <Select.Item
                  key={String(option.value)}
                  value={option.value}
                  disabled={option.disabled}
                  className="flex cursor-default items-center justify-between gap-3 rounded-[4px] px-3 py-2 text-sm text-body outline-none data-disabled:pointer-events-none data-disabled:opacity-40 data-highlighted:bg-surface data-selected:bg-secondary data-selected:text-heading"
                >
                  <Select.ItemText className="truncate">{option.label}</Select.ItemText>
                  <Select.ItemIndicator className="text-primary">
                    <Check className="size-3.5" />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}
