import { BadRequestException } from '@nestjs/common';
import ExcelJS from 'exceljs';

/** A cell value after reading: formulas give their saved result. */
export type CellValue = string | number | boolean | Date | ExcelError | null;
export type ExcelError = { error: string };

/** The fields a column can be mapped to. */
export type FieldKey =
  | 'nos'
  | 'last'
  | 'first'
  | 'middle'
  | 'contact'
  | 'street'
  | 'brgy'
  | 'muni'
  | 'district'
  | 'prov'
  | 'gender'
  | 'pob'
  | 'dob'
  | 'age'
  | 'citizen'
  | 'mother'
  | 'father'
  | 'civil'
  | 'pwd'
  | 'educ'
  | 'empl'
  | 'start'
  | 'finish'
  | 'sched'
  | 'hours'
  | 'remarks'
  | 'ben'
  | 'rel'
  | 'ben_contact'
  | 'ben_addr'
  | 'ben_id'
  // Known columns that are read but not saved anywhere (rules 8 and 10).
  | 'religion'
  | 'client'
  | 'session';

/** Columns every file must have; a row missing a value here is rejected. */
export const REQUIRED_FIELDS: FieldKey[] = [
  'last',
  'first',
  'contact',
  'street',
  'brgy',
  'muni',
  'district',
  'prov',
  'gender',
  'pob',
  'dob',
  'mother',
  'father',
  'civil',
  'educ',
  'empl',
];

export const FIELD_LABELS: Record<FieldKey, string> = {
  nos: 'No.',
  last: 'Last Name',
  first: 'First Name',
  middle: 'Middle Name',
  contact: 'Contact Number',
  street: 'Street Address',
  brgy: 'Barangay',
  muni: 'Municipality',
  district: 'District',
  prov: 'Province',
  gender: 'Gender',
  pob: 'Place of Birth',
  dob: 'Date of Birth',
  age: 'Age',
  citizen: 'Citizenship',
  mother: "Mother's Name",
  father: "Father's Name",
  civil: 'Civil Status',
  pwd: 'PWD',
  educ: 'Highest Educational Attainment',
  empl: 'Employment Status',
  start: 'Training Date Started',
  finish: 'Training Date Finished',
  sched: 'Schedule',
  hours: 'Total No. of Training Hours',
  remarks: 'REMARKS',
  ben: 'Beneficiary',
  rel: 'Beneficiary Relationship',
  ben_contact: 'Beneficiary Contact #',
  ben_addr: 'Beneficiary Address',
  ben_id: 'Beneficiary ID No.',
  religion: 'Religion',
  client: 'Client Type',
  session: 'SESSION',
};

/** Fields that say something about the person. A row needs two to count. */
const PERSON_FIELDS: FieldKey[] = [
  'last',
  'first',
  'middle',
  'contact',
  'street',
  'brgy',
  'muni',
  'district',
  'prov',
  'gender',
  'pob',
  'dob',
  'citizen',
  'mother',
  'father',
  'civil',
  'pwd',
  'educ',
  'empl',
  'ben',
  'rel',
  'ben_contact',
  'ben_addr',
  'ben_id',
];

/**
 * Header spellings, compared after normalizeHeader(). Trainee columns of the
 * MIS template first, then the renamed headers of older layouts.
 */
