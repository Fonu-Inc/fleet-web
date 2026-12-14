import {
  exactOption,
  filterOptions,
} from "@truckmoov/app-core/address/nigeriaTowns";
import {
  useId,
  useState,
} from "react";
import { Input } from "@/components/shadcn/input";
import { cn } from "@/lib/utils";

/** A searchable town list that also keeps a typed name it doesn't list (landing page: TownCombobox). */
export function TownCombobox({
  value,
  onChange,
  onBlur,
  options,
  placeholder,
  disabled,
  invalid,
  label,
  id,
}: {
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  options: readonly string[];
  placeholder: string;
  disabled?: boolean;
  invalid?: boolean;
  label: string;
  id?: string;
}) {
  const listId = useId();
  const [
    open,
    setOpen,
  ] = useState(false);
  const [
    active,
    setActive,
  ] = useState(0);
  const query = value.trim();
  const matches = filterOptions(
    options,
    query,
  ).slice(
    0,
    50,
  );
  const items = query && !exactOption(
    options,
    query,
  )
    ? [
        ...matches,
        null,
      ]
    : matches;
  const shown = open && !disabled && items.length > 0;

  function pick(item: string | null) {
    onChange(item ?? query);
    setOpen(false);
  }

  return (
    <div className="relative">
      <Input
        id={id}
        role="combobox"
        aria-label={label}
        aria-expanded={shown}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-invalid={invalid || undefined}
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          onChange(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onBlur={() => {
          setOpen(false);
          const listed = exactOption(
            options,
            value,
          );
          if (listed && listed !== value)
            onChange(listed);
          onBlur?.();
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
            setActive(current => (current + (event.key === "ArrowDown" ? 1 : -1) + items.length) % Math.max(
              items.length,
              1,
            ));
          }
          else if (event.key === "Enter" && shown) {
            event.preventDefault();
            pick(items[active] ?? null);
          }
          else if (event.key === "Escape") {
            setOpen(false);
          }
        }}
      />
      {shown && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-50 mt-1 max-h-60 w-full overflow-auto rounded-md border bg-popover py-1 text-sm shadow-md"
        >
          {items.map((item, index) => (
            <li
              key={item ?? "__typed"}
              role="option"
              aria-selected={index === active}
              className={cn(
                "cursor-pointer px-3 py-2 text-popover-foreground",
                index === active && "bg-accent text-accent-foreground",
              )}
              onMouseDown={event => event.preventDefault()}
              onMouseEnter={() => setActive(index)}
              onClick={() => pick(item)}
            >
              {item ?? `Use "${query}"`}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
