/**
 * Parses raw Tesseract text from Indian ID cards: Aadhaar, PAN, Driving Licence, Voter ID (EPIC).
 * Passports are only *detected* here; their data comes from the MRZ reader.
 *
 * Pure functions, no DOM, so this can be unit-tested in Node.
 *
 * Design notes (from running Tesseract on real card photos):
 *  - Header lines are unreliable ("Government of India" is often lost on Aadhaar, "GOVT. OF INDIA"
 *    can come out as the LAST line on PAN), so detection is driven by ID-number patterns with
 *    checksums first, keywords second.
 *  - Labels get mangled ("DL No" -> "Di No", "DOI" -> "DO!"), and in sparse mode a label and its
 *    value can land on different lines, so every field has a label path AND a positional fallback.
 */

export type DocType = "aadhaar" | "pan" | "driving_licence" | "voter_id" | "passport" | "unknown";

export type ParsedDocument = {
  docType: DocType;
  name?: string;
  /** Father / husband name where the card prints one (PAN, DL, Voter ID). */
  relationName?: string;
  /** YYYY-MM-DD */
  dob?: string;
  /** True when the card only printed "Year of Birth" (dob is then YYYY-01-01). */
  dobYearOnly?: boolean;
  /** Compact form: Aadhaar 12 digits, PAN 10 chars, DL 15 chars, EPIC 10 chars. */
  idNumber?: string;
  /** true = checksum/format verified, false = matched but failed checksum, undefined = no check available. */
  idVerified?: boolean;
  /** YYYY-MM-DD (DL validity) */
  validTo?: string;
  /** ISO-3166 alpha-3, "IND" for all Indian-issued cards. */
  nationalityIso3?: string;
  /** Number of useful fields found; used to compare OCR passes. */
  score: number;
};

export const DOC_LABEL: Record<DocType, string> = {
  aadhaar: "Aadhaar",
  pan: "PAN Card",
  driving_licence: "Driving Licence",
  voter_id: "Voter ID",
  passport: "Passport",
  unknown: "Document",
};

/* ───────────────────────── text utils ───────────────────────── */

const toLines = (text: string) =>
  text.split(/\r?\n/).map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);

/** OCR look-alikes -> digits. Only call this on tokens that are supposed to be numeric. */
const LETTER_TO_DIGIT: Record<string, string> = {
  O: "0", Q: "0", D: "0", U: "0", I: "1", L: "1", "|": "1", "!": "1", T: "1", Z: "2", S: "5", B: "8", G: "6",
};
/** Digits -> letters, for positions that must be alphabetic (PAN, EPIC). */
const DIGIT_TO_LETTER: Record<string, string> = { "0": "O", "1": "I", "2": "Z", "5": "S", "8": "B", "6": "G" };

const asDigits = (s: string) =>
  s.toUpperCase().split("").map((c) => (/\d/.test(c) ? c : LETTER_TO_DIGIT[c] ?? c)).join("");
const asLetters = (s: string) =>
  s.toUpperCase().split("").map((c) => (/[A-Z]/.test(c) ? c : DIGIT_TO_LETTER[c] ?? c)).join("");

/** Fix O/I/l next to digits or date separators so "O5-06-197O" parses. */
const normalizeNumericNoise = (line: string) =>
  line
    .replace(/(?<=[\d/\-.])[Oo]|[Oo](?=[\d/\-.]?\d)/g, "0")
    .replace(/(?<=[\d/\-.])[Il|]|[Il|](?=[\d/\-.]?\d)/g, "1");

/* ───────────────────────── dates ───────────────────────── */

const DATE_RE = /(?<!\d)([0-3]?\d)\s?[/\-.]\s?([01]?\d)\s?[/\-.]\s?((?:19|20)\d{2})(?!\d)/g;

const toIsoDate = (d: number, m: number, y: number): string | undefined => {
  const maxYear = new Date().getFullYear() + 40;
  if (y < 1900 || y > maxYear || m < 1 || m > 12 || d < 1) return undefined;
  const dim = new Date(y, m, 0).getDate();
  if (d > dim) return undefined;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
};

/** All valid DD/MM/YYYY (or DD-MM-YYYY, DD.MM.YYYY) dates in a line, as YYYY-MM-DD. */
const datesIn = (line: string): string[] => {
  const out: string[] = [];
  for (const m of normalizeNumericNoise(line).matchAll(DATE_RE)) {
    const iso = toIsoDate(+m[1], +m[2], +m[3]);
    if (iso) out.push(iso);
  }
  return out;
};

