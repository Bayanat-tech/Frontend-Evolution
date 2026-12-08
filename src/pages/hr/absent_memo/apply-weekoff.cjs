// Usage: node apply-weekoff.cjs path/to/AddAbsentMemoPage.tsx
const fs = require("fs");

const file = process.argv[2];
if (!file) throw new Error("Pass the path to AddAbsentMemoPage.tsx");

const original = fs.readFileSync(file, "utf8");
if (original.includes("HolidayDateInput")) {
  throw new Error("File already has HolidayDateInput changes. Restore the original first (git checkout).");
}
const eol = original.includes("\r\n") ? "\r\n" : "\n";
let code = original.replace(/\r\n/g, "\n");

// Whitespace-tolerant match; stops without writing if an anchor is missing.
function edit(anchor, build) {
  const pattern = anchor
    .trim()
    .split(/\s+/)
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("\\s+");
  const regex = new RegExp(pattern);
  if (!regex.test(code)) throw new Error("Not found, nothing was changed:\n" + anchor);
  code = code.replace(regex, (match) => build(match));
}

const after = (anchor, extra) => edit(anchor, (m) => m + extra);

after(
  `import { toApiDateInput } from "../../../hooks/apiDate";`,
  `\nimport { HolidayDateInput, useWeekOffLoader } from "./HolidayDateInput";`,
);

after(
  `const grossCache = useRef<Record<string, Promise<number>>>({});`,
  `\n  const { loadOffDays, divCodeRef } = useWeekOffLoader(user?.loginid ?? "", user?.company_code ?? "");`,
);

after(
  `const empId = String(picked.employee_id ?? picked.EMPLOYEE_ID ?? code);`,
  `\n    divCodeRef.current = String(picked.div_code ?? picked.DIV_CODE ?? "") || "%";`,
);

for (const [field, min] of [
  ["absentFromDate", ""],
  ["absentToDate", `\n            min={row.original.absentFromDate}`],
]) {
  edit(
    `<Input
      className="h-7 px-2 text-sm"
      type="date"
      value={row.original.${field}}
      onChange={(e) => recalcLine(row.original, { ${field}: e.target.value })}
    />`,
    () => `<HolidayDateInput
            value={row.original.${field}}${min}
            loadOffDays={loadOffDays}
            onChange={(v) => recalcLine(row.original, { ${field}: v })}
          />`,
  );
}

edit(`[updateRow, removeDetailRow, recalcLine],`, () => `[updateRow, removeDetailRow, recalcLine, loadOffDays],`);

edit(`try { const header = {`, (m) => `try {
      for (const r of detailRows) {
        for (const date of [r.absentFromDate, r.absentToDate]) {
          const offDays = await loadOffDays(Number(date.slice(0, 4)));
          if (offDays.has(date)) {
            toast.warning(\`Line \${r.srNo}: \${date.split("-").reverse().join("/")} is a weekly off\`);
            return;
          }
        }
      }
    } catch {
      toast.error("Unable to check weekly offs");
      return;
    }

    ${m}`);

fs.writeFileSync(file, code.replace(/\n/g, eol));
console.log("Done:", file);