const TRAINEE_ALIASES: Record<string, FieldKey> = {
  no: 'nos',
  nos: 'nos',
  lastname: 'last',
  surname: 'last',
  familyname: 'last',
  firstname: 'first',
  givenname: 'first',
  middlename: 'middle',
  mi: 'middle',
  mimiddlename: 'middle',
  middleinitial: 'middle',
  contactnumber: 'contact',
  contactno: 'contact',
  mobileno: 'contact',
  mobilenumber: 'contact',
  cellphoneno: 'contact',
  cellphonenumber: 'contact',
  phonenumber: 'contact',
  phoneno: 'contact',
  streetaddress: 'street',
  street: 'street',
  housenostreet: 'street',
  barangay: 'brgy',
  brgy: 'brgy',
  municipality: 'muni',
  citymunicipality: 'muni',
  city: 'muni',
  district: 'district',
  province: 'prov',
  gender: 'gender',
  sex: 'gender',
  placeofbirth: 'pob',
  birthplace: 'pob',
  dateofbirth: 'dob',
  dateofbirthmmddyyyy: 'dob',
  birthdate: 'dob',
  birthday: 'dob',
  dob: 'dob',
  age: 'age',
  citizenship: 'citizen',
  nationality: 'citizen',
  religion: 'religion',
  mothersname: 'mother',
  mothername: 'mother',
  mothersmaidenname: 'mother',
  fathersname: 'father',
  fathername: 'father',
  civilstatus: 'civil',
  civilstat: 'civil',
  clienttype: 'client',
  pwd: 'pwd',
  pwdyn: 'pwd',
  highesteducationalattainment: 'educ',
  educationalattainment: 'educ',
  educattainment: 'educ',
  highesteducation: 'educ',
  education: 'educ',
  employmentstatusbeforetraining: 'empl',
  employmentstatus: 'empl',
  trainingdatestarted: 'start',
  trainingdatestartedmmddyy: 'start',
  datestarted: 'start',
  trainingdatefinished: 'finish',
  trainingdatefinishedmmddyy: 'finish',
  datefinished: 'finish',
  schedule: 'sched',
  totalnooftraininghours: 'hours',
  traininghours: 'hours',
  remarks: 'remarks',
  session: 'session',
  beneficiary: 'ben',
  beneficiaries: 'ben',
  beneficiaryname: 'ben',
  relationship: 'rel',
  beneficiaryrelationship: 'rel',
  beneficiarycontactno: 'ben_contact',
  beneficiarycontactnumber: 'ben_contact',
  beneficiaryaddress: 'ben_addr',
  beneficiaryidno: 'ben_id',
};

/** Inside the INSURANCE INFORMATION block of the template. */
const INSURANCE_ALIASES: Record<string, FieldKey> = {
  beneficiary: 'ben',
  beneficiaries: 'ben',
  beneficiaryname: 'ben',
  name: 'ben',
  relationship: 'rel',
  contactno: 'ben_contact',
  contactnumber: 'ben_contact',
  address: 'ben_addr',
  idno: 'ben_id',
  idnumber: 'ben_id',
};