const allDates = (lines: string[]) => lines.flatMap(datesIn);

const DOB_LABEL = /\bD\s?\.?\s?O\s?\.?\s?B\b|BIRTH|जन्म/i;
const YOB_LABEL = /YEAR\s*OF\s*BIRTH|\bYOB\b/i;

/** DOB from a "DOB"/"Date of Birth" label (value on the same line or the next). */
const findLabeledDob = (lines: string[]): Pick<ParsedDocument, "dob" | "dobYearOnly"> => {
  for (let i = 0; i < lines.length; i++) {
    if (YOB_LABEL.test(lines[i])) {
      const y = normalizeNumericNoise(lines[i]).match(/(?<!\d)((?:19|20)\d{2})(?!\d)/);
      if (y) return { dob: `${y[1]}-01-01`, dobYearOnly: true };
    }
    if (!DOB_LABEL.test(lines[i])) continue;
    // Only look at the text after the label so "DOI 15-09-2021 DOB 05-06-1970" picks the right date.
    const after = lines[i].slice(lines[i].search(DOB_LABEL));
    const d = datesIn(after)[0] ?? (lines[i + 1] ? datesIn(lines[i + 1])[0] : undefined);
    if (d) return { dob: d };
  }
  return {};
};

/* ───────────────────────── names ───────────────────────── */

const STOP_WORDS = new Set(
  (
    "GOVERNMENT GOVT INDIA INCOME TAX DEPARTMENT PERMANENT ACCOUNT NUMBER SIGNATURE MALE FEMALE " +
    "DOB DATE BIRTH YEAR UNION STATE MOTOR DRIVING LICENCE LICENSE AUTHORISATION AUTHORIZATION " +
    "VEHICLES VEHICLE CLASS VALID TILL UPTO VALIDITY ISSUE ISSUED ADDRESS ADD FATHER FATHERS HUSBAND " +
    "MOTHER NAME ELECTION COMMISSION IDENTITY CARD ELECTOR ELECTORS AADHAAR AADHAR VID ENROLMENT " +
    "REPUBLIC PASSPORT FORM RULE PIN HOLDER THUMB IMPRESSION COV DOI MCWG LMV TRANSPORT NT TR BG " +
    "OF THE SEX GENDER AGE TO AND THROUGHOUT FOLLOWING AUTHORITY DIST TALUKA PO VTC"
  ).split(" "),
);

const cleanName = (s: string) =>
  s.replace(/[^A-Za-z.\s]/g, " ").replace(/\s+/g, " ").replace(/^[.\s]+|[.\s]+$/g, "").trim();

/**
 * Does this OCR line look like a person's name?
 * Rejects Hindi/Marathi lines read as Latin junk ("sietex fart", "S wawste"), labels, and headers.
 */
const isNameLike = (raw: string, minWords = 2): boolean => {
  const nonSpace = raw.replace(/\s/g, "");
  if (!nonSpace) return false;
  const letters = (raw.match(/[A-Za-z]/g) ?? []).length;
  if (letters < 4 || letters / nonSpace.length < 0.85) return false;
  const words = cleanName(raw).split(" ").filter(Boolean);
  if (words.length < minWords || words.length > 5) return false;
  return words.every((w) => {
    const bare = w.replace(/\./g, "");
    if (!/^[A-Z]/.test(bare)) return false; // names are Title Case or UPPER CASE
    if (STOP_WORDS.has(bare.toUpperCase())) return false;
    if (bare.length >= 3 && !/[AEIOUY]/i.test(bare)) return false; // "WKRT" style junk
    return true; // single letters allowed: initials like "MOHAN KUMAR R" / "K. RAJESH"
  }) && words.some((w) => w.replace(/\./g, "").length >= 3);
};

const RELATION_RE =
  /\b[SDW]\s*\/\s*[SDW]\s*\/?\s*[SDW]?\b|\bSDW\b|\bSON\s*\/?\s*(?:DAUGHTER|WIFE)|\b[SDW]\s*\/\s*O\b|\bSON OF\b|\bWIFE OF\b|FATHER|HUSBAND|GUARDIAN/i;

