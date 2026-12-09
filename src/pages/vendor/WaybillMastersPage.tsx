import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { ArrowLeft, Download, Edit2, Plus, RefreshCw, Save, Trash2, UploadCloud, X } from "lucide-react";
import * as XLSX from "xlsx";
import {
  deleteWaybillMaster,
  getWaybillMaster,
  importWaybillMaster,
  saveWaybillMaster,
  type WaybillMasterKind,
  type WaybillMasterRow,
} from "../../api/vendor";
import { AutoDismissAlert } from "../../components/ui/AutoDismissAlert";
import { Button } from "../../components/ui/Button";
import { Card, CardContent } from "../../components/ui/Card";
import { Dialog } from "../../components/ui/Dialog";
import { WmsDataTable } from "../../components/ui/WmsDataTable";
import { Input } from "../../components/ui/Input";
import type { Notice } from "./vendorTypes";

type MasterField = { key: string; label: string; numeric?: boolean; lookup?: "city" | "well_id"; example: string };

const definitions: Record<WaybillMasterKind, { title: string; fields: MasterField[] }> = {
  rates: {
    title: "Revenue Table (Lookup)",
    fields: [
      { key: "city", label: "City", example: "NIMR" },
      { key: "base_kms", label: "Base Kms", numeric: true, example: "100" },
      { key: "standard_revenue", label: "Standard Revenue", numeric: true, example: "250" },
      { key: "non_standard_revenue", label: "Non-Standard Revenue", numeric: true, example: "350" },
      { key: "standard_kms_charge", label: "Standard charge per Km", numeric: true, example: "1.5" },
      { key: "non_standard_kms_charge", label: "Non-Standard charge per Km", numeric: true, example: "2.0" },
    ],
  },
  wells: {
    title: "Well IDs (Destination Lookup)",
    fields: [
      { key: "well_id", label: "Well ID / Destination Name", example: "34368-ALBURJ" },
      { key: "city", label: "City", lookup: "city", example: "NIMR" },
      { key: "actual_kms", label: "Actual Kms", numeric: true, example: "155" },
    ],
  },
  distances: {
    title: "Non-Standard Kms Table (Data and Lookup)",
    fields: [
      { key: "well_id_1", label: "Well ID 1", lookup: "well_id", example: "34368-ALBURJ" },
      { key: "well_id_2", label: "Well ID 2", lookup: "well_id", example: "OMO04-PDO NIMR WAREHOUSE" },
      { key: "distance", label: "Distance (Kms)", numeric: true, example: "45" },
    ],
  },
};

