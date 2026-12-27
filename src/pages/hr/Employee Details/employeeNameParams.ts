/* ─────────────────────────────────────────────────────────────
   Employee Master → Employee Details hand-off.

   - splitFullName: "Abdullah Al Fulaiti" → first "Abdullah", last "Al Fulaiti".
     Arabic particles (Al, bin, bint, ibn, Abu, Abdul...) stay glued to the word they
     belong to, so long Omani names don't get chopped in the wrong place.
   - The split name + scanned gender travel to the Details tab as URL params
     (first_name / middle_name / last_name / gender). Details reads them once, then removes them.
   ───────────────────────────────────────────────────────────── */

export type NameParts = { first: string; middle: string; last: string };

/** Can start a first name and join the next word: "Abdul Rahman", "Abu Bakr", "Umm Kulthum". */
const LEADING_PREFIXES = new Set(["abd", "abdul", "abdel", "abdal", "abdu", "abu", "abou", "umm"]);

/** Join the NEXT word anywhere after the first word: "Al Fulaiti", "bin Said", "De Souza". */
const PREFIXES = new Set([
  ...LEADING_PREFIXES,
  // Arabic
  "al", "el", "bin", "bint", "binti", "ibn", "bani", "ould",
  // Portuguese / Goan / European surnames
  "de", "da", "di", "dos", "das", "del", "della", "du", "van", "von",
]);

/** Glue the previous and next word into one: "Zia ur Rahman", "Inam ul Haq", "Shams uz Zaman". */
const INFIXES = new Set(["ul", "ud", "ur", "us", "uz"]);

/** Attach to the PREVIOUS word: "Habib Ullah", "Nasir Uddin". */
const SUFFIXES = new Set(["ullah", "allah", "uddin", "ud-din", "uddeen", "eddin", "eddine"]);

const key = (w: string) => w.toLowerCase().replace(/\.$/, "");

/**
 * 1 part  → first
 * 2 parts → first + last
 * 3+      → first + middle (everything in between) + last
 *
 *   "Ninad Ramesh Muranjan"                  → Ninad | Ramesh | Muranjan
 *   "Abdullah Al Fulaiti"                    → Abdullah | — | Al Fulaiti
 *   "Mohammed bin Salim bin Rashid Al Harthi"→ Mohammed | bin Salim bin Rashid | Al Harthi
 *   "Abdul Rahman Said Al Balushi"           → Abdul Rahman | Said | Al Balushi
 *   "Ryan De Souza"                          → Ryan | — | De Souza
 */
export function splitFullName(fullName: string | null | undefined): NameParts {
  const words = String(fullName ?? "").trim().split(/\s+/).filter(Boolean);
  const units: string[][] = [];
  let pending: string[] = [];
  let glue = false;

  words.forEach((w, i) => {
    const k = key(w);
    const hasNext = i < words.length - 1;
    const hasUnit = units.length > 0;

    if (glue) {
      units[units.length - 1].push(w);
      glue = false;
      return;
    }
    if (hasUnit && !pending.length && hasNext && INFIXES.has(k)) {
      units[units.length - 1].push(w);
      glue = true;
      return;
    }
    if (hasUnit && !pending.length && SUFFIXES.has(k)) {
      units[units.length - 1].push(w);
      return;
    }
    const startsName = !hasUnit && !pending.length;
    if (hasNext && (startsName ? LEADING_PREFIXES : PREFIXES).has(k)) {
      pending.push(w);
      return;
    }
    units.push([...pending, w]);
    pending = [];
  });

  const parts = units.map((u) => u.join(" "));
  if (parts.length <= 1) return { first: parts[0] ?? "", middle: "", last: "" };
  return {
    first: parts[0],
    middle: parts.slice(1, -1).join(" "),
    last: parts[parts.length - 1],
  };
}

/** Reads gender / sex off a scan result (MRZ "M"/"F", Aadhaar "MALE"/"FEMALE"/Hindi). */
export function normalizeGender(src: unknown): "M" | "F" | undefined {
  if (!src || typeof src !== "object") return undefined;
  const s = src as Record<string, unknown>;
  const raw = String(s.gender ?? s.sex ?? "").trim().toUpperCase();
  if (["M", "MALE", "पुरुष"].includes(raw)) return "M";
  if (["F", "FEMALE", "महिला", "स्त्री"].includes(raw)) return "F";
  return undefined;
}

/* ── URL params ─────────────────────────────────────────────── */

export const EMP_PARAMS = {
  first: "first_name",
  middle: "middle_name",
  last: "last_name",
  gender: "gender",
} as const;

/**
 * name: string → split and write first/middle/last
 * name: null   → remove the name params
 * name: undefined → leave them as they are
 */
export function writeEmployeeParams(
  params: URLSearchParams,
  data: { name?: string | null; gender?: string },
): URLSearchParams {
  const next = new URLSearchParams(params);
  if (data.name !== undefined) {
    const p = splitFullName(data.name);
    if (p.first) {
      next.set(EMP_PARAMS.first, p.first);
      next.set(EMP_PARAMS.middle, p.middle);
      next.set(EMP_PARAMS.last, p.last);
    } else {
      next.delete(EMP_PARAMS.first);
      next.delete(EMP_PARAMS.middle);
      next.delete(EMP_PARAMS.last);
    }
  }
  if (data.gender) next.set(EMP_PARAMS.gender, data.gender);
  return next;
}

export function readEmployeeParams(
  params: URLSearchParams,
): { name?: NameParts; gender?: string } | null {
  const hasName = params.has(EMP_PARAMS.first);
  const gender = params.get(EMP_PARAMS.gender) || undefined;
  if (!hasName && !gender) return null;
  return {
    name: hasName
      ? {
          first: params.get(EMP_PARAMS.first) ?? "",
          middle: params.get(EMP_PARAMS.middle) ?? "",
          last: params.get(EMP_PARAMS.last) ?? "",
        }
      : undefined,
    gender,
  };
}

export function clearEmployeeParams(params: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(params);
  Object.values(EMP_PARAMS).forEach((k) => next.delete(k));
  return next;
}