/** Value after a label on the same line ("Name : SANTOSH KALE"), or the next name-like line. */
const valueAfterLabel = (lines: string[], i: number, label: RegExp, minWords = 1): string | undefined => {
  const m = lines[i].match(label);
  if (!m) return undefined;
  let rest = lines[i].slice((m.index ?? 0) + m[0].length).replace(/^[\s:;.\-=_]+/, "");
  rest = rest.split(RELATION_RE)[0]; // "SANTOSH KALE S/D/W of: X" -> "SANTOSH KALE"
  if (isNameLike(rest, minWords)) return cleanName(rest);
  const next = lines[i + 1];
  if (!rest.trim() && next && !RELATION_RE.test(next) && isNameLike(next, minWords)) return cleanName(next);
  return undefined;
};

/** "Name", "Elector's Name", "नाम / Name", but not "Father's Name". */
const NAME_LABEL = /(?:ELECTOR'?S\s*)?\bNAME\b/i;
const findLabeledName = (lines: string[]): string | undefined => {
  for (let i = 0; i < lines.length; i++) {
    if (!NAME_LABEL.test(lines[i]) || /FATHER|HUSBAND|MOTHER|GUARDIAN/i.test(lines[i])) continue;
    const v = valueAfterLabel(lines, i, NAME_LABEL);
    if (v) return v;
  }
  return undefined;
};

const findRelationName = (lines: string[]): string | undefined => {
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(RELATION_RE);
    if (!m) continue;
    const rest = lines[i]
      .slice((m.index ?? 0) + m[0].length)
      .replace(/^\s*(?:'?S\b)?\s*(?:NAME\b)?\s*(?:OF\b)?\s*[:;.\-]*\s*/i, "");
    if (isNameLike(rest, 1)) return cleanName(rest);
    if (lines[i + 1] && isNameLike(lines[i + 1], 1)) return cleanName(lines[i + 1]);
  }
  return undefined;
};

/** Nearest name-like line above line `idx` (within `window` lines). */
const nameAbove = (lines: string[], idx: number, window = 3): string | undefined => {
  for (let i = idx - 1; i >= Math.max(0, idx - window); i--) {
    if (isNameLike(lines[i])) return cleanName(lines[i]);
  }
  return undefined;
};

/* ───────────────────────── ID numbers ───────────────────────── */

// Verhoeff tables (Aadhaar check digit)
const V_D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2, 3, 4, 0, 6, 7, 8, 9, 5], [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7], [4, 0, 1, 2, 3, 9, 5, 6, 7, 8], [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2], [7, 6, 5, 9, 8, 2, 1, 0, 4, 3], [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];
const V_P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 5, 7, 6, 2, 8, 3, 0, 9, 4], [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7], [9, 4, 5, 3, 1, 2, 6, 8, 7, 0], [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5], [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];
export const verhoeffValid = (num: string): boolean => {
  let c = 0;
  const digits = num.split("").reverse().map(Number);
  for (let i = 0; i < digits.length; i++) c = V_D[c][V_P[i % 8][digits[i]]];
  return c === 0;
};

type IdHit = { id: string; verified?: boolean };

/** 12-digit Aadhaar (first digit 2-9, Verhoeff), skipping the 16-digit VID. Also handles masked "XXXX XXXX 1234". */
const findAadhaarNumber = (lines: string[]): IdHit | undefined => {
  let fallback: IdHit | undefined;
  for (const raw of lines) {
    if (/\bVID\b|VIRTUAL/i.test(raw)) continue;
    const line = normalizeNumericNoise(raw).replace(/\d{4}\s?\d{4}\s?\d{4}\s?\d{4}/g, " "); // drop VIDs
    const masked = line.match(/[X×*]{4}\s?[X×*]{4}\s?(\d{4})(?!\d)/i);
    if (masked) return { id: `XXXXXXXX${masked[1]}` };
    for (const m of line.matchAll(/(?<![\d/\-.])([2-9]\d{3})\s?(\d{4})\s?(\d{4})(?![\d/\-.])/g)) {
      const id = m[1] + m[2] + m[3];
      if (verhoeffValid(id)) return { id, verified: true };
      fallback ??= { id, verified: false };
    }
  }
  return fallback;
};

const PAN_ENTITY = "ABCFGHLJPT"; // 4th char: P = individual
/** PAN: AAAAA9999A with position-aware OCR correction. */
const findPan = (text: string): IdHit | undefined => {
  for (const m of text.toUpperCase().matchAll(/(?<![A-Z0-9])([A-Z0-9]{5})\s?([A-Z0-9|!]{4})\s?([A-Z0-9])(?![A-Z0-9])/g)) {
    const pan = asLetters(m[1]) + asDigits(m[2]) + asLetters(m[3]);
    if (/^[A-Z]{3}[A-Z][A-Z]\d{4}[A-Z]$/.test(pan) && PAN_ENTITY.includes(pan[3])) return { id: pan, verified: true };
  }
  return undefined;
};

