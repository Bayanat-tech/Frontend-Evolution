import {useLanguage} from "../../state/LanguageContext";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../../state/AuthContext";
import { ReportPreviewDialog } from "../reports/ReportPreviewDialog";
import { closeReportPreview, getReportPreview, subscribeReportPreview } from "./reportPreviewStore";
import { createFreightPdf, downloadFreightExcel, reportFilename, type ReportIdentity } from "./freightReportDocument";

export function FreightReportPreview() {
  const request = useSyncExternalStore(subscribeReportPreview, getReportPreview);
  const { user } = useAuth();
  const {language,label}=useLanguage();
  const location = useLocation();
  const [pdfUrl, setPdfUrl] = useState("");
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [orientation, setOrientation] = useState<"portrait" | "landscape">("portrait");
  const identity = useRef<ReportIdentity>({ title: "", company: "", user: "", generatedAt: "" });

  useEffect(() => { closeReportPreview(); }, [location.pathname]);

  useEffect(() => {
    if (request?.document?.orientation) {
      setOrientation(request.document.orientation);
    }
  }, [request?.id, request?.document?.orientation]);

  useEffect(() => {
    let cancelled = false;
    let url = "";
    setPdfUrl(""); setError(""); setExporting(false);
    if (request?.document) {
      identity.current = {
        title: label(request.title),
        company: user?.company_name || user?.COMPANY_NAME || user?.company_code || "Company",
        user: user?.username || user?.USERNAME || user?.loginid || "User",
        generatedAt: new Date().toLocaleString(),
      };
      const doc = { ...request.document, orientation };
      createFreightPdf(doc, identity.current).then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob); setPdfUrl(url);
      }).catch((reason) => { if (!cancelled) setError(reason instanceof Error ? reason.message : "Unable to prepare PDF."); });
    }
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [request, orientation, user]);

  if (!request) return null;
  const failure = request.error || error;
  return (
    <ReportPreviewDialog
      title={request.title}
      className="freight-report-preview-freight"
      orientation={orientation}
      onToggleOrientation={setOrientation}
      pdfUrl={pdfUrl}
      error={failure}
      exporting={exporting}
      onClose={closeReportPreview}
      onDownload={() => undefined}
      downloadName={`${reportFilename(request.document?.filename || request.title)}.pdf`}
      onExcel={async () => {
        if (!request.document) return;
        setExporting(true);
        try { await downloadFreightExcel({ ...request.document, orientation }, identity.current); }
        catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to export Excel."); }
        finally { setExporting(false); }
      }}
    />
  );
}
