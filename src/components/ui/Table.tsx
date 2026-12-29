import {UiLabel} from "../../localization/UiTranslation";
import * as React from "react";
import { cn } from "../../lib/utils";

const Table = React.forwardRef<HTMLTableElement, React.HTMLAttributes<HTMLTableElement>>(
  ({ className, ...props }, ref) => (
    <table ref={ref} className={cn("w-full caption-bottom border-collapse text-sm", className)} {...props} />
  ),
);
Table.displayName = "Table";

const TableHeader = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ className, ...props }, ref) => <thead ref={ref} className={cn("sticky top-0 z-10 bg-[#eef3fb] text-[#17345f] shadow-sm", className)} {...props} />,
);
TableHeader.displayName = "TableHeader";

const TableBody = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ className, ...props }, ref) => <tbody ref={ref} className={cn("[&_tr:last-child]:border-0", className)} {...props} />,
);
TableBody.displayName = "TableBody";

const TableRow = React.forwardRef<HTMLTableRowElement, React.HTMLAttributes<HTMLTableRowElement>>(
  ({ className, ...props }, ref) => (
    <tr
      ref={ref}
      className={cn("border-b transition-colors hover:bg-accent data-[state=selected]:bg-accent", className)}
      {...props}
    />
  ),
);

TableRow.displayName = "TableRow";

const TableHead = React.forwardRef<HTMLTableCellElement, React.ThHTMLAttributes<HTMLTableCellElement>>(
  ({ className, children, ...props }, ref) => (
    <th
      ref={ref}
      className={cn(
        // Header = LARGE, BOLD, dark so it reads as the column title
        "h-7 border-b border-[#d7e1f1] px-2 text-start align-middle text-[13px] font-bold text-slate-700",
        className
      )}
      {...props}
    >{typeof children === "string" ? <UiLabel value={children}/> : children}</th>
  ),
);
TableHead.displayName = "TableHead";

const TableCell = React.forwardRef<HTMLTableCellElement, React.TdHTMLAttributes<HTMLTableCellElement>>(
  ({ className, ...props }, ref) => (
    <td
      ref={ref}
      className={cn(
        // Data = SMALL, NORMAL, muted so it stays behind the header visually
        "border-b px-2 align-middle overflow-hidden text-[11px] font-normal text-slate-700",
        className
      )}
      // Kept from QA main: keeps raw <Table> usages compact. NOTE: `{...props}`
      // comes after, so any `style` passed in (DataTable does) replaces this
      // whole object — that's the existing QA behaviour, left as-is on purpose.
      style={{ padding: "1px 8px", lineHeight: "1" }}
      {...props}
    />
  ),
);
TableCell.displayName = "TableCell";

export { Table, TableBody, TableCell, TableHead, TableHeader, TableRow };