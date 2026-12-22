export function Suggestions({
  id, values,
}: {
  id: string; values: string[];
}) {
  return (
    <datalist id={id}>
      {values.map(v => (
        <option
          key={v}
          value={v}
        />
      ))}
    </datalist>
  );
}