const STATE_CODES = new Set(
  "AN AP AR AS BR CH CG DD DL DN GA GJ HP HR JH JK KA KL LA LD MH ML MN MP MZ NL OD OR PB PY RJ SK TN TR TS UK UA UP WB".split(" "),
);

/** Driving licence: SS RR YYYY NNNNNNN (15 chars), e.g. "MH14 20210029219". Falls back to the value after "DL No". */
const findDlNumber = (lines: string[]): IdHit | undefined => {
  const text = lines.join("\n").toUpperCase();
  for (const m of text.matchAll(
    /(?<![A-Z0-9])([A-Z]{2})[\s\-]?([0-9OIL]{2})[\s\-/]?((?:19|20)[0-9OIL]{2})[\s\-/]?([0-9OIL]{7})(?![0-9])/g,
  )) {
    if (!STATE_CODES.has(m[1])) continue;
    return { id: m[1] + asDigits(m[2]) + m[3].slice(0, 2) + asDigits(m[3].slice(2)) + asDigits(m[4]), verified: true };
  }
  // Older / non-standard formats: take what follows the label.
  for (const raw of lines) {
    const m = raw.toUpperCase().match(/\b(?:D[LI1]|LICEN[CS]E)\s*\.?\s*N[O0]\.?\s*[:.\-]?\s*([A-Z]{2}[\sA-Z0-9\-/]{6,20})/);
    if (!m) continue;
    const v = m[1].split(/\s+(?:DO|DATE|VALID|ISSUE)/)[0].replace(/[\s\-/]/g, "");
    if (v.length >= 8 && STATE_CODES.has(v.slice(0, 2))) return { id: v, verified: false };
  }
  return undefined;
};

/** Voter ID / EPIC: AAA9999999 */
const findEpic = (text: string): IdHit | undefined => {
  for (const m of text.toUpperCase().matchAll(/(?<![A-Z0-9])([A-Z0-9]{3})\s?([0-9OILSBZ]{7})(?![A-Z0-9])/g)) {
    const epic = asLetters(m[1]) + asDigits(m[2]);
    if (/^[A-Z]{3}\d{7}$/.test(epic)) return { id: epic, verified: true };
  }
  return undefined;
};

/* ───────────────────────── per-document parsers ───────────────────────── */

const parseAadhaar = (lines: string[]): Partial<ParsedDocument> => {
  const num = findAadhaarNumber(lines);
  const dobPart = findLabeledDob(lines);
  // Name sits directly above the DOB line (English line under the Devanagari one).
  const anchor = lines.findIndex((l) => DOB_LABEL.test(l) || YOB_LABEL.test(l));
  const genderIdx = lines.findIndex((l) => /\b(?:FE)?MALE\b|TRANSGENDER/i.test(l));
  const name =
    (anchor >= 0 ? nameAbove(lines, anchor) : undefined) ??
    (genderIdx >= 0 ? nameAbove(lines, genderIdx, 4) : undefined) ??
    findLabeledName(lines);
  return { name, ...dobPart, idNumber: num?.id, idVerified: num?.verified };
};

const parsePan = (lines: string[], text: string): Partial<ParsedDocument> => {
  const pan = findPan(text);
  let name: string | undefined;
  let relationName: string | undefined;

  // New PAN layout: "Name" / "Father's Name" labels with values on the next line.
  name = findLabeledName(lines);
  relationName = findRelationName(lines);

  // Old layout: NAME, FATHER'S NAME, DOB stacked with no labels.
  const dobIdx = lines.findIndex((l) => datesIn(l).length > 0);
  if (!name && dobIdx > 0) {
    const cands: string[] = [];
    for (let i = Math.max(0, dobIdx - 3); i < dobIdx; i++) if (isNameLike(lines[i])) cands.push(cleanName(lines[i]));
    if (cands.length >= 2) {
      name = cands[cands.length - 2];
      relationName ??= cands[cands.length - 1];
    } else if (cands.length === 1) {
      name = cands[0];
    }
  }
  // Last resort: first name-like line anywhere (PAN has very little other text).
  name ??= lines.filter((l) => isNameLike(l)).map(cleanName)[0];

  const labeled = findLabeledDob(lines);
  const dob = labeled.dob ?? (dobIdx >= 0 ? datesIn(lines[dobIdx])[0] : undefined);
  return { name, relationName, dob, idNumber: pan?.id, idVerified: pan?.verified };
};

