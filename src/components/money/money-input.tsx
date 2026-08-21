"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Currency-prefixed amount field. Deals purely in major units (e.g. "500"
 * for NPR 500) — every finance form schema (src/lib/validations/finance.ts)
 * converts to minor units at the boundary, so this component never touches
 * minor-unit math itself (money spec §41).
 */
export function MoneyInput({
  id,
  label,
  value,
  onChange,
  currency = "NPR",
  required,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  currency?: string;
  required?: boolean;
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">{currency}</span>
        <Input
          id={id}
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          required={required}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="pl-12"
        />
      </div>
    </div>
  );
}
