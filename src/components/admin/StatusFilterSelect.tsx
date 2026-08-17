"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Select } from "@/components/ui/Field";

export function StatusFilterSelect({
  paramName,
  defaultValue,
  options,
  label,
}: {
  paramName: string;
  defaultValue: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  label: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const value = searchParams.get(paramName) ?? defaultValue;

  const onChange = (next: string) => {
    const params = new URLSearchParams(searchParams);
    params.set(paramName, next);
    // A filter change is a new result set, so page 4 of the OLD one addresses
    // nothing. Without this, filtering from page 4 lands on page 4 of the
    // filtered results — usually empty, which reads as "it only filtered the
    // page I was on" rather than "I'm past the end".
    params.delete("page");
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)} className="w-full sm:w-auto" aria-label={label}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </Select>
  );
}
