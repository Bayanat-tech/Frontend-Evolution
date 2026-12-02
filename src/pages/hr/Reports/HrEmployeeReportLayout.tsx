import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import {
  NewReportPage,
  type ReportFieldConfig,
  type ReportOption,
} from "../../../components/new_report_format";
import type { LookupRow } from "../../../api/lookups";

type LookupLoader = (query?: string) => Promise<LookupRow[]>;

function rowValue(row: LookupRow, keys: string[]): string {
  for (const key of keys) {
    const value = row[key] ?? row[key.toUpperCase()] ?? row[key.toLowerCase()];
    if (value != null && String(value).trim()) return String(value).trim();
  }
  return "";
}

export function useHrReportLookupOptions(
  loadOptions: LookupLoader,
  valueKeys: string[],
  labelKeys: string[],
  setError: Dispatch<SetStateAction<string>>,
) {
  const [rows, setRows] = useState<LookupRow[]>([]);
  const [options, setOptions] = useState<ReportOption[]>([
    { value: "All", label: "All" },
  ]);
  const [loading, setLoading] = useState(false);
  const valueKeyList = valueKeys.join("\u0000");
  const labelKeyList = labelKeys.join("\u0000");

  useEffect(() => {
    let cancelled = false;
    const optionValueKeys = valueKeyList.split("\u0000");
    const optionLabelKeys = labelKeyList.split("\u0000");
    setLoading(true);
    loadOptions()
      .then((result) => {
        if (cancelled) return;
        const validRows = result.filter((row) => rowValue(row, optionValueKeys));
        setRows(validRows);
        setOptions([
          { value: "All", label: "All" },
          ...validRows.map((row) => {
            const value = rowValue(row, optionValueKeys);
            const label =
              optionLabelKeys
                .map((key) => rowValue(row, [key]))
                .filter(Boolean)
                .join(" - ") || value;
            return { value, label };
          }),
        ]);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setError(
            error instanceof Error ? error.message : "Unable to load report filters",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [labelKeyList, loadOptions, setError, valueKeyList]);

  return { rows, options, loading };
}

export function findHrReportLookupRow(
  rows: LookupRow[],
  value: string,
  valueKeys: string[],
): LookupRow | null {
  if (!value || value === "All") return null;
  return rows.find((row) => rowValue(row, valueKeys) === value) ?? null;
}

type Props = {
  title: string;
  fields: ReportFieldConfig[];
  values: Record<string, any>;
  onChange: (key: string, value: any) => void;
  onClearAll: () => void;
  onGenerate: () => void;
  loading: boolean;
  optionsLoading?: boolean;
  error: string | null;
  onClearError: () => void;
};

export function HrEmployeeReportLayout({
  title,
  fields,
  values,
  onChange,
  onClearAll,
  onGenerate,
  loading,
  optionsLoading,
  error,
  onClearError,
}: Props) {
  return (
    <NewReportPage
      title={title}
      fields={fields}
      values={values}
      onChange={onChange}
      onClearAll={onClearAll}
      onGenerate={onGenerate}
      loading={loading}
      optionsLoading={optionsLoading}
      error={error}
      onClearError={onClearError}
      fieldsPerRow={4}
    />
  );
}