const parseDrivingLicence = (lines: string[]): Partial<ParsedDocument> => {
  const dl = findDlNumber(lines);
  const relationIdx = lines.findIndex((l) => RELATION_RE.test(l));
  const name =
    findLabeledName(lines) ??
    // Sparse OCR often drops the "Name :" label: the name is the line right above "S/D/W of".
    (relationIdx > 0 ? nameAbove(lines, relationIdx, 2) : undefined);

  const { dob } = findLabeledDob(lines);
  let validTo: string | undefined;
  for (let i = 0; i < lines.length && !validTo; i++) {
    if (/VALID|\((?:NT|TR)\)/i.test(lines[i])) validTo = datesIn(lines[i]).sort().pop() ?? (lines[i + 1] ? datesIn(lines[i + 1])[0] : undefined);
  }
  if (!validTo) {
    const latest = allDates(lines).sort().pop();
    if (latest && latest > new Date().toISOString().slice(0, 10)) validTo = latest;
  }
  return { name, relationName: findRelationName(lines), dob, validTo, idNumber: dl?.id, idVerified: dl?.verified };
};

const parseVoterId = (lines: string[], text: string): Partial<ParsedDocument> => {
  const epic = findEpic(text);
  return {
    name: findLabeledName(lines),
    relationName: findRelationName(lines),
    ...findLabeledDob(lines),
    idNumber: epic?.id,
    idVerified: epic?.verified,
  };
};

/* ───────────────────────── detection ───────────────────────── */

const detect = (lines: string[], text: string): DocType => {
  const T = text.toUpperCase();
  const aadhaar = findAadhaarNumber(lines);
  const scores: Record<Exclude<DocType, "unknown">, number> = {
    passport:
      (/P[<K«]\s?[A-Z]{3}[A-Z<]{5,}/.test(T) && /<{3,}/.test(T) ? 6 : 0) + (/PASSPORT/.test(T) ? 3 : 0),
    aadhaar:
      (aadhaar?.verified ? 6 : aadhaar ? 2 : 0) +
      (/AADHA+R|UIDAI|ENROL+MENT|आधार/.test(T) ? 3 : 0) +
      (/\bVID\b/.test(T) ? 2 : 0) +
      (/\b(?:FE)?MALE\b/.test(T) ? 1 : 0),
    pan: (findPan(T) ? 5 : 0) + (/INCOME\s*TAX|PERMANENT\s*ACCOUNT/.test(T) ? 4 : 0),
    driving_licence:
      (findDlNumber(lines)?.verified ? 4 : 0) +
      (/DRIVING|LICEN[CS]E/.test(T) ? 3 : 0) +
      (/\bD[LI1]\s*\.?\s*N[O0]/.test(T) ? 2 : 0) +
      (/AUTHORI[SZ]ATION TO DRIVE|\bMCWG\b|\bLMV\b|\b[SDW]\s*\/\s*[SDW]\s*\/?\s*[SDW]\b/.test(T) ? 2 : 0),
    voter_id: (findEpic(T) ? 3 : 0) + (/ELECTION\s*COMMISSION|ELECTOR/.test(T) ? 4 : 0),
  };
  const [type, best] = Object.entries(scores).sort((a, b) => b[1] - a[1])[0] as [DocType, number];
  return best >= 3 ? type : "unknown";
};

const scoreOf = (d: Omit<ParsedDocument, "score">) =>
  (d.name ? 1 : 0) + (d.dob ? 1 : 0) + (d.idNumber ? (d.idVerified === false ? 0.5 : 1) : 0) + (d.validTo ? 0.5 : 0);

/* ───────────────────────── public API ───────────────────────── */