function normHeader(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function downloadTemplate(kind: WaybillMasterKind) {
  const def = definitions[kind];
  const headers = def.fields.map((f) => f.label);
  const sample = def.fields.map((f) => (f.numeric ? Number(f.example) : f.example));
  const sheet = XLSX.utils.aoa_to_sheet([headers, sample]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, def.title.slice(0, 31));
  XLSX.writeFile(workbook, `waybill-${kind}-template.xlsx`);
}

function mapImportedSheet(kind: WaybillMasterKind, rawRows: Record<string, unknown>[]): Record<string, string>[] {
  const def = definitions[kind];
  const aliases = def.fields.map((field) => ({
    key: field.key,
    tokens: [normHeader(field.key), normHeader(field.label)],
  }));

  return rawRows
    .map((raw) => {
      const normalizedEntries = Object.entries(raw).map(([k, v]) => [normHeader(k), String(v ?? "").trim()] as const);
      const mapped: Record<string, string> = {};
      for (const { key, tokens } of aliases) {
        const hit = normalizedEntries.find(([col]) => tokens.includes(col) || tokens.some((t) => col.includes(t)));
        mapped[key] = hit ? hit[1] : "";
      }
      return mapped;
    })
    .filter((row) => Object.values(row).some((v) => v !== ""));
}

function MasterEditor({ kind }: { kind: WaybillMasterKind }) {
  const definition = definitions[kind];
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<WaybillMasterRow[]>([]);
  const [lookups, setLookups] = useState<WaybillMasterRow[]>([]);
  const [form, setForm] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<number>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [importRows, setImportRows] = useState<Record<string, string>[] | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WaybillMasterRow | null>(null);
  const [query, setQuery] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [addingCity, setAddingCity] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const fetchData = () => Promise.all([
    getWaybillMaster(kind),
    kind === "rates" ? Promise.resolve([]) : getWaybillMaster(kind === "wells" ? "rates" : "wells"),
  ]);

  const refresh = async () => {
    setLoading(true);
    try {
      const [data, options] = await fetchData();
      setRows(data); setLookups(options); setLoaded(true);
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to load masters." });
    } finally { setLoading(false); }
  };

  useEffect(() => {
    let active = true;
    fetchData().then(([data, options]) => {
      if (active) { setRows(data); setLookups(options); setLoaded(true); }
    }).catch((error: unknown) => {
      if (active) setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to load masters." });
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [kind]);

  const reset = () => { setForm({}); setEditingId(undefined); setAddingCity(false); };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      await saveWaybillMaster(kind, form, editingId);
      reset();
      setFormOpen(false);
      setNotice({ type: "success", message: "Master entry saved." });
      try {
        const [data, options] = await fetchData();
        setRows(data); setLookups(options);
      } catch {
        setNotice({ type: "error", message: "Entry saved, but the list could not refresh. Reopen this master screen to reload it." });
      }
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to save master entry." });
    } finally { setSaving(false); }
  };

  const handleExcelUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setNotice(null);
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const firstSheet = workbook.SheetNames[0];
      if (!firstSheet) throw new Error("The selected Excel file has no sheets.");
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[firstSheet], { defval: "" });
      const mapped = mapImportedSheet(kind, rawRows);
      if (mapped.length === 0) throw new Error("No matching rows were found. Download the Excel template and check the column headers.");
      setImportRows(mapped);
      setNotice({ type: "success", message: `Loaded ${mapped.length} row(s) from ${file.name}. Review or edit below, then click Confirm & Save All.` });
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to read Excel file." });
    }
  };

  const confirmImport = async () => {
    if (!importRows?.length || saving) return;
    setSaving(true);
    setNotice(null);
    try {
      const res = await importWaybillMaster(kind, importRows);
      setImportRows(null);
      setNotice({ type: "success", message: res.message || `${importRows.length} record(s) imported.` });
      await refresh();
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to import master records." });
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || saving) return;
    setSaving(true); setNotice(null);
    try {
      await deleteWaybillMaster(kind, deleteTarget.id);
      setRows((current) => current.filter((row) => row.id !== deleteTarget.id));
      setDeleteTarget(null);
      setNotice({ type: "success", message: "Master entry deleted." });
      try {
        const [data, options] = await fetchData();
        setRows(data); setLookups(options);
      } catch {
        setNotice({ type: "error", message: "Entry deleted, but the list could not refresh. Use Refresh to reload it." });
      }
    } catch (error) {
      setNotice({ type: "error", message: error instanceof Error ? error.message : "Unable to delete master entry." });
    } finally { setSaving(false); }
  };

  if (importRows) {
    return (
      <div className="grid gap-4">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="h-1 w-full bg-[#00378C]" />
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <Button type="button" variant="outline" size="icon" disabled={saving} aria-label="Back to list" title="Back to list" onClick={() => setImportRows(null)}>
                <ArrowLeft size={15} />
              </Button>
              <div>
                <h1 className="m-0 text-lg font-semibold tracking-tight text-foreground">Import {definition.title} ({importRows.length} row(s))</h1>
                <p className="m-0 text-xs text-muted-foreground">Review or edit any cell below, then click Confirm &amp; Save All to save via stored procedure.</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" disabled={saving} onClick={() => setImportRows((prev) => [...(prev || []), Object.fromEntries(definition.fields.map((f) => [f.key, ""]))])}>
                <Plus size={15} /> Add Row
              </Button>
              <Button type="button" variant="outline" disabled={saving} onClick={() => setImportRows(null)}>
                <X size={15} /> Cancel
              </Button>
              <Button type="button" disabled={saving || importRows.length === 0} onClick={() => void confirmImport()}>
                <Save size={15} /> {saving ? "Saving..." : `Confirm & Save All (${importRows.length})`}
              </Button>
            </div>
          </div>
        </div>
        <AutoDismissAlert notice={notice} onClose={() => setNotice(null)} />
        <Card>
          <CardContent className="overflow-x-auto pt-4">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b bg-muted/40 text-left">
                  <th className="p-2 text-xs font-semibold text-muted-foreground">#</th>
                  {definition.fields.map((field) => (
                    <th key={field.key} className="p-2 text-xs font-semibold text-muted-foreground">{field.label} *</th>
                  ))}
                  <th className="p-2 text-center text-xs font-semibold text-muted-foreground">Remove</th>
                </tr>
              </thead>
              <tbody>
                {importRows.map((row, rowIndex) => (
                  <tr key={rowIndex} className="border-b last:border-b-0">
                    <td className="p-2 text-xs text-muted-foreground">{rowIndex + 1}</td>
                    {definition.fields.map((field) => (
                      <td key={field.key} className="p-1.5">
                        <Input
                          value={row[field.key] ?? ""}
                          disabled={saving}
                          type={field.numeric ? "number" : "text"}
                          min={field.numeric ? 0 : undefined}
                          step={field.numeric ? "0.001" : undefined}
                          onChange={(event) => {
                            const val = event.target.value;
                            setImportRows((prev) => (prev || []).map((item, idx) => (idx === rowIndex ? { ...item, [field.key]: val } : item)));
                          }}
                        />
                      </td>
                    ))}
                    <td className="p-1.5 text-center">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={saving}
                        aria-label="Remove row"
                        onClick={() => setImportRows((prev) => (prev || []).filter((_, idx) => idx !== rowIndex))}
                      >
                        <Trash2 size={14} />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (formOpen) {
    return (
      <div className="grid gap-4">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="h-1 w-full bg-[#00378C]" />
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <Button type="button" variant="outline" size="icon" disabled={saving} aria-label="Back to list" title="Back to list" onClick={() => setFormOpen(false)}>
                <ArrowLeft size={15} />
              </Button>
              <div>
                <h1 className="m-0 text-lg font-semibold tracking-tight text-foreground">{editingId ? "Edit" : "Add"} {definition.title}</h1>
                <p className="m-0 text-xs text-muted-foreground">Enter master details below and save.</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" onClick={() => setFormOpen(false)} disabled={saving}><X size={15} /> Cancel</Button>
              <Button type="submit" form="waybill-master-form" disabled={saving || loading || (kind === "distances" && lookups.length === 0)}><Save size={15} /> {saving ? "Saving..." : "Save"}</Button>
            </div>
          </div>
        </div>
        <AutoDismissAlert notice={notice} onClose={() => setNotice(null)} />
        <Card>
          <CardContent className="pt-5">
            <form id="waybill-master-form" onSubmit={(event) => void submit(event)} className="grid gap-4">
              <div className="grid gap-3 md:grid-cols-2">
                {definition.fields.map((field) => (
                  <label key={field.key} className="grid gap-1 text-sm">
                    <span className="font-medium text-muted-foreground">{field.label} *</span>
                    {field.lookup === "city" && (addingCity || lookups.length === 0) ? (
                      <div className="flex gap-2">
                        <Input
                          value={form[field.key] ?? ""}
                          required
                          disabled={saving || loading}
                          placeholder="Enter new city name"
                          maxLength={200}
                          onChange={(event) => setForm((current) => ({ ...current, [field.key]: event.target.value }))}
                        />
                        {lookups.length > 0 && (
                          <Button type="button" variant="outline" disabled={saving || loading} onClick={() => { setAddingCity(false); setForm((current) => ({ ...current, [field.key]: "" })); }}>
                            Select
                          </Button>
                        )}
                      </div>
                    ) : field.lookup ? (
                      <select
                        className="h-9 rounded-md border bg-background px-3 text-sm"
                        value={form[field.key] || ""}
                        required
                        disabled={saving || loading}
                        onChange={(event) => {
                          const next = event.target.value;
                          if (field.lookup === "city" && next === "__NEW__") {
                            setAddingCity(true);
                            setForm((current) => ({ ...current, [field.key]: "" }));
                            return;
                          }
                          setForm((current) => ({ ...current, [field.key]: next }));
                        }}
                      >
                        <option value="">Select {field.lookup === "city" ? "city" : "well"}</option>
                        {lookups.map((row) => (
                          <option key={row.id} value={String(row[field.lookup!])}>{String(row[field.lookup!])}</option>
                        ))}
                        {field.lookup === "city" && <option value="__NEW__">+ Add new city...</option>}
                      </select>
                    ) : (
                      <Input
                        value={form[field.key] ?? ""}
                        required
                        disabled={saving || loading}
                        type={field.numeric ? "number" : "text"}
                        min={field.numeric ? 0 : undefined}
                        max={field.numeric ? "99999999999.999" : undefined}
                        step={field.numeric ? "0.001" : undefined}
                        maxLength={field.numeric ? undefined : 200}
                        onChange={(event) => setForm((current) => ({ ...current, [field.key]: event.target.value }))}
                      />
                    )}
                  </label>
                ))}
              </div>
              {kind === "wells" && (
                <p className="m-0 text-xs text-muted-foreground">
                  Use the destination name shown on the waybill as the Well ID. New cities are automatically added to the Revenue Table lookup (set their rates there). Diversion Kms = Actual Kms − city Base Kms − 15.
                </p>
              )}
              {kind === "distances" && !loading && lookups.length === 0 && (
                <p className="m-0 text-sm text-amber-700">Create well destinations first.</p>
              )}
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <AutoDismissAlert notice={notice} onClose={() => setNotice(null)} />
      <input ref={fileInputRef} hidden type="file" accept=".xlsx,.xls,.csv" onChange={(event) => void handleExcelUpload(event)} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="m-0 text-2xl font-semibold tracking-tight text-foreground">{definition.title}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="icon" title="Refresh" aria-label="Refresh" disabled={loading || saving} onClick={() => void refresh()}>
            <RefreshCw size={15} />
          </Button>
          <Button variant="outline" disabled={loading || saving} onClick={() => downloadTemplate(kind)}>
            <Download size={15} /> Excel Template
          </Button>
          <Button variant="outline" disabled={loading || saving} onClick={() => fileInputRef.current?.click()}>
            <UploadCloud size={15} /> Import Excel
          </Button>
          <Button title={`Add ${definition.title}`} disabled={loading || saving || !loaded} onClick={() => { reset(); setNotice(null); setFormOpen(true); }}>
            <Plus size={15} /> Add
          </Button>
        </div>
      </div>
      <WmsDataTable<WaybillMasterRow, unknown>
        columns={[
          ...definition.fields.map((field) => ({ accessorKey: field.key, header: field.label, size: 180 })),
          ...(kind === "wells" ? [{ accessorKey: "base_kms", header: "Base Kms" }, { accessorKey: "diversion_kms", header: "Diversion Kms" }] : []),
          {
            id: "actions",
            header: "Actions",
            size: 90,
            cell: ({ row }) => (
              <div className="flex items-center justify-center gap-1">
                <Button
                  size="icon"
                  variant="ghost"
                  title={`Edit ${definition.title}`}
                  aria-label={`Edit ${definition.title}`}
                  disabled={saving || loading}
                  onClick={() => {
                    setEditingId(row.original.id);
                    setAddingCity(false);
                    setForm(Object.fromEntries(definition.fields.map((field) => [field.key, String(row.original[field.key] ?? "")])));
                    setNotice(null); setFormOpen(true);
                  }}
                >
                  <Edit2 size={14} />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  title={`Delete ${definition.title}`}
                  aria-label={`Delete ${definition.title}`}
                  disabled={saving || loading}
                  onClick={() => { setNotice(null); setDeleteTarget(row.original); }}
                >
                  <Trash2 size={14} />
                </Button>
              </div>
            ),
          },
        ]}
        data={rows}
        loading={loading}
        height={620}
        minWidth={Math.max(900, definition.fields.length * 180 + 90)}
        density="grid"
        title={`${rows.length} Records`}
        subtitle={`${definition.title} List`}
        searchValue={query}
        onSearchChange={setQuery}
        searchPlaceholder={`Search ${definition.title.toLowerCase()}...`}
        getRowId={(row) => String(row.id)}
        enablePagination
        pageSize={100}
        emptyText="No master entries yet"
        enableExport
        exportFilename={`waybill-${kind}.csv`}
      />
      <Dialog
        open={Boolean(deleteTarget)}
        title={`Delete ${definition.title}`}
        description={deleteTarget ? `Delete ${definition.fields.filter((field) => !field.numeric).map((field) => deleteTarget[field.key]).join(" / ")}?` : undefined}
        compact
        tone="danger"
        onClose={() => { if (!saving) setDeleteTarget(null); }}
        footer={
          <>
            <Button variant="outline" disabled={saving} onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="destructive" disabled={saving} onClick={() => void confirmDelete()}>{saving ? "Deleting..." : "Delete"}</Button>
          </>
        }
      >
        <p className="m-0 text-sm text-muted-foreground">This action cannot be undone. Entries referenced by another master cannot be deleted.</p>
      </Dialog>
    </div>
  );
}

export function WaybillMastersPage({ kind }: { kind: WaybillMasterKind }) {
  return (
    <section className="grid gap-4">
      <MasterEditor key={kind} kind={kind} />
    </section>
  );
}
