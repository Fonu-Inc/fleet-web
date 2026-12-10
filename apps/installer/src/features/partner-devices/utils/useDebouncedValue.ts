import {
  useEffect, useState,
} from "react";

export function useDebouncedValue<T>(value: T, ms = 400) {
  const [
    debounced,
    setDebounced,
  ] = useState(value);
  useEffect(
    () => {
      const t = setTimeout(
        setDebounced,
        ms,
        value,
      );
      return () => clearTimeout(t);
    },
    [
      value,
      ms,
    ],
  );
  return debounced;
}
