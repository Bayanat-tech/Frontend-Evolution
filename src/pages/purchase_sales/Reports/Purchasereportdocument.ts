import type { TDocumentDefinitions, Content, StyleDictionary } from "pdfmake/interfaces";
import { PurchaseReportDocument } from "./PurchaseReportPreviewState";

export type ReportIdentity = { title: string; company: string; user: string; generatedAt: string };
export const reportFilename = (title: string) => title.replace(/[<>:"/\\|?*\x00-\x1f]/g, "-").trim() || "Purchase report";

const NUMBER_PATTERN = /^-?\d[\d,]*(?:\.\d+)?$/;

export type PrepareOptions = {
  // true => backend cha header/footer kadhun fakta title + table thev (P&L sarkhya reports sathi)
  stripChrome?: boolean;
};

export type ExtractedCompany = { name: string; address: string[]; logo: string };

export function prepareReportHtml(html: string, browserWindow: Window = window, options: PrepareOptions = {}) {
  const parser = new (browserWindow as Window & typeof globalThis).DOMParser();
 const doc = parser.parseFromString(html, "text/html");

// Fuel Usage Report: center report title
const fuelUsageTable = doc.querySelector("table.fuel-usage-report");

if (fuelUsageTable) {
   const fuelUsageTitle = doc.querySelector<HTMLElement>(".fuel h1");

    if (fuelUsageTitle) {
        fuelUsageTitle.style.textAlign = "center";
        fuelUsageTitle.setAttribute("align", "center");
    }
}
  doc.querySelectorAll("script,style,link,button,iframe,object,.viewerbar,.print-toolbar,.logo,.footer,.doc-title-row .print-meta").forEach((el) => el.remove());
  doc.querySelectorAll(".meta > div").forEach((el) => { if (/^Page:/i.test(el.textContent?.trim() || "")) el.remove(); });

  let extractedCompany: ExtractedCompany | null = null;
  const shell = doc.querySelector("table.report-shell");

  console.log("ALL IMAGE ELEMENTS:", 
  Array.from(doc.querySelectorAll("img")).map((img) => ({
    className: img.className,
    src: img.getAttribute("src"),
    outerHTML: img.outerHTML,
  }))
);

  console.log("FUEL LOGO EXTRACTION DEBUG:", {
  reportShellFound: !!shell,
  logoElement: doc.querySelector(".company-logo")?.outerHTML,
  logoSrc: doc.querySelector(".company-logo")?.getAttribute("src"),
  companyName: doc.querySelector(".company-name")?.textContent,
});
  if (shell) {
    const logo = doc.querySelector(".company-logo")?.getAttribute("src") || "";
    const name = doc.querySelector(".company-name")?.textContent?.trim() || "";
    const address = Array.from(doc.querySelectorAll(".company-address-line"))
      .map((el) => el.textContent?.trim() || "")
      .filter(Boolean);
    if (name || logo || address.length) extractedCompany = { name, address, logo };

    const bodyTd = shell.querySelector("tbody > tr > td");
    if (bodyTd) {
      doc.body.replaceChildren(...Array.from(bodyTd.childNodes));
    } else {
      shell.remove();
    }
  }

  let signLabels: string[] = [];
  const signTable = doc.querySelector("table.dn-sign");
  if (signTable) {
    signLabels = Array.from(signTable.querySelectorAll("td"))
      .map((td) => (td.textContent || "").replace(/\s+/g, " ").trim())
      .filter(Boolean);
    signTable.remove();
  }
  let poSign: { heads: string[]; left: string; right: string } | null = null;
  const poSignTable = doc.querySelector("table.po-sign");
  if (poSignTable) {
    const firstLine = (td?: Element | null) =>
      (td?.innerHTML.split(/<br\s*\/?>/i)[0] || "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").trim();
    const tds = poSignTable.querySelectorAll("tbody td");
    poSign = {
      heads: Array.from(poSignTable.querySelectorAll("th")).map((th) => (th.textContent || "").replace(/\s+/g, " ").trim()),
      left: firstLine(tds[0]),
      right: firstLine(tds[1]),
    };
    poSignTable.remove();
  }

  doc.querySelectorAll("img").forEach((el) => el.remove());


  if (options.stripChrome) {
    const table = doc.querySelector("table.data-table");
    if (table) {
      const holder = table.closest(".group") || table;
      const wrap = doc.createElement("div");
      const titleEl = doc.querySelector(".pl-title, .report-title, .doc-title");
      const titleText = titleEl?.textContent?.trim();
      if (titleText) {
        const h1 = doc.createElement("h1");
        if (titleEl?.classList.contains("pls-title")) {

          h1.className = "center";
          const u = doc.createElement("u");
          u.textContent = titleText.toUpperCase();
          h1.append(u);
        } else {
          h1.textContent = titleText;
        }
        wrap.append(h1);
      }
      wrap.append(holder);
      doc.body.replaceChildren(wrap);
    }
  }

  doc.querySelectorAll("*").forEach((el) => {
    for (const attribute of Array.from(el.attributes)) {
      if (attribute.name.startsWith("on") || ["style", "width", "height", "data-pdfmake"].includes(attribute.name)) el.removeAttribute(attribute.name);
    }
  });

  

  // Fuel Usage Report: apply centered title after style cleanup
const fuelUsageTableAfterCleanup = doc.querySelector(
    "table.fuel-usage-report"
);

if (fuelUsageTableAfterCleanup) {
    const title = doc.querySelector<HTMLElement>(".fuel h1");

    if (title) {
        title.setAttribute("data-pdfmake", JSON.stringify({
            alignment: "center"
        }));
    }
}
  doc.querySelectorAll(".field .label").forEach((label) => { label.textContent = `${label.textContent?.trim().replace(/:$/, "")}: `; });
  doc.querySelectorAll(".party-block .label").forEach((label) => label.after(doc.createElement("br")));

  // Detail report: turn each ".po-group-header" (doc label + supplier + cancelled badge) into a shaded banner
  doc.querySelectorAll(".po-group-header").forEach((header) => {
    const badge = header.querySelector(".status-badge");
    const cancelled = badge ? " (Cancelled)" : "";
    badge?.remove();
    const label = header.querySelector(".doc-label")?.textContent?.trim() || "";
    const supplier = header.querySelector(".supplier-name")?.textContent?.trim() || "";
    const text = [label, supplier + cancelled].filter((part) => part.trim()).join("  |  ");

    const bannerTable = doc.createElement("table");
    bannerTable.className = "group-header-banner";
    bannerTable.setAttribute("data-pdfmake", JSON.stringify({
      widths: ["*"],
      layout: "noBorders",
    }));
    const row = bannerTable.insertRow();
    const cell = row.insertCell();
    cell.style.backgroundColor = "#eaf0f8";
    cell.style.color = "#00378c";
    cell.style.fontWeight = "bold";
    cell.textContent = text;
    header.replaceWith(bannerTable);
  });


  doc.querySelectorAll(".grand-total-box").forEach((box) => {
    const totals = doc.createElement("table");
    totals.className = "grand-total-table";
    box.querySelectorAll(".row").forEach((row) => {
      const spans = row.querySelectorAll("span");
      const tr = totals.insertRow();
      const label = tr.insertCell();
      label.className = "right";
      label.textContent = spans[0]?.textContent?.trim() || "";
      const value = tr.insertCell();
      value.className = "right";
      value.textContent = spans[1]?.textContent?.trim() || "";
    });
    box.replaceWith(totals);
  });


  doc.querySelectorAll(".totals-box").forEach((box) => {
    const totals = doc.createElement("table");
    totals.className = "grand-total-table";
    box.querySelectorAll(".row").forEach((row) => {
      const spans = Array.from(row.children);
      const isGrand = row.classList.contains("grand");
      const tr = totals.insertRow();
      const label = tr.insertCell();
      label.className = "right";
      label.textContent = spans[0]?.textContent?.trim() || "";
      const value = tr.insertCell();
      value.className = "right";
      value.textContent = spans[1]?.textContent?.trim() || "";
      if (isGrand) {
        [label, value].forEach((cell) => {
          cell.style.backgroundColor = "#0b4ca1";
          cell.style.color = "#ffffff";
          cell.style.fontWeight = "bold";
        });
      }
    });
    box.replaceWith(totals);
  });

  for (const grid of Array.from(doc.querySelectorAll(".party-grid,.info-grid,.params,.top-row"))) {
    const children = Array.from(grid.children);
    if (!children.length) continue;
    const table = doc.createElement("table");
    table.className = "report-details-table";
    const row = table.insertRow();
    children.forEach((child) => { row.insertCell().append(child); });
    grid.replaceWith(table);
  }



  doc.querySelectorAll("table.grn-two-col").forEach((table) => {
    const isPo = table.classList.contains("po-two-col");
    const isPiExact = table.classList.contains("po-pi-exact");

    table.setAttribute("data-pdfmake", JSON.stringify({
      widths: isPiExact ? ["70%", "30%"] : (isPo ? (table.classList.contains("po-two-wide") ? ["60%", "40%"] : ["70%", "30%"]) : ["50%", "50%"]),
      layout: isPiExact ? "piTwoBoxLayout" : (table.classList.contains("grn-flush") ? "twoColFlush" : "noBorders"),
      ...(isPo ? { margin: isPiExact ? [0, 0, 0, 8] : [0, 4, 0, 8] } : {}),
    }));
  });


  const tightenPoTables = (node: any): void => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) { node.forEach(tightenPoTables); return; }
    const cls = ([] as any[]).concat(node.style || []);
    const isPoTable = ["po-kv-to", "po-kv-details", "po-terms", "po-items"].some((c) => cls.includes(c));
    const isExt = cls.includes("po-items-ext") || cls.includes("po-items-tax");

    if (cls.includes("po-two-col") && node.table?.body) {
      node.table.body.forEach((row: any[]) =>
        row.forEach((cell: any) => {
          if (cell && typeof cell === "object") cell.margin = [0, 0, 0, 0];
        })
      );
    }


    if (cls.includes("po-pi-exact")) {

      node.margin = [0, 0, 0, 15];

      if (node.table?.body) {
        node.table.body.forEach((row: any[]) =>
          row.forEach((cell: any) => {
            if (cell && typeof cell === "object") {
              cell.margin = [0, 0, 0, 0];
              if (cell.stack) {
                const clearStack = (arr: any[]) => {
                  arr.forEach((s: any) => {
                    if (s && typeof s === "object") {
                      s.margin = [0, 0, 0, 0];
                      s.lineHeight = 1;
                      if (s.table) {
                        s.layout = s.layout || {};
                        s.layout.paddingTop = () => 0;
                        s.layout.paddingBottom = () => 0;
                      }
                      if (s.stack) clearStack(s.stack);
                    }
                  });
                };
                clearStack(cell.stack);
              }
            }
          })
        );
      }
    }

    if (cls.includes("po-terms")) {
      node.margin = [0, 0, 0, 10];
    }

    if (node.table?.body) {
      node.table.body.forEach((row: any[], rIdx: number) => row.forEach((cell: any) => {
        if (isPoTable && cell && typeof cell === "object") cell.margin = [1, 0, 1, 0];
        if (isExt && rIdx === 0 && cell && typeof cell === "object") {
          cell.fontSize = 6.5;
          cell.margin = [0, 0, 0, 0];
        }
        tightenPoTables(cell);
      }));
    }
    if (node.stack) tightenPoTables(node.stack);
    if (node.columns) tightenPoTables(node.columns);
  };

  let maxColumns = 0;
  doc.querySelectorAll("table").forEach((table) => {
    if (table.classList.contains("group-header-banner")) return;
    if (table.classList.contains("grn-two-col")) return;
    const isTotals = table.classList.contains("grand-total-table");
    const columns = Math.max(1, ...Array.from(table.rows).map((row) => Array.from(row.cells).reduce((sum, cell) => sum + cell.colSpan, 0)));
    const details = table.classList.contains("report-details-table") || isTotals || table.classList.contains("dn-sign");
    if (!details) maxColumns = Math.max(maxColumns, columns);

    // Column widths based on header text
    let widths: (string | number)[] = Array(columns).fill("*");
    if (isTotals) {
      widths = ["*", 80];
    } else if (table.classList.contains("prh-table")) {
      // PR approval history: status | updated by (rest of width) | date-time on one line
      // widths = [120, 230, "*"];
      widths = ["18%", "45%", "37%"];
      //  widths = ["18%", "42%", "*"];
    } else if (table.classList.contains("po-kv-to")) {
      widths = ["18%", 8, "*"];      // To box: label | : | value
    } else if (table.classList.contains("po-kv-details")) {
      widths = [table.classList.contains("po-kv-wide") ? "38%" : "32%", 8, "*"];    // PO Details box
    } else if (table.classList.contains("pr-kv-box")) {
      widths = ["38%", 8, "*"];
    }

    else if (table.classList.contains("pr-title-line")) {
      widths = ["*"];
    } else if (table.classList.contains("si-top-cancel")) {
      widths = ["*", 90];
    }
    else if (table.classList.contains("si-top-line")) {
      widths = ["*"];
    }
    else if (table.classList.contains("el-listing")) {
      // PAMS Employee Appraisal Listing:  SL | Period | Employee | (Division) | Department | Designation | Rating
      widths = table.classList.contains("el-listing-div")
        ? ["auto", "*", "auto", "auto", "auto", "auto"]
        : ["auto", "*", "auto", "auto", "auto"];
    } else if (table.classList.contains("pr-items-portrait")) {
      widths = ["28%", "8%", "13%", "13%", "13%", "12%", "13%"];
    } else if (table.classList.contains("pr-items-landscape")) {
      widths = ["4%", "15%", "8%", "6%", "6%", "6%", "6%", "5%", "5%", "9%", "7%", "6%", "4%", "6%", "7%"];
    }

    else if (table.classList.contains("pi-items-tax")) {

      widths = ["6%", "32%", "9%", "9%", "9%", "9%", "8%", "8%", "10%"];
    }
    else if (table.classList.contains("pi-items")) {
      // Purchase Invoice: S.No | Product/Description | Unit | Qty | Unit Rate | Disc | Amount
      widths = ["7%", "49%", "6%", "8%", "10%", "9%", "11%"];
    }
    else if (table.classList.contains("si-items")) {
      // 11 Columns: S.No | Product | P.Qty | P.UOM | L.Qty | L.UOM |
      // Unit Price | Line Value | Disc Amt | Net Amt | Grand Total
      widths = ["5%", "26%", "6%", "7%", "6%", "7%", "8%", "9%", "8%", "8%", "10%"];

    }
    //     else if (table.classList.contains("si-items-tax")) {
    //       // 13 Columns: Same as Sales Order
    //       // S.No | Product | P.Qty | P.UOM | L.Qty | L.UOM |
    //       // Unit Price | Line Value | Disc Amt | Net Amt |
    //       // VAT % | VAT Amt | Grand Total
    //       widths = ["5%", "20%", "5%", "6%", "5%", "6%", "8%", "9%", "7%", "7%", "6%", "7%", "9%"];

    //     }

    //      else if (table.classList.contains("si-items-tax-9")) {
    //   // 9 cols: S.No | Product | P.Qty | L.Qty | Unit Price | Line Value | Disc | TAX Amt | Grand Total
    //   widths = ["5%", "28%", "9%", "9%", "10%", "11%", "9%", "10%", "9%"];
    // }




    else if (table.classList.contains("si-items-tax-9")) {
      // 9 cols with TAX
      widths = ["5%", "28%", "8%", "10%", "11%", "9%", "10%", "10%", "9%"];
    } else if (table.classList.contains("si-items-9")) {
      // 8 cols without TAX
      widths = ["5%", "32%", "9%", "11%", "12%", "10%", "11%", "10%"];
    }

    else if (table.classList.contains("pr-reg-summary")) {
      // Request No | Request Date | Create User | Description | Currency | EX Rate | Amount
      // widths = ["15%", "12%", "12%", "35%", "5%", "8%", "14%"];
      widths = ["13%", "13%", "11%", "32%", "10%", "8%", "13%"];
    } else if (table.classList.contains("pr-reg-details")) {
      // Sr No | Item Code | Item Description | Rate | Qty | Currency | EX Rate | Amount
      widths = ["7%", "14%", "30%", "11%", "9%", "10%", "8%", "11%"];
    }
    else if (table.classList.contains("dn-items")) {
      // S.No | Product / Description | Unit | Qty
      widths = ["8%", "68%", "12%", "12%"];


    }

    else if (table.classList.contains("pq-items-tax")) {
      // Quotation With Rates: Product | P Qty | L Qty | Net Qty | Unit Rate | Disc | Amount | Tax
      // widths = ["40%", "7%", "7%", "9%", "10%", "9%", "10%", "8%"];
      widths = ["34%", "9%", "9%", "9%", "10%", "8%", "11%", "10%"];
    }
    else if (table.classList.contains("pq-items")) {
      // Quotation: Product | P Qty | L Qty | Net Qty | Unit Rate | Disc | Amount
      // widths = ["46%", "8%", "8%", "9%", "10%", "9%", "10%"];
      widths = ["38%", "11%", "10%", "9%", "11%", "9%", "12%"];
    }
    else if (table.classList.contains("por-items")) {
      // PO Register: Product | Required Date | Remarks | P.O Qty | UOM
      widths = ["30%", "15%", "35%", "12%", "8%"];
    }
    else if (table.classList.contains("pil-items")) {
      // PI Listing: Product | UOM | Qty | Unit Rate | Disc | Amount | VAT % | Tax Amt | Total
      widths = ["26%", "6%", "8%", "11%", "10%", "12%", "7%", "10%", "10%"];
    }
    else if (table.classList.contains("grl-items")) {
      // GRN Listing: Product | PUOM | P. Qty | LUOM | L. Qty | Net Qty
      widths = ["44%", "8%", "13%", "8%", "13%", "14%"];
    }
    else if (table.classList.contains("grl-summary")) {
      // GRN Summary: GRN No | Date | Supplier | Ref No | Net Qty
      widths = ["20%", "12%", "30%", "22%", "16%"];
    }


    else if (table.classList.contains("sdl-items")) {
      // SDN Listing: Product / Description | Unit | Qty
      widths = ["66%", "14%", "20%"];
    }

    else if (table.classList.contains("sdl-summary")) {
      // SDN Summary: DN No | Date | Customer | Delivery To | Total Qty
      widths = ["20%", "12%", "30%", "22%", "16%"];
    }
    else if (table.classList.contains("so-items")) {
      // 9 Columns: S.No | Product | QTY | Unit Price | Line Value |
      // Disc Amt | Net Amt | TAX | Grand Total
      widths = ["5%", "28%", "8%", "10%", "11%", "9%", "10%", "10%", "9%"];
    }

    else if (table.classList.contains("sol-items")) {
      // SO Listing Details: Product | Unit | Qty | Unit Rate | Disc | Amount
      widths = ["40%", "9%", "12%", "13%", "12%", "14%"];
    }
    else if (table.classList.contains("sol-summary")) {
      // SO Listing Summary: SO No | Date | Customer | Payment Term | Total Qty | Amount
      widths = ["17%", "12%", "27%", "18%", "11%", "15%"];
    }

    else if (table.classList.contains("pqr-items")) {
      // PQ Register: Product | UOM | Qty | Unit Rate | Disc Amt | Amount
      widths = ["38%", "8%", "12%", "14%", "13%", "15%"];
    }
    else if (table.classList.contains("pls-inv")) {
      // P&L Summary (Invoice wise): Inv No | Date | Qty | Customer | Sales Value | Cost Value | Profit
      widths = ["17%", "10%", "8%", "29%", "12%", "12%", "12%"];
    }
    else if (table.classList.contains("pls-std")) {
      // P&L Summary (Customer / Salesman / Group wise): Code | Name | Sales Value | Cost Value | Profit
      widths = ["18%", "34%", "16%", "16%", "16%"];
    }

    else if (table.classList.contains("gr-items")) {
      // GRN: S.No | Product | PUOM | P. Qty | LUOM | L. Qty | Net Qty
      widths = ["7%", "49%", "9%", "8%", "8%", "8%", "11%"];
    }
    else if (table.classList.contains("po-items-tax")) {



      // widths = ["6%", "32%", "9%", "9%", "9%", "9%", "8%", "8%", "10%"];
      widths = ["5%", "25%", "13%", "9%", "10%", "8%", "10%", "10%", "10%"];
    }
    else if (table.classList.contains("po-items")) {
      // Purchase Order (no tax) – 10 columns
      // S.No | Product | P.Qty | P.UOM | L.Qty | L.UOM | Unit Price | Line Value | Disc Amt | Net Amt
      widths = ["5%", "28%", "7%", "7%", "7%", "7%", "9%", "10%", "9%", "11%"];
    }
    else if (table.classList.contains("cr-history")) {
      // S.No | Action | By | Date & Time | Level | Next Action By | Remarks
      widths = ["6%", "14%", "16%", "16%", "7%", "16%", "25%"];
    }

    else if (table.classList.contains("cr-register")) {
      // Request No | Date | Description | Created | Status | Updated By
      widths = ["14%", "10%", "36%", "12%", "14%", "14%"];
    }

      if (table.classList.contains("fuel-usage-report")) {
      const isFuelUsageDetail = !!table.closest(".fuel-usage-detail");
      if (isFuelUsageDetail && columns === 19) {
        widths = [
          "5%", "5%", "5%", "5%", "5%",
          "5%", "4%", "4%", "6%", "5%",
          "3%", "5%", "5%", "5%", "13%",
          "6%", "5%", "5%", "4%",
        ];
      } else if (columns === 7) {
        widths = ["14%", "20%", "20%", "11%", "11%", "12%", "12%"];
      } else if (columns === 6) {
        widths = ["16%", "28%", "10%", "16%", "16%", "14%"];
      }
    }


    else if (!details && table.rows[0]) {
      const isGrnKvTable = !!table.closest(".grn-two-col");
      if (isGrnKvTable) {
        widths = ["30%", 12, "*"];
      } else {
        const headerCells = Array.from(table.rows[0].cells);
        widths = headerCells.map((cell) => {
          const text = cell.textContent?.trim().toLowerCase() || "";
          if (options.stripChrome) {
            if (/^inv(oice)?\s*(no\.?)?$/.test(text)) return 95;
            if (/(value|amount|profit|cost|total|price)/.test(text)) return 68;
          }
          if (/(vat\s*%|tax\s*amount|amount\s*\(inc|disc\s*%|disc\s*amt)/.test(text)) return 40;
          if (/^unit\s*rate$/.test(text)) return 35;
          if (/^amount$/.test(text)) return 65;
          if (/^s\.?no\.?$/.test(text)) return 32;
          if (/^unit$/.test(text)) return 40;
          if (/^p\s*uom$/.test(text)) return 45;
          if (/^l\s*uom$/.test(text)) return 45;
          if (/^p\s*qty$/.test(text)) return 50;
          if (/^l\s*qty$/.test(text)) return 50;
          if (/quantity\s*in\s*luom/.test(text)) return 65;

          if (/^(sr\s*no|line|#)$/.test(text)) return 26;
          if (/^uom$/.test(text)) return 34;
          if (/date/.test(text)) return 58;
          if (/^doc(ument)?\s*no\.?$/.test(text)) return 80;
          if (/(qty|quantity|items)/.test(text)) return 64;
          return "*";
        });
        if (!widths.includes("*") && widths.length > 0) {
          widths[widths.length - 1] = "*";
        }
      }
    }

    table.setAttribute("data-pdfmake", JSON.stringify({
      widths,
      headerRows: table.tHead?.rows.length || (table.rows[0]?.querySelector("th") ? 1 : 0),
      dontBreakRows: true,
      keepWithHeaderRows: 1,
      layout: details
        ? "noBorders"
        : table.classList.contains("pr-title-line")
          ? "titleLine"
          : (table.classList.contains("si-top-line") || table.classList.contains("si-top-cancel"))
            ? "blueLine"
            : table.classList.contains("gr-tight")
              ? ((table.classList.contains("po-kv-to") || table.classList.contains("po-kv-details")) ? "poKvBoxTight" : "poTermsBoxTight")
              : (table.classList.contains("po-terms") || table.classList.contains("po-items") || table.classList.contains("po-items-tax") || table.classList.contains("po-grid"))
                ? "poTermsBox"
                : (table.classList.contains("po-kv-to") || table.classList.contains("po-kv-details"))
                  ? "poKvBox"
                  : table.classList.contains("pr-kv-box")
                    ? "kvBox"
                    : table.classList.contains("pr-title-tight")
                      ? { margin: [0, 2, 0, 0] }
                      : table.classList.contains("el-listing")
                        ? "elListingTable"
                        : "biscReportTable"
    }));
    if (table.classList.contains("el-listing")) {
      // keep each name / designation on ONE line (no break at spaces)
      table.querySelectorAll("tbody td").forEach((cell) => {
        const walker = doc.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
        let n: Node | null;
        while ((n = walker.nextNode())) n.nodeValue = (n.nodeValue || "").replace(/ /g, "\u00A0");
      });
    }
    table.querySelectorAll("th").forEach((cell) => {
      cell.style.backgroundColor = "#eaf0f8";
      cell.style.color = "#00378c";
      cell.style.fontWeight = "bold";
    });

    table.querySelectorAll<HTMLElement>(".si-cancel-tag").forEach((cell) => {
      cell.style.backgroundColor = "#fee2e2";
      cell.style.color = "#dc2626";
      cell.style.fontWeight = "bold";
    });
    table.querySelectorAll<HTMLElement>(".subtotal-row td, .subtotal-row th").forEach((cell) => {
      cell.style.backgroundColor = "#f1f5f9";
      cell.style.color = "#00378c";
      cell.style.fontWeight = "bold";
    });
    // Section header rows (e.g. customer / group heading)
    table.querySelectorAll<HTMLElement>(".section-row td").forEach((cell) => {
      cell.style.backgroundColor = "#eaf0f8";
      cell.style.color = "#00378c";
      cell.style.fontWeight = "bold";
    });
    // Grand total row inside a data table
    table.querySelectorAll<HTMLElement>(".grand-total td").forEach((cell) => {
      cell.style.backgroundColor = "#e2e8f0";
      cell.style.color = "#00378c";
      cell.style.fontWeight = "bold";
    });

    table.querySelectorAll<HTMLElement>("tr.group-head-row td").forEach((cell) => {
      cell.style.backgroundColor = "#dce6f4";
      cell.style.color = "#0b3d91";
      cell.style.fontWeight = "bold";
    });

    table.querySelectorAll<HTMLElement>("tr.grand-total-row td").forEach((cell) => {
      cell.style.backgroundColor = "#dbeafe";
      cell.style.color = "#0b3d91";
      cell.style.fontWeight = "bold";
    });


    table.querySelectorAll<HTMLTableRowElement>("tr.grand-total-row").forEach((tr) => {
      const cells = Array.from(tr.cells);
      cells.forEach((cell, i) => {
        cell.setAttribute("data-pdfmake", JSON.stringify({
          border: [i === 0, true, i === cells.length - 1, true],
          borderColor: ["#0b4ca1", "#0b4ca1", "#0b4ca1", "#0b4ca1"],
        }));
      });
    });
    if (isTotals) {
      table.querySelectorAll<HTMLElement>("td").forEach((cell) => {
        cell.style.backgroundColor = "#e2e8f0";
        cell.style.color = "#00378c";
        cell.style.fontWeight = "bold";
      });
    }
  });

  return { doc, html: doc.body.innerHTML, maxColumns, extractedCompany, signLabels, poSign };
}

export async function buildPurchasePdfDefinition(report: PurchaseReportDocument, identity: ReportIdentity, browserWindow: Window = window): Promise<TDocumentDefinitions> {
  const { default: htmlToPdfmake } = await import("html-to-pdfmake");
  const prepared = prepareReportHtml(report.html, browserWindow, { stripChrome: report.stripChrome });
 

  const company = prepared.extractedCompany || report.company;



 console.log("LOGO DEBUG:", {
  extractedCompany: prepared.extractedCompany,
  reportCompany: report.company,
  finalCompany: company,
  logoUrl: company?.logo,
});

  let logo: string | undefined;
  if (company?.logo) {

   


    try {
      const response = await fetch(company.logo);
      if (!response.ok) throw new Error("Company logo unavailable");
      const blob = await response.blob();
      logo = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
  } catch (error) {
  console.error("Unable to load company report logo:", error);
}
  }
  const companyName = company?.name || identity.company;
  const address = company?.address || [];
  const branded = Boolean(company);
  const forcePortrait = !!prepared.doc.querySelector("table.pq-items, table.pqr-items, table.pqr-summary, table.pil-summary, table.grl-summary");
  const pageOrientation = forcePortrait ? "portrait" : (report.orientation || (prepared.maxColumns > 6 ? "landscape" : "portrait"));
  const landscape = pageOrientation === "landscape";

  // Fuel Usage Report: separate orientation handling
const isFuelUsageReport = !!prepared.doc.querySelector(
  "table.fuel-usage-report"
);

const fuelUsageOrientation = isFuelUsageReport
  ? (report.orientation || "landscape")
  : pageOrientation;

  const fuelUsageLandscape = fuelUsageOrientation === "landscape";

  // PAMS Employee Listing: very compact rows so ~100 employees fit on one A4 page
  const compact = !!prepared.doc.querySelector("table.el-listing");
  const pageWidth = prepared.maxColumns > 14 ? (landscape ? 1190.55 : 841.89) : (landscape ? 841.89 : 595.28);
  const content = htmlToPdfmake(prepared.html, {
    // html-to-pdfmake supports browsers; its declarations only name JSDOM.
    window: browserWindow as unknown as import("jsdom").DOMWindow,
    defaultStyles: {
      h1: { fontSize: 13, bold: true, color: "#00378c", marginBottom: 2 },
      h2: { fontSize: 10.5, bold: true, color: "#00378c", marginBottom: 3 },
      h3: { fontSize: 6, bold: true, color: "#00378c", marginBottom: 2 },
      p: { margin: [0, 1, 0, 3] },
      td: { margin: compact ? [0, 0, 0, 0] : [1, 1.5, 1, 1.5] },
      th: { bold: true, color: "#00378c", fillColor: "#eaf0f8", margin: compact ? [0, 1, 0, 1] : [1, 2.5, 1, 2.5] },
      table: { margin: [0, 0, 0, 0] },
    },
  }) as Content;


    // Fuel Usage Report: align Date left and User right
  // if (isFuelUsageReport) {
  //   const getCellText = (cell: any): string => {
  //     if (typeof cell === "string") return cell;

  //     if (Array.isArray(cell)) {
  //       return cell.map(getCellText).join(" ");
  //     }

  //     if (!cell || typeof cell !== "object") return "";

  //     return [
  //       getCellText(cell.text),
  //       getCellText(cell.stack),
  //       getCellText(cell.columns),
  //     ].filter(Boolean).join(" ");
  //   };

  //   const alignFuelMeta = (node: any): void => {
  //     if (!node || typeof node !== "object") return;

  //     if (Array.isArray(node)) {
  //       node.forEach(alignFuelMeta);
  //       return;
  //     }

  //     if (node.table?.body) {
  //       node.table.body.forEach((row: any[]) => {
  //         if (!Array.isArray(row) || row.length < 2) return;

  //         const firstText = getCellText(row[0]);
  //         const secondText = getCellText(row[1]);

  //         if (firstText.includes("Date") && secondText.includes("User")) {
  //           row[0].alignment = "left";
  //           row[1].alignment = "right";

  //           node.table.widths = ["70%", "30%"];
  //         }
  //       });
  //     }

  //     if (node.stack) alignFuelMeta(node.stack);
  //     if (node.columns) alignFuelMeta(node.columns);
  //   };

  //   alignFuelMeta(content);
  // }

  // Fuel Usage Report: align Date left and User right
if (isFuelUsageReport) {
  const getCellText = (cell: any): string => {
    if (typeof cell === "string") return cell;

    if (Array.isArray(cell)) {
      return cell.map(getCellText).join(" ");
    }

    if (!cell || typeof cell !== "object") return "";

    return [
      getCellText(cell.text),
      getCellText(cell.stack),
      getCellText(cell.columns),
    ].join(" ");
  };

  const alignFuelMeta = (node: any): void => {
    if (!node || typeof node !== "object") return;

    if (Array.isArray(node)) {
      node.forEach(alignFuelMeta);
      return;
    }

    if (node.table?.body) {
      node.table.body.forEach((row: any[]) => {
        if (!Array.isArray(row) || row.length < 2) return;

        const firstText = getCellText(row[0]);
        const secondText = getCellText(row[1]);

        if (firstText.includes("Date") && secondText.includes("User")) {
          const setAlignment = (cell: any, alignment: "left" | "right") => {
            if (typeof cell === "string") {
              return { text: cell, alignment };
            }

            if (cell && typeof cell === "object") {
              cell.alignment = alignment;
            }

            return cell;
          };

          row[0] = setAlignment(row[0], "left");
          row[1] = setAlignment(row[1], "right");

          const pageWidth = fuelUsageLandscape ? 841.89 : 595.28;
          const availableWidth = pageWidth - 56;

          node.table.widths = [
            availableWidth * 0.7,
            availableWidth * 0.3,
          ];
        }
      });
    }

    if (node.stack) alignFuelMeta(node.stack);
    if (node.columns) alignFuelMeta(node.columns);
  };

  alignFuelMeta(content);
}

  // PO only: space after the Payment/Delivery/Project strip
  if (Array.isArray(content)) {
    (content as any[]).forEach((node) => {
      if (node?.style?.includes?.("po-terms")) node.margin = [0, 0, 0, 2];
    });
  }

  const tightenPoTables = (node: any): void => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) { node.forEach(tightenPoTables); return; }
    const cls = ([] as any[]).concat(node.style || []);
    const isPoTable = ["po-kv-to", "po-kv-details", "po-terms", "po-items"].some((c) => cls.includes(c));
    const isExt = cls.includes("po-items-ext") || cls.includes("po-items-tax");

    // Two boxes (To / Details): no cell margin, so their edges line up with the table below
    if (cls.includes("po-two-col") && node.table?.body) {
      node.table.body.forEach((row: any[]) =>
        row.forEach((cell: any) => {
          if (cell && typeof cell === "object") cell.margin = [0, 0, 0, 0];
        })
      );
    }

    if (node.table?.body) {
      node.table.body.forEach((row: any[], rIdx: number) => row.forEach((cell: any) => {
        if (isPoTable && cell && typeof cell === "object") cell.margin = [1, 0, 1, 0]; // [left, top, right, bottom]
        if (isExt && rIdx === 0 && cell && typeof cell === "object") {
          cell.fontSize = 6.5;
          cell.margin = [0, 0, 0, 0];
        }
        tightenPoTables(cell);
      }));
    }
    if (node.stack) tightenPoTables(node.stack);
    if (node.columns) tightenPoTables(node.columns);
  };


  tightenPoTables(content);

  const hasOwnTopLine = !!prepared.doc.querySelector(".pr-title-line, .si-top-line");
  const topLine = branded && !hasOwnTopLine
    ? [{
      canvas: [{ type: "line", x1: 0, y1: 0, x2: pageWidth - 56, y2: 0, lineWidth: 1.8, lineColor: "#1455a3" }],
      margin: [0, 0, 0, 6] as [number, number, number, number],
    }]
    : [];
  const contentWithLine = [...topLine, ...(Array.isArray(content) ? content : [content])] as Content;


  const signLabels = prepared.signLabels || [];
  const SIGN_H = prepared.poSign ? 112 : 50;
  const signColW = (pageWidth - 56) / 4;

  // Delivery note style (existing)
  const labelSignBlock: Content | null = signLabels.length
    ? ({
      margin: [0, 0, 0, 6],
      columns: signLabels.map((label) => ({
        width: "*",
        stack: [
          { canvas: [{ type: "line", x1: 12, y1: 0, x2: signColW - 12, y2: 0, lineWidth: 0.7, lineColor: "#64748b" }], margin: [0, 28, 0, 0] },
          { text: label, alignment: "center", bold: true, fontSize: 8, color: "#334155", margin: [0, 4, 0, 0] },
        ],
      })),
    } as Content)
    : null;

  // Purchase Order signature block (pinned to the bottom of the last page)
  const poSignBlock: Content | null = prepared.poSign
    ? ({
      margin: [0, 0, 0, 12],
      table: {
        widths: ["*", "*"],
        body: [
          prepared.poSign.heads.slice(0, 2).map((h) => ({ text: h, alignment: "center", bold: true, fontSize: 8, color: "#00378c", fillColor: "#eaf0f8" })),
          [
            {
              stack: [
                { text: prepared.poSign.left, bold: true, fontSize: 8 },
                { text: "Signature: ______________________    Date: ____________", fontSize: 8, margin: [0, 50, 0, 0] },
              ]
            },
            {
              stack: [
                { text: prepared.poSign.right, alignment: "center", fontSize: 8 },
                { text: "Signature: ______________________    Date: ____________", fontSize: 8, margin: [0, 50, 0, 0] },
              ]
            },
          ],
        ],
      },
      layout: {
        hLineWidth: (i: number) => (i === 1 ? 1.2 : i === 0 || i === 2 ? 0.5 : 0),
        vLineWidth: () => 0,
        hLineColor: (i: number) => (i === 1 ? "#00378c" : "#cbd5e1"),
        paddingTop: () => 3,
        paddingBottom: () => 3,
        paddingLeft: () => 6,
        paddingRight: () => 6,
      },
    } as Content)
    : null;

  const signBlock: Content | null = poSignBlock ?? labelSignBlock;


  const styles: StyleDictionary = {
    num: { alignment: "right" }, right: { alignment: "right" }, center: { alignment: "center" },
    "primary-text": { bold: true, color: "#00378c" },
    "group-title": { bold: true, fontSize: 9.5, color: "#00378c", margin: [0, 6, 0, 2] },
    "grand-total-title": { bold: true, fontSize: 10.5, color: "#00378c", margin: [0, 8, 0, 2] },
    title: { fontSize: 13, bold: true, color: "#00378c", margin: [0, 0, 0, 3] },
    "doc-sub": { fontSize: 8.5, color: "#64748b", margin: [0, 0, 0, 2] },
    "subtotal-row": { bold: true, fillColor: "#f1f5f9", color: "#00378c" },
    "grand-total-row": { bold: true, fillColor: "#e2e8f0", color: "#00378c" },
    label: { bold: true, color: "#475569" }, sub: { color: "#64748b", margin: [0, 0, 0, 4] },
    "filter-summary": { fontSize: 8, color: "#475569", margin: [0, 4, 0, 6] },
    signature: { margin: [0, 14, 0, 0], alignment: "right" },
    empty: { margin: [0, 12, 0, 12], alignment: "center", color: "#64748b" },
    "po-reg-title": { margin: [0, 3, 0, 6] },
  };



  return {
    info: { title: identity.title, author: identity.company, subject: "Purchase report" },
    pageSize: prepared.maxColumns > 14 ? "A3" : "A4",
   pageOrientation: fuelUsageOrientation,
    pageMargins: [28, branded ? 92 : 44, 28, 36 + (signBlock ? SIGN_H + 6 : 0)],
    defaultStyle: { font: "Inter", fontSize: compact ? 6 : (prepared.maxColumns > 12 ? 7 : (prepared.maxColumns > 8 ? 7 : 8.5)), color: "#1e293b", lineHeight: compact ? 0.9 : 1.15 },
    styles,
    header: {
      margin: [28, 14, 28, 0],
      stack: [
        {
          columns: [
            logo ? { image: logo, fit: [155, 58], width: 170 } : { text: "", width: 170 },
            {
              stack: [
                { text: companyName, bold: true, fontSize: 14, color: "#172033", margin: [0, 0, 0, 4] },
                ...address.map((line) => ({ text: line, fontSize: 8, color: "#64748b", margin: [0, 0, 0, 2] as [number, number, number, number] })),
              ], alignment: "right"
            },
          ]
        },
        { canvas: [{ type: "line", x1: 0, y1: 8, x2: pageWidth - 56, y2: 8, lineWidth: 1.8, lineColor: "#1455a3" }] },
        // { canvas: [{ type: "line", x1: 0, y1: 8, x2: pageWidth - 56, y2: 8, lineWidth: 1.3, lineColor: "#1455a3" }] },
      ],
    },
    footer: (page, count) => ({
      margin: [28, 4, 28, 0], fontSize: 6.5, color: "#64748b",
      stack: [
        ...(signBlock
          ? [page === count ? signBlock : ({ text: " ", margin: [0, SIGN_H, 0, 0] } as Content)]
          : []),
        { canvas: [{ type: "line", x1: 0, y1: 0, x2: pageWidth - 56, y2: 0, lineWidth: 0.5, lineColor: "#cbd5e1" }], margin: [0, 0, 0, 5] },
        {
          columns: [
            { text: "Print: " + identity.generatedAt + " | User: " + identity.user },
            { text: "Report: " + identity.title + " | Powered by Bayanat Technology", alignment: "right" },
          ],
        },
        { text: "Page " + page + " of " + count, alignment: "right", margin: [0, 3, 0, 0] },
      ],
    }),
    content,
  };
}

let fontPromise: Promise<Record<string, string>> | undefined;
async function fontVfs() {
  fontPromise ??= Promise.all(["Regular", "Bold"].map(async (weight) => {
    const name = `Inter-${weight}.ttf`;
    const response = await fetch(`${import.meta.env.BASE_URL}fonts/reports/${name}`);
    if (!response.ok) throw new Error("Unable to load report fonts. Please retry.");
    const bytes = new Uint8Array(await response.arrayBuffer());
    let binary = "";
    for (let offset = 0; offset < bytes.length; offset += 8192) binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
    return [name, btoa(binary)] as const;
  })).then(Object.fromEntries).catch((error) => { fontPromise = undefined; throw error; });
  return fontPromise;
}

export async function createPurchasePdf(report: PurchaseReportDocument, identity: ReportIdentity) {
  const [{ default: pdfMake }, definition, vfs] = await Promise.all([
    import("pdfmake/build/pdfmake"), buildPurchasePdfDefinition(report, identity), fontVfs(),
  ]);
  const fonts = { Inter: { normal: "Inter-Regular.ttf", bold: "Inter-Bold.ttf", italics: "Inter-Regular.ttf", bolditalics: "Inter-Bold.ttf" } };
  const tableLayouts = {
    biscReportTable: {
      hLineWidth: (i: number, node: any) => {
        if (i === 0) return 0.75;
        if (i === (node.table.headerRows || 1)) return 1.5;
        if (i === node.table.body.length) return 0.75;
        return 0.5;
      },
      vLineWidth: () => 0,
      hLineColor: (i: number, node: any) => {
        if (i === (node.table.headerRows || 1)) return "#00378c";
        if (i === 0 || i === node.table.body.length) return "#cbd5e1";
        return "#e2e8f0";
      },
      paddingLeft: () => 4,
      paddingRight: () => 4,
      paddingTop: () => 3.5,
      paddingBottom: () => 3.5,
      fillColor: (rowIndex: number, node: any) => {
        if (rowIndex < (node.table.headerRows || 1)) return "#eaf0f8";
        return rowIndex % 2 === 1 ? "#ffffff" : "#fcfdfe";
      },
    },
    // PAMS Employee Listing – tight rows
    elListingTable: {
      hLineWidth: (i: number, node: any) => {
        if (i === 0) return 0.75;
        if (i === (node.table.headerRows || 1)) return 1.2;
        if (i === node.table.body.length) return 0.75;
        return 0.3;
      },
      vLineWidth: () => 0,
      hLineColor: (i: number, node: any) => (i === (node.table.headerRows || 1) ? "#00378c" : "#e2e8f0"),
      paddingLeft: () => 3,
      paddingRight: () => 3,
      paddingTop: () => 0.4,
      paddingBottom: () => 0.4,
      fillColor: (rowIndex: number, node: any) => (rowIndex < (node.table.headerRows || 1) ? "#eaf0f8" : null),
    },
    noBorders: {
      hLineWidth: () => 0,
      vLineWidth: () => 0,
      paddingLeft: () => 4,
      paddingRight: () => 4,
      paddingTop: () => 2.5,
      paddingBottom: () => 2.5,
    },
    twoColFlush: {
      hLineWidth: () => 0,
      vLineWidth: () => 0,
      paddingLeft: (i: number) => (i === 0 ? 0 : 6),
      paddingRight: (i: number, node: any) => (i === node.table.widths.length - 1 ? 0 : 6),
      paddingTop: () => 2.5,
      paddingBottom: () => 2.5,
    },

    piTwoBoxLayout: {
      hLineWidth: (i: number, node: any) => (i === 0 || i === 1 || i === node.table.body.length ? 0.75 : 0),
      vLineWidth: (i: number, node: any) => (i === 0 || i === 2 ? 0.75 : 0),
      hLineColor: () => "#cbd5e1",
      vLineColor: () => "#cbd5e1",
      paddingLeft: () => 0,
      paddingRight: (i: number, node: any) => (i === 0 ? 12 : 0),
      paddingTop: () => 0,
      paddingBottom: () => 0,
    },
    kvBox: {
      hLineWidth: (i: number, node: any) => (i === 0 || i === 1 || i === node.table.body.length ? 0.75 : 0),
      vLineWidth: (i: number, node: any) => (i === 0 || i === node.table.widths.length ? 0.75 : 0),
      hLineColor: () => "#cbd5e1",
      vLineColor: () => "#cbd5e1",
      paddingLeft: () => 6,
      paddingRight: () => 4,
      paddingTop: () => 2.5,
      paddingBottom: () => 2.5,
      fillColor: (rowIndex: number) => (rowIndex === 0 ? "#eaf0f8" : null),
    },
    titleLine: {
      hLineWidth: (i: number) => (i === 0 ? 0.75 : 0),
      vLineWidth: () => 0,
      hLineColor: () => "#cbd5e1",
      paddingLeft: () => 0,
      paddingRight: () => 0,
      paddingTop: () => 6,
      paddingBottom: () => 0,
    },

    blueLine: {
      hLineWidth: (i: number) => (i === 0 ? 1.3 : 0),
      vLineWidth: () => 0,
      hLineColor: () => "#539bf2",
      paddingLeft: () => 0,
      paddingRight: () => 0,
      paddingTop: () => 4,
      paddingBottom: () => 0,
    },

    poTermsBox: {
      hLineWidth: () => 0.75,
      vLineWidth: () => 0.75,
      hLineColor: () => "#4a6fa5",
      vLineColor: () => "#4a6fa5",
      paddingLeft: (_i: number, node: any) => (node.table.widths.length >= 10 ? 2 : 6),
      paddingRight: (_i: number, node: any) => (node.table.widths.length >= 10 ? 2 : 6),
      paddingTop: () => 3,
      paddingBottom: () => 3,
      fillColor: (rowIndex: number) => (rowIndex === 0 ? "#eaf0f8" : null),
    },

    poKvBox: {
      hLineWidth: (i: number, node: any) => (i === 0 || i === 1 || i === node.table.body.length ? 0.75 : 0),
      vLineWidth: (i: number, node: any) => (i === 0 || i === node.table.widths.length ? 0.75 : 0),
      hLineColor: () => "#cbd5e1",
      vLineColor: () => "#cbd5e1",
      paddingLeft: () => 6,
      paddingRight: () => 4,
      paddingTop: () => 1,
      paddingBottom: () => 1,
      fillColor: (rowIndex: number) => (rowIndex === 0 ? "#eaf0f8" : null),
    },

    poTermsBoxTight: {
      hLineWidth: () => 0.75,
      vLineWidth: () => 0.75,
      hLineColor: () => "#4a6fa5",
      vLineColor: () => "#4a6fa5",
      paddingLeft: () => 6,
      paddingRight: () => 6,
      paddingTop: () => 1,
      paddingBottom: () => 1,
      fillColor: (rowIndex: number) => (rowIndex === 0 ? "#eaf0f8" : null),
    },

    poKvBoxTight: {
      hLineWidth: (i: number, node: any) => (i === 0 || i === 1 || i === node.table.body.length ? 0.75 : 0),
      vLineWidth: (i: number, node: any) => (i === 0 || i === node.table.widths.length ? 0.75 : 0),
      hLineColor: () => "#cbd5e1",
      vLineColor: () => "#cbd5e1",
      paddingLeft: () => 6,
      paddingRight: () => 4,
      paddingTop: () => 0.5,
      paddingBottom: () => 0.5,
      fillColor: (rowIndex: number) => (rowIndex === 0 ? "#eaf0f8" : null),
    },

  };
  return new Promise<Blob>((resolve, reject) => {
    try {
      const createPdf = (pdfMake as any).createPdf(definition, tableLayouts, fonts, vfs);
      createPdf.getBlob(resolve);
    }
    catch (error) { reject(error); }
  });
}

export async function downloadPurchaseExcel(report: PurchaseReportDocument, identity: ReportIdentity) {
  const XLSX = await import("xlsx-js-style");
  const { doc } = prepareReportHtml(report.html, window, { stripChrome: report.stripChrome });
  const workbook = XLSX.utils.book_new();

  const thin = (rgb: string) => ({ style: "thin", color: { rgb } });
  const styles = {
    title: { font: { name: "Inter", sz: 14, bold: true, color: { rgb: "00378C" } }, alignment: { vertical: "center" } },
    groupTitle: { font: { name: "Inter", sz: 11, bold: true, color: { rgb: "00378C" } }, fill: { fgColor: { rgb: "EAF0F8" } }, alignment: { vertical: "center" } },
    label: { font: { name: "Inter", sz: 10, bold: true, color: { rgb: "374151" } }, fill: { fgColor: { rgb: "F1F5F9" } } },
    header: { font: { name: "Inter", sz: 10, bold: true, color: { rgb: "FFFFFF" } }, fill: { fgColor: { rgb: "00378C" } }, alignment: { horizontal: "center", vertical: "center", wrapText: true } },
    body: { font: { name: "Inter", sz: 10, color: { rgb: "1A1A2E" } }, alignment: { vertical: "center" } },
    number: { font: { name: "Inter", sz: 10, color: { rgb: "1A1A2E" } }, alignment: { horizontal: "right", vertical: "center" }, numFmt: "#,##0.00;[Red]-#,##0.00" },
    subtotal: { font: { name: "Inter", sz: 10, bold: true, color: { rgb: "00378C" } }, fill: { fgColor: { rgb: "F1F5F9" } }, alignment: { vertical: "center" }, border: { top: thin("94A3B8"), bottom: thin("94A3B8") } },
    subtotalNumber: { font: { name: "Inter", sz: 10, bold: true, color: { rgb: "00378C" } }, fill: { fgColor: { rgb: "F1F5F9" } }, alignment: { horizontal: "right", vertical: "center" }, numFmt: "#,##0.00;[Red]-#,##0.00", border: { top: thin("94A3B8"), bottom: thin("94A3B8") } },
    grandTotal: { font: { name: "Inter", sz: 11, bold: true, color: { rgb: "00378C" } }, fill: { fgColor: { rgb: "E2E8F0" } }, alignment: { vertical: "center" }, border: { top: { style: "medium", color: { rgb: "00378C" } }, bottom: { style: "double", color: { rgb: "00378C" } } } },
    grandTotalNumber: { font: { name: "Inter", sz: 11, bold: true, color: { rgb: "00378C" } }, fill: { fgColor: { rgb: "E2E8F0" } }, alignment: { horizontal: "right", vertical: "center" }, numFmt: "#,##0.00;[Red]-#,##0.00", border: { top: { style: "medium", color: { rgb: "00378C" } }, bottom: { style: "double", color: { rgb: "00378C" } } } },
  };

  // Sections: Detail report → one per ".po-group"; Summary report → the single data table
  type Section = { title?: string; table: HTMLTableElement };
  const groups = Array.from(doc.querySelectorAll(".po-group"));
  const sections: Section[] = groups.length
    ? groups.flatMap((group) => {
      const table = group.querySelector<HTMLTableElement>("table:not(.group-header-banner)");
      if (!table) return [];
      return [{ title: group.querySelector(".group-header-banner")?.textContent?.trim(), table }];
    })
    : Array.from(doc.querySelectorAll<HTMLTableElement>("table.data-table")).map((table) => ({ table }));
  const totals = Array.from(doc.querySelectorAll<HTMLTableElement>("table.grand-total-table"));

  const columnCount = Math.max(
    2,
    ...sections.map(({ table }) =>
      Math.max(1, ...Array.from(table.rows).map((row) => Array.from(row.cells).reduce((sum, cell) => sum + cell.colSpan, 0))),
    ),
  );
  const lastCol = columnCount - 1;

  const sheetData: any[][] = [];
  const merges: any[] = [];
  const rowTypes: string[] = [];

  sheetData.push([identity.title]);
  merges.push({ s: { r: 0, c: 0 }, e: { r: 0, c: lastCol } });
  rowTypes.push("title");
  sheetData.push([]);
  rowTypes.push("blank");

  sections.forEach(({ title, table }) => {
    if (title) {
      const curR = sheetData.length;
      sheetData.push([title]);
      merges.push({ s: { r: curR, c: 0 }, e: { r: curR, c: lastCol } });
      rowTypes.push("groupTitle");
    }

    Array.from(table.rows).forEach((row, rIdx) => {
      const isHead = row.parentElement?.tagName === "THEAD" || (rIdx === 0 && !!row.querySelector("th"));
      const isSub = row.classList.contains("subtotal-row");

      const curR = sheetData.length;
      const rowValues: any[] = [];
      let c = 0;

      Array.from(row.cells).forEach((cell) => {
        const colSpan = cell.colSpan || 1;
        const text = cell.textContent?.trim() || "";
        rowValues[c] = NUMBER_PATTERN.test(text) && !isHead ? Number(text.replace(/,/g, "")) : text;
        if (colSpan > 1) merges.push({ s: { r: curR, c }, e: { r: curR, c: c + colSpan - 1 } });
        c += colSpan;
      });

      sheetData.push(rowValues);
      rowTypes.push(isHead ? "header" : isSub ? "subtotal" : "data");
    });

    sheetData.push([]);
    rowTypes.push("blank");
  });

  // Grand totals: label in column A, value in column B
  totals.forEach((table) => {
    Array.from(table.rows).forEach((row) => {
      const [label = "", value = ""] = Array.from(row.cells).map((cell) => cell.textContent?.trim() || "");
      sheetData.push([label, NUMBER_PATTERN.test(value) ? Number(value.replace(/,/g, "")) : value]);
      rowTypes.push("grandTotal");
    });
  });

  const sheet = XLSX.utils.aoa_to_sheet(sheetData);
  sheet["!merges"] = merges;

  const range = XLSX.utils.decode_range(sheet["!ref"] || "A1:A1");
  const widths: number[] = Array(range.e.c + 1).fill(12);

  for (let r = 0; r <= range.e.r; r++) {
    const rType = rowTypes[r] || "data";
    for (let c = 0; c <= range.e.c; c++) {
      const cell = sheet[XLSX.utils.encode_cell({ r, c })];
      if (!cell) continue;

      const valStr = String(cell.v ?? "");
      // Title / group banner text spans merged columns, so it shouldn't widen column A
      if (rType !== "title" && rType !== "groupTitle") widths[c] = Math.max(widths[c], Math.min(45, valStr.length + 3));

      const isNum = typeof cell.v === "number" || (NUMBER_PATTERN.test(valStr) && rType !== "header");

      if (rType === "title") cell.s = styles.title;
      else if (rType === "groupTitle") cell.s = styles.groupTitle;
      else if (rType === "header") cell.s = styles.header;
      else if (rType === "subtotal") cell.s = isNum ? styles.subtotalNumber : styles.subtotal;
      else if (rType === "grandTotal") cell.s = isNum ? styles.grandTotalNumber : styles.grandTotal;
      else if (isNum) cell.s = styles.number;
      else cell.s = styles.body;
    }
  }

  sheet["!cols"] = widths.map((w) => ({ wch: w }));
  XLSX.utils.book_append_sheet(workbook, sheet, reportFilename(report.filename || identity.title).slice(0, 31));

  // Summary sheet
  const summaryRows = [
    [identity.title],
    ["Company", identity.company],
    ["Generated by", identity.user],
    ["Generated at", identity.generatedAt],
    [],
    ["Report sections", sections.length],
  ];
  const summary = XLSX.utils.aoa_to_sheet(summaryRows);
  summary["!cols"] = [{ wch: 24 }, { wch: 70 }];
  summary["!rows"] = [{ hpt: 24 }, { hpt: 20 }, { hpt: 20 }, { hpt: 20 }, { hpt: 8 }, { hpt: 20 }];
  summary["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 1 } }];
  summary["A1"].s = styles.title;
  for (const row of [1, 2, 3]) {
    summary[`A${row + 1}`].s = styles.label;
    summary[`B${row + 1}`].s = styles.body;
  }
  summary["A6"].s = styles.label;
  summary["B6"].s = styles.body;
  XLSX.utils.book_append_sheet(workbook, summary, "Report summary");

  XLSX.writeFile(workbook, `${reportFilename(report.filename || identity.title)}.xlsx`, { bookType: "xlsx" });
}