export function parseIdDocument(rawText: string): ParsedDocument {
  const lines = toLines(rawText);
  const docType = detect(lines, rawText);
  let fields: Partial<ParsedDocument> = {};
  switch (docType) {
    case "aadhaar": fields = parseAadhaar(lines); break;
    case "pan": fields = parsePan(lines, rawText); break;
    case "driving_licence": fields = parseDrivingLicence(lines); break;
    case "voter_id": fields = parseVoterId(lines, rawText); break;
    case "passport": break; // handled by the MRZ reader
    default: fields = { name: findLabeledName(lines), ...findLabeledDob(lines) };
  }
  const indian = docType !== "unknown" && docType !== "passport";
  const doc = { docType, ...fields, nationalityIso3: indian ? "IND" : undefined };
  // strip undefined so merges are clean
  for (const k of Object.keys(doc) as (keyof typeof doc)[]) if (doc[k] === undefined) delete doc[k];
  return { ...doc, score: scoreOf(doc) } as ParsedDocument;
}

/** Combine two OCR passes over the same image: keep what each found, prefer checksum-verified IDs. */
export function mergeParsed(a: ParsedDocument, b: ParsedDocument): ParsedDocument {
  if (a.docType !== b.docType && a.docType !== "unknown" && b.docType !== "unknown") return a.score >= b.score ? a : b;
  const primary = a.docType !== "unknown" ? a : b;
  const other = primary === a ? b : a;
  const merged: ParsedDocument = { ...other, ...stripEmpty(primary), docType: primary.docType };
  if (other.idNumber && other.idVerified && !primary.idVerified) {
    merged.idNumber = other.idNumber;
    merged.idVerified = other.idVerified;
  }
  if (merged.dobYearOnly && other.dob && !other.dobYearOnly) {
    merged.dob = other.dob;
    delete merged.dobYearOnly;
  }
  merged.score = scoreOf(merged);
  return merged;
}

const stripEmpty = <T extends object>(o: T): Partial<T> =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== "")) as Partial<T>;

/** Good enough to stop running more OCR passes. */
export const isComplete = (d: ParsedDocument): boolean =>
  d.docType === "passport" || (!!d.name && !!d.dob && !!d.idNumber && d.idVerified !== false);

/* ───────────────────────── OCR pass plan ───────────────────────── */

export type Rotation = 0 | 90 | 180 | 270;
/**
 * "auto"   = PSM 3 (page layout) at the normal working size
 * "sparse" = PSM 11 (find as much text as possible, in any order)
 * "rescan" = PSM 3 at a different size: OCR errors are scale-dependent, so a digit dropped at one
 *            size is usually read correctly at another.
 */
export type OcrMode = "auto" | "sparse" | "rescan";
export type OcrFn = (rotation: Rotation, mode: OcrMode) => Promise<string>;
export type PlanResult = { doc: ParsedDocument; text: string; passes: number; rotation: Rotation };

/**
 * Decides which OCR passes to run and stops as soon as the card is fully read.
 * Typical cost: 1 pass for a clean upright photo, 2-3 for sideways or noisy ones.
 *
 * ID cards are landscape, so a portrait image is most likely a card photographed sideways:
 * try the 90° turns first.
 */
export async function runOcrPlan(isPortrait: boolean, ocr: OcrFn): Promise<PlanResult> {
  const order: Rotation[] = isPortrait ? [270, 90, 0, 180] : [0, 180, 270, 90];
  const texts: string[] = [];
  let best: ParsedDocument | undefined;
  let bestRot: Rotation = order[0];

  for (const rot of order) {
    const text = await ocr(rot, "auto");
    texts.push(text);
    const doc = parseIdDocument(text);
    if (isComplete(doc)) return { doc, text, passes: texts.length, rotation: rot };
    if (!best || doc.score > best.score) {
      best = doc;
      bestRot = rot;
    }
    // Recognised the card at this angle, just missing a field or two: stop rotating.
    if (doc.docType !== "unknown" && doc.score >= 1.5) break;
  }

  if (best!.docType === "passport") return { doc: best!, text: texts.join("\n"), passes: texts.length, rotation: bestRot };

  // Second look at the best angle in sparse mode: recovers blocks the layout pass skipped
  // (e.g. the name block at the bottom of Maharashtra DL cards).
  const sparseText = await ocr(bestRot, "sparse");
  texts.push(sparseText);
  let doc = mergeParsed(best!, parseIdDocument(sparseText));

  // Still missing something, or the ID failed its checksum/format: one more look at another scale.
  if (!isComplete(doc) || doc.idVerified === false) {
    const rescanText = await ocr(bestRot, "rescan");
    texts.push(rescanText);
    doc = mergeParsed(doc, parseIdDocument(rescanText));
  }
  return { doc, text: texts.join("\n-----\n"), passes: texts.length, rotation: bestRot };
}