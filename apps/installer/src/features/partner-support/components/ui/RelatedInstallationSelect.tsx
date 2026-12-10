import { useQuery } from "@tanstack/react-query";
import { partnerInstallationsQueryOptions } from "@truckmoov/api/auth/device-partner";
import { debounce } from "@truckmoov/app-core/utils/general-utils";
import {
  useEffect, useMemo, useState,
} from "react";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/shadcn/select";

const NONE = "none";

/** One of the partner's installations, searched on the server by job number, customer or site. */
export function RelatedInstallationSelect({
  value, onChange,
}: {
  value: string | undefined;
  onChange: (id: string | undefined) => void;
}) {
  const [
    input,
    setInput,
  ] = useState("");
  const [
    search,
    setSearch,
  ] = useState("");
  const apply = useMemo(
    () => debounce(
      (v: string) => setSearch(v.trim()),
      400,
    ),
    [],
  );
  useEffect(
    () => () => apply.cancel(),
    [apply],
  );
  const jobs = useQuery(partnerInstallationsQueryOptions({
    search: search || undefined,
    sort: "newest",
    page: 1,
    limit: 20,
  })).data?.items ?? [];
  const [
    picked,
    setPicked,
  ] = useState<{
    id: string; label: string;
  } | null>(null);
  const options = jobs.map(j => ({
    id: j.id,
    label: `${j.jobNumber} · ${j.customer || "Customer not recorded"}`,
  }));
  if (picked && picked.id === value && !options.some(o => o.id === picked.id))
    options.unshift(picked);

  return (
    <div className="space-y-2">
      <Label>Related installation (optional)</Label>
      <Input
        value={input}
        onChange={(e) => {
          setInput(e.target.value);
          apply(e.target.value);
        }}
        placeholder="Search by job number or customer"
      />
      <Select
        value={value ?? NONE}
        onValueChange={(id) => {
          setPicked(options.find(o => o.id === id) ?? null);
          onChange(id === NONE ? undefined : id);
        }}
      >
        <SelectTrigger><SelectValue placeholder="Select a job" /></SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>Not related to a job</SelectItem>
          {options.map(o => (
            <SelectItem
              key={o.id}
              value={o.id}
            >
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
