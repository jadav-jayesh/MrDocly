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
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)} className="w-auto" aria-label={label}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </Select>
  );
}