/** "Date of Birth (mm/dd/yyyy)" -> "dateofbirthmmddyyyy"; "#" reads as "no". */
export function normalizeHeader(text: string): string {
  return text
    .toLowerCase()
    .replace(/#/g, 'no')
    .replace(/[^a-z0-9]/g, '');
}

export interface SheetColumn {
  /** 1-based column number. */
  col: number;
  header: string;
  field: FieldKey | null;
  section: 'trainer' | 'trainee' | 'insurance';
}

export interface SheetRow {
  excelRow: number;
  /** Every cell of the row, index 0 = column 1. */
  cells: CellValue[];
  values: Partial<Record<FieldKey, CellValue>>;
}

export interface ParsedSheet {
  sheetName: string;
  title: string;
  programName: string;
  columns: SheetColumn[];
  /** Headers in the trainee or insurance part that are not imported. */
  ignoredHeaders: string[];
  rows: SheetRow[];
  /** Blank or separator rows between trainee rows. */
  skippedRows: number[];
}

/** Bigger files are refused before parsing; 10,000 trainees is far above a batch. */
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_SHEET_ROWS = 10_000;
const HEADER_SEARCH_ROWS = 40;
const FOOTER =
  /^(total\b|total\s*#|prepared by|approved by|noted by|legend\b|-*\s*end of batch)/i;
const FOOTER_FIELDS: FieldKey[] = ['nos', 'last', 'first', 'middle'];

/**
 * A footer row has a footer word in the No. or name columns or in a column
 * that is not imported, and no birth date or contact number. A street called
 * "Total Village" is data, not the end of the table.
 */
function isFooter(
  cells: CellValue[],
  dataCols: Set<number>,
  values: Partial<Record<FieldKey, CellValue>>,
): boolean {
  const hasWord = cells.some(
    (v, i) =>
      !dataCols.has(i) && typeof v === 'string' && FOOTER.test(v.trim()),
  );
  return (
    hasWord && isBlank(values.dob ?? null) && isBlank(values.contact ?? null)
  );
}
const TITLE = /\bBATCH\s*(?:NO\.?\s*)?\d+\s*[-:–]?\s*(.+)$/i;

/** Plain text of a cell, for headers, titles and the rejected-rows file. */
export function cellText(value: CellValue): string {
  if (value === null) return '';
  if (value instanceof Date) {
    const mm = String(value.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(value.getUTCDate()).padStart(2, '0');
    return `${mm}/${dd}/${value.getUTCFullYear()}`;
  }
  if (typeof value === 'object') return value.error;
  return String(value);
}

export function isExcelError(value: CellValue): value is ExcelError {
  return (
    value !== null && typeof value === 'object' && !(value instanceof Date)
  );
}

function isBlank(value: CellValue): boolean {
  return value === null || (typeof value === 'string' && value.trim() === '');
}

/** ExcelJS cell value -> CellValue. Merged cells give the merged value. */
function toCellValue(raw: ExcelJS.CellValue): CellValue {
  if (raw === null || raw === undefined) return null;
  if (
    typeof raw === 'string' ||
    typeof raw === 'number' ||
    typeof raw === 'boolean' ||
    raw instanceof Date
  ) {
    return raw;
  }
  if ('error' in raw) return { error: String(raw.error) };
  if ('richText' in raw) return raw.richText.map((part) => part.text).join('');
  if ('formula' in raw || 'sharedFormula' in raw) {
    const result = (raw as { result?: ExcelJS.CellValue }).result;
    return result === undefined ? null : toCellValue(result);
  }
  if ('text' in raw) {
    const text = (raw as { text: unknown }).text;
    return typeof text === 'string' ? text : null;
  }
  return null;
}

/** Reads the first visible sheet into a grid of values. */
async function readGrid(buffer: Buffer) {
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
  } catch {
    throw new BadRequestException(
      'The file could not be read as an Excel workbook. Save it as .xlsx in Excel and try again.',
    );
  }
  const sheet = workbook.worksheets.find((ws) => ws.state === 'visible');
  if (!sheet || sheet.rowCount === 0) {
    throw new BadRequestException('The workbook has no rows to import.');
  }
  if (sheet.rowCount > MAX_SHEET_ROWS + HEADER_SEARCH_ROWS + 100) {
    throw new BadRequestException(
      `The sheet has ${sheet.rowCount} rows. Split it into files of up to ${MAX_SHEET_ROWS} trainees.`,
    );
  }
  const columnCount = sheet.columnCount;
  const grid: CellValue[][] = [];
  for (let r = 1; r <= sheet.rowCount; r += 1) {
    const row = sheet.getRow(r);
    const cells: CellValue[] = [];
    for (let c = 1; c <= columnCount; c += 1) {
      cells.push(toCellValue(row.getCell(c).value));
    }
    grid.push(cells);
  }
  return { name: sheet.name, grid, columnCount };
}

function aliasFor(
  text: string,
  section: SheetColumn['section'],
): FieldKey | null {
  const key = normalizeHeader(text);
  if (!key) return null;
  if (section === 'insurance') return INSURANCE_ALIASES[key] ?? null;
  return TRAINEE_ALIASES[key] ?? null;
}

function sectionOf(text: string): SheetColumn['section'] | null {
  if (/insurance|beneficiar/i.test(text)) return 'insurance';
  if (/trainer|teacher/i.test(text) && !/trainee/i.test(text)) return 'trainer';
  if (/trainee/i.test(text)) return 'trainee';
  return null;
}

/** The row with the most trainee headers; it must have the name columns. */
function findHeaderRow(grid: CellValue[][]): number {
  let best = -1;
  let bestScore = 0;
  const limit = Math.min(grid.length, HEADER_SEARCH_ROWS);
  for (let r = 0; r < limit; r += 1) {
    const own = new Set<FieldKey>();
    for (const value of grid[r]) {
      const field = aliasFor(cellText(value), 'trainee');
      if (field) own.add(field);
    }
    if (!own.has('last') || !own.has('first')) continue;
    // Grouped headers ("Street Address" under "Complete ... Address") count too.
    const fields = new Set(own);
    for (const value of grid[r + 1] ?? []) {
      const field = aliasFor(cellText(value), 'trainee');
      if (field) fields.add(field);
    }
    if (fields.size > bestScore) {
      best = r;
      bestScore = fields.size;
    }
  }
  if (best < 0 || bestScore < 4) {
    throw new BadRequestException(
      'Could not find the column headers (for example "Last Name", "First Name", "Date of Birth") in the first sheet.',
    );
  }
  return best;
}

/** "BATCH 71 AUTOCAD" above the headers -> program "AUTOCAD". */
function findTitle(grid: CellValue[][], headerIndex: number) {
  for (let r = 0; r < headerIndex; r += 1) {
    for (const value of grid[r]) {
      const text = cellText(value).replace(/\s+/g, ' ').trim();
      const match = TITLE.exec(text);
      if (match) {
        const batch = /\bBATCH\b.*$/i.exec(text)?.[0] ?? text;
        return { title: batch, programName: match[1].trim() };
      }
    }
  }
  throw new BadRequestException(
    'Could not find the batch title above the headers (for example "BATCH 71 AUTOCAD"). It names the program the trainees belong to.',
  );
}

/**
 * Finds the title, the headers (one or two header rows), which columns
 * belong to the trainer, trainee and insurance blocks, and the trainee
 * rows up to the totals or signatures.
 */
export async function parseSheet(buffer: Buffer): Promise<ParsedSheet> {
  const { name, grid, columnCount } = await readGrid(buffer);
  const headerIndex = findHeaderRow(grid);
  const { title, programName } = findTitle(grid, headerIndex);

  const top = grid[headerIndex];
  const below = grid[headerIndex + 1] ?? [];
  const above = headerIndex > 0 ? grid[headerIndex - 1] : [];
  const columns: SheetColumn[] = [];
  let twoHeaderRows = false;
  const taken = new Set<FieldKey>();
  const ignoredHeaders: string[] = [];

  for (let c = 0; c < columnCount; c += 1) {
    const section = sectionOf(cellText(above[c] ?? null)) ?? 'trainee';
    const topText = cellText(top[c] ?? null)
      .replace(/\s+/g, ' ')
      .trim();
    const subText = cellText(below[c] ?? null)
      .replace(/\s+/g, ' ')
      .trim();
    let header = topText;
    // A grouped header ("Complete Permanent Mailing Address") has the real
    // names in the row below it.
    if (
      subText &&
      subText !== topText &&
      !aliasFor(topText, section) &&
      aliasFor(subText, section)
    ) {
      header = subText;
      twoHeaderRows = true;
    } else if (subText && subText === topText) {
      twoHeaderRows = true; // merged down over both header rows
    }
    let field = section === 'trainer' ? null : aliasFor(header, section);
    if (field && taken.has(field)) field = null;
    if (field) taken.add(field);
    if (
      section !== 'trainer' &&
      header &&
      (!field ||
        field === 'religion' ||
        field === 'client' ||
        field === 'session')
    ) {
      ignoredHeaders.push(header);
    }
    columns.push({ col: c + 1, header, field, section });
  }

  const missing = REQUIRED_FIELDS.filter((field) => !taken.has(field));
  if (missing.length) {
    throw new BadRequestException(
      `The file has no column for: ${missing.map((f) => FIELD_LABELS[f]).join(', ')}.`,
    );
  }

  const rows: SheetRow[] = [];
  const skippedRows: number[] = [];
  let pendingSkips: number[] = [];
  const mapped = columns.filter((column) => column.field);
  // Columns where a footer word is ordinary data (street, barangay, ...).
  const dataCols = new Set(
    mapped
      .filter((c) => !FOOTER_FIELDS.includes(c.field!))
      .map((c) => c.col - 1),
  );
  for (let r = headerIndex + (twoHeaderRows ? 2 : 1); r < grid.length; r += 1) {
    const cells = grid[r];
    const values: Partial<Record<FieldKey, CellValue>> = {};
    for (const column of mapped) values[column.field!] = cells[column.col - 1];
    if (isFooter(cells, dataCols, values)) break;
    const filled = PERSON_FIELDS.filter(
      (f) => f in values && !isBlank(values[f]!),
    );
    if (filled.length <= 1) {
      pendingSkips.push(r + 1);
      continue;
    }
    if (rows.length) skippedRows.push(...pendingSkips);
    pendingSkips = [];
    rows.push({ excelRow: r + 1, cells, values });
  }
  if (rows.length === 0) {
    throw new BadRequestException(
      'No trainee rows were found under the headers.',
    );
  }
  if (rows.length > MAX_SHEET_ROWS) {
    throw new BadRequestException(
      `The file has ${rows.length} trainee rows. Split it into files of up to ${MAX_SHEET_ROWS}.`,
    );
  }
  return {
    sheetName: name,
    title,
    programName,
    columns,
    ignoredHeaders,
    rows,
    skippedRows,
  };
}
