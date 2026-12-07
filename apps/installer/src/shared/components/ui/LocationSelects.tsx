import {
  CITIES_BY_STATE, NIGERIAN_STATES,
} from "@truckmoov/api/auth";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";

/** The design app's State picker. */
export function StateSelect({
  value, onChange, className, id,
}: {
  value: string;
  onChange: (state: string) => void;
  className?: string;
  id?: string;
}) {
  return (
    <Select
      value={(NIGERIAN_STATES as readonly string[]).includes(value) ? value : ""}
      onValueChange={onChange}
    >
      <SelectTrigger
        id={id}
        aria-label="State"
        className={className}
      >
        <SelectValue placeholder="Select state" />
      </SelectTrigger>
      <SelectContent>
        {NIGERIAN_STATES.map(state => (
          <SelectItem
            key={state}
            value={state}
          >
            {state}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * The design app's City picker, disabled until a state is chosen. ponytail: lists the state's
 * LGAs from `CITIES_BY_STATE` (the design app uses its own city list).
 */
export function CitySelect({
  state, value, onChange, className, id,
}: {
  state: string;
  value: string;
  onChange: (city: string) => void;
  className?: string;
  id?: string;
}) {
  const cities: string[] = (CITIES_BY_STATE as Record<string, string[]>)[state] ?? [];
  return (
    <Select
      value={cities.includes(value) ? value : ""}
      onValueChange={onChange}
      disabled={!state}
    >
      <SelectTrigger
        id={id}
        aria-label="City"
        className={className}
      >
        <SelectValue placeholder={state ? "Select city" : "Select state first"} />
      </SelectTrigger>
      <SelectContent>
        {cities.map(city => (
          <SelectItem
            key={city}
            value={city}
          >
            {city}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
