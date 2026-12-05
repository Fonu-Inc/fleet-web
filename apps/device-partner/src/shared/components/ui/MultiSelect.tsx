import {
  Check, ChevronsUpDown,
} from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { Checkbox } from "@/components/shadcn/checkbox";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/shadcn/popover";
import { cn } from "@/lib/utils";
import { ToneBadge } from "@/shared/components/ui/ToneBadge";

/** The design app's multi-select: a button showing up to three picks, with a checkbox list. */
export function MultiSelect({
  options, value, onChange, placeholder = "Select options", className, disabled = false,
}: {
  options: string[];
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}) {
  const toggle = (option: string) => onChange(value.includes(option) ? value.filter(v => v !== option) : [
    ...value,
    option,
  ]);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          className={cn(
            "w-full justify-between rounded-xl font-normal",
            className,
          )}
        >
          <span className="flex flex-wrap items-center gap-1 overflow-hidden text-left">
            {value.length === 0
              ? <span className="text-muted-foreground">{placeholder}</span>
              : value.slice(
                  0,
                  3,
                ).map(v => (
                  <ToneBadge
                    key={v}
                    tone={false}
                    variant="secondary"
                    className="rounded-full"
                  >
                    {v}
                  </ToneBadge>
                ))}
            {value.length > 3 && (
              <ToneBadge
                tone={false}
                variant="secondary"
                className="rounded-full"
              >
                +
                {value.length - 3}
              </ToneBadge>
            )}
          </span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[--radix-popover-trigger-width] p-2"
        align="start"
      >
        <div className="max-h-64 space-y-1 overflow-y-auto">
          {options.map(option => (
            <button
              key={option}
              type="button"
              onClick={() => toggle(option)}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-muted"
            >
              <Checkbox
                checked={value.includes(option)}
                className="pointer-events-none"
              />
              <span className="flex-1">{option}</span>
              {value.includes(option) && <Check className="h-4 w-4 text-primary" />}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
