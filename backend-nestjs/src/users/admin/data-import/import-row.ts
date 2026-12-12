import {
  CellValue,
  FIELD_LABELS,
  FieldKey,
  SheetRow,
  cellText,
  isExcelError,
} from './import-sheet';

export type IssueLevel = 'error' | 'warning' | 'cleaned';

export interface RowIssue {
  field: FieldKey | 'duplicate';
  level: IssueLevel;
  message: string;
}

export type Gender = 'MALE' | 'FEMALE' | 'OTHER';
export type CivilStatus =
  'SINGLE' | 'MARRIED' | 'WIDOWED' | 'SEPARATED' | 'DIVORCED';
export type Education =
  | 'ELEMENTARY'
  | 'HIGH_SCHOOL'
  | 'VOCATIONAL'
  | 'COLLEGE'
  | 'POST_GRADUATE'
  | 'NA';
export type Employment =
  'EMPLOYED' | 'UNEMPLOYED' | 'SELF_EMPLOYED' | 'STUDENT' | 'NA';

/** A row that passed every check, ready to insert. */
export interface CleanTrainee {
  lastName: string;
  firstName: string;
  middleName: string;
  contactNumber: string;
  streetAddress: string;
  barangay: string;
  municipality: string;
  district: string;
  province: string;
  gender: Gender;
  /** YYYY-MM-DD */
  dateOfBirth: string;
  placeOfBirth: string;
  citizenship: string;
  motherName: string;
  fatherName: string;
  civilStatus: CivilStatus;
  highestEducation: Education;
  pwd: boolean;
  employmentStatus: Employment;
  beneficiary: {
    firstName: string;
    middleName: string;
    lastName: string;
    relationship: string;
    contactNumber: string;
    address: string;
    idNumber: string;
  } | null;
}

export interface CheckedRow {
  excelRow: number;
  issues: RowIssue[];
  /** Cleaned values where they could be read, raw text otherwise. For the preview. */
  shown: {
    lastName: string;
    firstName: string;
    middleName: string;
    dateOfBirth: string;
    contactNumber: string;
    trainingStart: string;
    trainingEnd: string;
    schedule: string;
    hours: string;
  };
  /** Set when no issue is an error. */
  trainee: CleanTrainee | null;
}

interface RowContext {
  /** Total hours of the program in the title, when the program has one. */
  programHours: number | null;
  today: Date;
}

const MONTHS = [
  'jan',
  'feb',
  'mar',
  'apr',
  'may',
  'jun',
  'jul',
  'aug',
  'sep',
  'oct',
  'nov',
  'dec',
];
const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** Trims and turns runs of spaces into one. */
function collapse(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** "DELA CRUZ" / "dela cruz" -> "Dela Cruz". Mixed casing is kept as typed. */
function fixCasing(text: string): string {
  const letters = text.replace(/[^\p{L}]/gu, '');
  if (letters.length < 2) return text;
  const allUpper = letters === letters.toUpperCase();
  const allLower = letters === letters.toLowerCase();
  if (!allUpper && !allLower) return text;
  return text
    .toLowerCase()
    .replace(
      /(^|[\s.'(])(\p{L})/gu,
      (_m, before: string, letter: string) => before + letter.toUpperCase(),
    );
}

/** Calendar date as YYYY-MM-DD from parts; null if the day does not exist. */
function isoDate(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

type DateRead =
  { ok: true; iso: string; fromText: boolean } | { ok: false; message: string };

/**
 * Reads a date written as an Excel date, a serial number or text. Text is
 * read as month first, like the template ("mm/dd/yyyy"): 25/12/1998 is
 * refused, not read as 25 December.
 */
function readDate(
  value: CellValue,
  label: string,
  twoDigitYear: 'past' | 'recent',
): DateRead {
  if (value instanceof Date) {
    return {
      ok: true,
      iso: isoDate(
        value.getUTCFullYear(),
        value.getUTCMonth() + 1,
        value.getUTCDate(),
      )!,
      fromText: false,
    };
  }
  if (typeof value === 'number') {
    if (value < 1 || value > 2958465)
      return { ok: false, message: `${label} is not a date` };
    const date = new Date(
      Date.UTC(1899, 11, 30) + Math.floor(value) * 86400000,
    );
    return {
      ok: true,
      iso: isoDate(
        date.getUTCFullYear(),
        date.getUTCMonth() + 1,
        date.getUTCDate(),
      )!,
      fromText: false,
    };
  }
  if (isExcelError(value)) {
    return {
      ok: false,
      message: `${label} cell holds an Excel error (${value.error})`,
    };
  }
  const text = collapse(cellText(value));
  const year = (raw: string) => {
    if (raw.length === 4) return Number(raw);
    const yy = Number(raw);
    if (twoDigitYear === 'recent') return 2000 + yy;
    const thisYear = new Date().getUTCFullYear() % 100;
    return yy > thisYear ? 1900 + yy : 2000 + yy;
  };
  const build = (y: number, m: number, d: number, shape: string): DateRead => {
    if (m < 1 || m > 12) {
      return {
        ok: false,
        message: `${label} is not a valid ${shape} date (month ${m})`,
      };
    }
    const iso = isoDate(y, m, d);
    if (!iso) {
      return {
        ok: false,
        message: `${label} is not a real date (${MONTH_NAMES[m - 1]} ${d} does not exist)`,
      };
    }
    return { ok: true, iso, fromText: true };
  };

  let match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/.exec(text);
  if (match)
    return build(
      year(match[3]),
      Number(match[1]),
      Number(match[2]),
      'mm/dd/yyyy',
    );
  match = /^(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})$/.exec(text);
  if (match)
    return build(
      Number(match[1]),
      Number(match[2]),
      Number(match[3]),
      'yyyy-mm-dd',
    );
  match = /^([A-Za-z]{3,9})\.?[\s/.-]+(\d{1,2}),?[\s/.,-]+(\d{4})$/.exec(text);
  if (match) {
    const m = MONTHS.indexOf(match[1].slice(0, 3).toLowerCase()) + 1;
    if (m > 0)
      return build(Number(match[3]), m, Number(match[2]), 'month name');
  }
  match = /^(\d{1,2})[\s/.-]+([A-Za-z]{3,9})\.?,?[\s/.-]+(\d{4})$/.exec(text);
  if (match) {
    const m = MONTHS.indexOf(match[2].slice(0, 3).toLowerCase()) + 1;
    if (m > 0)
      return build(Number(match[3]), m, Number(match[1]), 'month name');
  }
  return { ok: false, message: `${label} is not a date` };
}

/** Whole years from a YYYY-MM-DD birthday to a YYYY-MM-DD day. */
function ageOn(dob: string, day: string): number {
  const [by, bm, bd] = dob.split('-').map(Number);
  const [y, m, d] = day.split('-').map(Number);
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

type PhoneRead =
  | { ok: true; phone: string; changed: boolean }
  | { ok: false; message: string };

/** 0917 123 4567, +63 917..., (+63)917..., 9171234567 -> 09171234567. */
function readPhone(value: CellValue, label: string): PhoneRead {
  if (isExcelError(value)) {
    return {
      ok: false,
      message: `${label} cell holds an Excel error (${value.error})`,
    };
  }
  const original =
    typeof value === 'number' ? String(value) : collapse(cellText(value));
  if (/[a-z]/i.test(original))
    return { ok: false, message: `${label} contains letters` };
  if (/[^\d\s()+\-.]/.test(original)) {
    return {
      ok: false,
      message: `${label} has characters that are not part of a phone number`,
    };
  }
  let digits = original.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('63'))
    digits = `0${digits.slice(2)}`;
  else if (digits.length === 10 && digits.startsWith('9'))
    digits = `0${digits}`;
  if (digits.length > 15)
    return { ok: false, message: `${label} longer than 15 characters` };
  if (digits.length < 7) {
    return {
      ok: false,
      message: `${label} too short to be a mobile or landline number`,
    };
  }
  return { ok: true, phone: digits, changed: digits !== original };
}

const GENDERS: Record<string, Gender> = {
  M: 'MALE',
  MALE: 'MALE',
  F: 'FEMALE',
  FEMALE: 'FEMALE',
  OTHER: 'OTHER',
};

const CIVIL: Record<string, CivilStatus> = {
  SINGLE: 'SINGLE',
  MARRIED: 'MARRIED',
  WIDOWED: 'WIDOWED',
  WIDOW: 'WIDOWED',
  WIDOWER: 'WIDOWED',
  SEPARATED: 'SEPARATED',
  DIVORCED: 'DIVORCED',
};

function readEducation(text: string): Education | null {
  const u = ` ${text
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim()} `;
  if (/^ (N A|NA|NONE) $/.test(u)) return 'NA';
  if (/POST ?GRAD|MASTER|DOCTOR|PHD/.test(u)) return 'POST_GRADUATE';
  if (/COLLEGE|BACHELOR|UNIVERSITY/.test(u)) return 'COLLEGE';
  if (/VOCATIONAL|TECH ?VOC|TVET/.test(u)) return 'VOCATIONAL';
  if (/HIGH ?SCHOOL| HS | SHS | JHS /.test(u)) return 'HIGH_SCHOOL';
  if (/ ELEM/.test(u)) return 'ELEMENTARY';
  return null;
}

const EDUCATION_TEXT: Record<Education, string> = {
  ELEMENTARY: 'ELEMENTARY',
  HIGH_SCHOOL: 'HIGH SCHOOL',
  VOCATIONAL: 'VOCATIONAL',
  COLLEGE: 'COLLEGE',
  POST_GRADUATE: 'POST GRADUATE',
  NA: 'NA',
};

function readEmployment(text: string): Employment | null {
  const u = text
    .toUpperCase()
    .replace(/[^A-Z]+/g, ' ')
    .trim();
  if (u === 'SELF EMPLOYED' || u === 'SELFEMPLOYED') return 'SELF_EMPLOYED';
  if (u === 'EMPLOYED' || u === 'UNEMPLOYED' || u === 'STUDENT') return u;
  if (u === 'N A' || u === 'NA' || u === 'NONE') return 'NA';
  return null;
}

const EMPLOYMENT_TEXT: Record<Employment, string> = {
  EMPLOYED: 'EMPLOYED',
  UNEMPLOYED: 'UNEMPLOYED',
  SELF_EMPLOYED: 'SELF EMPLOYED',
  STUDENT: 'STUDENT',
  NA: 'NA',
};

/** Words that start a Filipino surname: "Dela Cruz", "De los Santos", "Sta. Maria". */
const SURNAME_PREFIXES = new Set([
  'de',
  'del',
  'dela',
  'delos',
  'delas',
  'di',
  'san',
  'santa',
  'santo',
  'sta',
  'sto',
]);
/** "De la Cruz", "De los Reyes": the second word of a two-word prefix. */
const PREFIX_SECOND_WORD = new Set(['la', 'los', 'las']);
const NAME_SUFFIX = /^(jr|sr|i{2,3}|iv|v)\.?$/i;
const INITIAL = /^\p{L}\.?$/u;

export interface SplitName {
  firstName: string;
  middleName: string;
  lastName: string;
  /** True when the split is a guess the Admin should check. */
  unsure: boolean;
}

const bare = (word: string) => word.toLowerCase().replace(/\.$/, '');

/** First name and middle initial from the words before the last name. */
function givenNames(words: string[]) {
  const last = words[words.length - 1];
  if (words.length > 1 && INITIAL.test(last)) {
    return { firstName: words.slice(0, -1).join(' '), middleName: last };
  }
  return { firstName: words.join(' '), middleName: '' };
}

/**
 * Splits a beneficiary's full name, written in one cell.
 * "John Paul D. Catubig" -> "John Paul" / "D." / "Catubig";
 * "Ana Dela Cruz" -> "Ana" / "" / "Dela Cruz"; "Pedro Santos Jr." keeps
 * "Jr." with the last name; "Cruz, Ana B." is read last name first.
 */
export function splitName(full: string): SplitName {
  const comma = full.indexOf(',');
  if (comma > 0) {
    const lastName = full.slice(0, comma).trim();
    const rest = full.slice(comma + 1).trim();
    // "Santos, Jr., Pedro" or "Santos, Pedro": the given names come last.
    const restWords = rest.split(/[\s,]+/).filter(Boolean);
    const suffixes = restWords.filter((w) => NAME_SUFFIX.test(w));
    const given = restWords.filter((w) => !NAME_SUFFIX.test(w));
    if (given.length) {
      return {
        ...givenNames(given),
        lastName: [lastName, ...suffixes].join(' '),
        unsure: false,
      };
    }
  }

  const words = full.replace(/,/g, ' ').split(/\s+/).filter(Boolean);
  const suffixes: string[] = [];
  while (words.length > 2 && NAME_SUFFIX.test(words[words.length - 1])) {
    suffixes.unshift(words.pop()!);
  }
  if (words.length === 1) {
    return {
      firstName: words[0],
      middleName: '',
      lastName: suffixes.join(' '),
      unsure: true,
    };
  }

  // The last name starts at the first surname prefix after the first word,
  // or after a middle initial, or else it is the last word.
  let start = words.findIndex(
    (w, i) => i > 0 && i < words.length - 1 && SURNAME_PREFIXES.has(bare(w)),
  );
  if (start < 0) {
    const initial = words.findIndex(
      (w, i) => i > 0 && i < words.length - 1 && INITIAL.test(w),
    );
    start = initial > 0 ? initial + 1 : words.length - 1;
  }
  const { firstName, middleName } = givenNames(words.slice(0, start));
  // "Ma." (Maria) is part of the first name, not a second given name.
  const givenCount = start - (bare(words[0]) === 'ma' ? 1 : 0);
  const prefixed = SURNAME_PREFIXES.has(bare(words[start]));
  let afterPrefix = start + 1;
  if (prefixed && PREFIX_SECOND_WORD.has(bare(words[afterPrefix] ?? ''))) {
    afterPrefix += 1;
  }
  return {
    firstName,
    middleName,
    lastName: [...words.slice(start), ...suffixes].join(' '),
    unsure: prefixed
      ? // "Rosa de Luna Reyes": "de Luna" may be the middle name.
        words.length - afterPrefix > 1
      : // "Juan Bautista Reyes": "Bautista" may be the middle name.
        !middleName && givenCount >= 2,
  };
}

function isBlank(value: CellValue | undefined): boolean {
  return (
    value === undefined ||
    value === null ||
    (typeof value === 'string' && value.trim() === '')
  );
}

/**
 * Cleans one trainee row and checks it against the trainee, users and
 * trainee_beneficiaries columns. Duplicates are checked afterwards, against
 * the whole file and the database.
 */
export function checkRow(row: SheetRow, context: RowContext): CheckedRow {
  const v = row.values;
  const issues: RowIssue[] = [];
  const error = (field: FieldKey, message: string) =>
    issues.push({ field, level: 'error', message });
  const warn = (field: FieldKey, message: string) =>
    issues.push({ field, level: 'warning', message });
  const cleaned = (field: FieldKey, message: string) =>
    issues.push({ field, level: 'cleaned', message });

  /** Text value: trimmed, casing fixed when asked, length checked. */
  const text = (
    field: FieldKey,
    options: {
      required: boolean;
      max: number;
      casing?: boolean;
      name?: boolean;
    },
  ): string => {
    const raw = v[field];
    const label = FIELD_LABELS[field];
    if (isBlank(raw)) {
      if (options.required) error(field, `${label} is required`);
      return '';
    }
    if (isExcelError(raw!)) {
      error(field, `${label} cell holds an Excel error (${raw.error})`);
      return '';
    }
    const original = cellText(raw!);
    let value = collapse(original);
    if (/^[=+\-@]/.test(value)) {
      error(field, `${label} starts with '${value[0]}' (looks like a formula)`);
      return value;
    }
    if (options.name) {
      if (/\d/.test(value)) {
        error(field, `${label} contains digits`);
        return value;
      }
      if (!/^[\p{L}\p{M}\s.,'’()-]+$/u.test(value)) {
        error(
          field,
          `${label} contains characters that are not allowed in a name`,
        );
        return value;
      }
    }
    const spaced = value !== original;
    if (options.casing) {
      const recased = fixCasing(value);
      if (recased !== value) {
        cleaned(field, `${label} casing fixed ("${value}" to "${recased}")`);
        value = recased;
      }
    }
    if (spaced) cleaned(field, `${label} had extra spaces; trimmed`);
    if (value.length > options.max) {
      error(field, `${label} longer than ${options.max} characters`);
    }
    return value;
  };

  const lastName = text('last', {
    required: true,
    max: 100,
    casing: true,
    name: true,
  });
  const firstName = text('first', {
    required: true,
    max: 100,
    casing: true,
    name: true,
  });
  const middleName = text('middle', {
    required: false,
    max: 100,
    casing: true,
    name: true,
  });
  if ('middle' in v && isBlank(v.middle)) {
    warn('middle', 'Middle Name is blank; it will be saved as empty');
  }

  // Contact number
  let contactNumber = '';
  if (isBlank(v.contact)) {
    error('contact', 'Contact Number is required');
  } else {
    const phone = readPhone(v.contact!, 'Contact Number');
    if (!phone.ok) error('contact', phone.message);
    else {
      contactNumber = phone.phone;
      if (typeof v.contact === 'number') {
        cleaned(
          'contact',
          'Contact Number was saved as a number (leading 0 lost); restored as ' +
            phone.phone,
        );
      } else if (phone.changed) {
        cleaned(
          'contact',
          `Contact Number written as "${collapse(cellText(v.contact!))}"; saved as ${phone.phone}`,
        );
      }
    }
  }

  const streetAddress = text('street', {
    required: true,
    max: 100,
    casing: true,
  });
  const barangay = text('brgy', { required: true, max: 100, casing: true });
  const municipality = text('muni', { required: true, max: 100, casing: true });
  const district = text('district', { required: true, max: 100, casing: true });
  const province = text('prov', { required: true, max: 100, casing: true });
  const placeOfBirth = text('pob', { required: true, max: 100, casing: true });
  const motherName = text('mother', { required: true, max: 100, casing: true });
  const fatherName = text('father', { required: true, max: 100, casing: true });

  // Gender
  let gender: Gender | null = null;
  if (isBlank(v.gender)) error('gender', 'Gender is required');
  else {
    const raw = collapse(cellText(v.gender!));
    gender = GENDERS[raw.toUpperCase()] ?? null;
    if (!gender)
      error('gender', `Gender '${raw}' cannot be mapped to Male or Female`);
    else if (raw !== gender)
      cleaned('gender', `Gender '${raw}' saved as ${gender}`);
  }

  // Civil status
  let civilStatus: CivilStatus | null = null;
  if (isBlank(v.civil)) error('civil', 'Civil Status is required');
  else {
    const raw = collapse(cellText(v.civil!));
    civilStatus = CIVIL[raw.toUpperCase()] ?? null;
    if (!civilStatus)
      error('civil', `Civil Status '${raw}' is not an allowed value`);
    else if (raw !== civilStatus)
      cleaned('civil', `Civil Status '${raw}' saved as ${civilStatus}`);
  }

  // Education
  let highestEducation: Education | null = null;
  if (isBlank(v.educ))
    error('educ', 'Highest Educational Attainment is required');
  else {
    const raw = collapse(cellText(v.educ!));
    highestEducation = readEducation(raw);
    if (!highestEducation) {
      error(
        'educ',
        `Highest Educational Attainment '${raw}' is not an allowed value`,
      );
    } else if (raw !== EDUCATION_TEXT[highestEducation]) {
      cleaned(
        'educ',
        `Highest Educational Attainment '${raw}' saved as ${EDUCATION_TEXT[highestEducation]}`,
      );
    }
  }

  // Employment
  let employmentStatus: Employment | null = null;
  if (isBlank(v.empl)) error('empl', 'Employment Status is required');
  else {
    const raw = collapse(cellText(v.empl!));
    employmentStatus = readEmployment(raw);
    if (!employmentStatus)
      error('empl', `Employment Status '${raw}' is not an allowed value`);
    else if (cellText(v.empl!) !== EMPLOYMENT_TEXT[employmentStatus]) {
      cleaned(
        'empl',
        `Employment Status '${raw}' saved as ${EMPLOYMENT_TEXT[employmentStatus]}`,
      );
    }
  }

  // PWD: blank means No.
  let pwd = false;
  if ('pwd' in v) {
    if (isBlank(v.pwd)) cleaned('pwd', 'PWD blank; saved as No');
    else {
      const raw = collapse(cellText(v.pwd!)).toUpperCase();
      if (['YES', 'Y', 'TRUE', '1'].includes(raw)) pwd = true;
      if (!['YES', 'Y', 'TRUE', '1', 'NO', 'N', 'FALSE', '0'].includes(raw)) {
        error('pwd', 'PWD must be Yes or No');
      } else if (cellText(v.pwd!) !== (pwd ? 'YES' : 'NO')) {
        cleaned(
          'pwd',
          `PWD '${cellText(v.pwd!)}' saved as ${pwd ? 'YES' : 'NO'}`,
        );
      }
    }
  }

  // Citizenship: blank means FILIPINO.
  let citizenship = 'FILIPINO';
  if (isBlank(v.citizen)) {
    if ('citizen' in v)
      cleaned('citizen', 'Citizenship blank; saved as FILIPINO');
  } else if (isExcelError(v.citizen!)) {
    error(
      'citizen',
      `Citizenship cell holds an Excel error (${v.citizen.error})`,
    );
  } else {
    citizenship = collapse(cellText(v.citizen!)).toUpperCase();
    if (citizenship !== cellText(v.citizen!))
      cleaned('citizen', `Citizenship saved as ${citizenship}`);
    if (citizenship.length > 100)
      error('citizen', 'Citizenship longer than 100 characters');
  }

  // Training dates and hours: checked and shown, not saved (the batch is not created).
  let trainingStart = '';
  let trainingEnd = '';
  if (!isBlank(v.start)) {
    const read = readDate(v.start!, FIELD_LABELS.start, 'recent');
    if (read.ok) trainingStart = read.iso;
    else error('start', read.message);
  }
  if (!isBlank(v.finish)) {
    const read = readDate(v.finish!, FIELD_LABELS.finish, 'recent');
    if (read.ok) trainingEnd = read.iso;
    else error('finish', read.message);
  }
  if (trainingStart && trainingEnd && trainingEnd < trainingStart) {
    error('finish', 'Training Date Finished is before Training Date Started');
  }
  let hoursText = '';
  if (!isBlank(v.hours)) {
    const raw = v.hours!;
    const hours =
      typeof raw === 'number' ? raw : Number(collapse(cellText(raw)));
    hoursText = cellText(raw);
    if (isExcelError(raw) || !Number.isFinite(hours)) {
      error('hours', 'Total No. of Training Hours is not a number');
    } else if (hours < 0) {
      error('hours', 'Total No. of Training Hours is negative');
    } else if (context.programHours !== null && hours > context.programHours) {
      warn(
        'hours',
        `Training hours (${hours}) exceed the program total (${context.programHours})`,
      );
    }
  }

  // Date of birth, and the Age column against it.
  let dateOfBirth = '';
  if (isBlank(v.dob)) error('dob', 'Date of Birth is required');
  else {
    const read = readDate(v.dob!, FIELD_LABELS.dob, 'past');
    if (!read.ok) error('dob', read.message);
    else {
      const todayIso = context.today.toISOString().slice(0, 10);
      if (read.iso > todayIso) error('dob', 'Date of Birth is in the future');
      else if (read.iso < '1900-01-01')
        error('dob', 'Date of Birth is before 1900');
      else {
        dateOfBirth = read.iso;
        if (read.fromText) {
          cleaned(
            'dob',
            `Date of Birth written as "${collapse(cellText(v.dob!))}"; read as ${read.iso}`,
          );
        }
        const reference = trainingStart || todayIso;
        const age = ageOn(read.iso, reference);
        if (age < 15) {
          warn(
            'dob',
            `Trainee would be ${age} at ${trainingStart ? 'training start' : 'today'}, under 15`,
          );
        }
        if ('age' in v) {
          const rawAge = v.age;
          if (isBlank(rawAge))
            cleaned('age', 'Age blank; computed from Date of Birth');
          else if (isExcelError(rawAge!)) {
            warn(
              'age',
              `Age cell holds an Excel error (${rawAge.error}); age is computed from Date of Birth`,
            );
          } else {
            const given = Number(cellText(rawAge!));
            const ageToday = ageOn(read.iso, todayIso);
            if (given !== age && given !== ageToday) {
              warn(
                'age',
                `Age (${cellText(rawAge!)}) does not match the Date of Birth (${age}); age is computed from Date of Birth`,
              );
            }
          }
        }
      }
    }
  }

  // REMARKS never sets the enrollment status (DI-9); only unknown values are noted.
  if (!isBlank(v.remarks)) {
    const raw = collapse(cellText(v.remarks!));
    if (!['COMPLETE', 'INCOMPLETE', 'DROPPED'].includes(raw.toUpperCase())) {
      warn(
        'remarks',
        `REMARKS '${raw}' is not COMPLETE, INCOMPLETE or DROPPED (not used for the status)`,
      );
    }
  }

  // Beneficiary: all or nothing. Partly filled or invalid -> imported without one.
  let beneficiary: CleanTrainee['beneficiary'] = null;
  const benFields: FieldKey[] = [
    'ben',
    'rel',
    'ben_contact',
    'ben_addr',
    'ben_id',
  ];
  if (benFields.some((f) => !isBlank(v[f]))) {
    const without = 'trainee imported without a beneficiary';
    const before = issues.length;
    const benText = (field: FieldKey, max: number) => {
      const raw = v[field];
      if (isBlank(raw)) {
        warn(field, `${FIELD_LABELS[field]} is blank; ${without}`);
        return '';
      }
      const value = isExcelError(raw!) ? '' : collapse(cellText(raw!));
      if (!value || /^[=+\-@]/.test(value)) {
        warn(field, `${FIELD_LABELS[field]} cannot be read; ${without}`);
      } else if (value.length > max) {
        warn(
          field,
          `${FIELD_LABELS[field]} longer than ${max} characters; ${without}`,
        );
      }
      return value;
    };
    const fullName = fixCasing(benText('ben', 150));
    const relationship = fixCasing(benText('rel', 50));
    const address = benText('ben_addr', 100);
    const idNumber = benText('ben_id', 50);
    let benPhone = '';
    if (isBlank(v.ben_contact))
      warn('ben_contact', `${FIELD_LABELS.ben_contact} is blank; ${without}`);
    else {
      const phone = readPhone(v.ben_contact!, FIELD_LABELS.ben_contact);
      if (phone.ok) benPhone = phone.phone;
      else
        warn(
          'ben_contact',
          `${FIELD_LABELS.ben_contact} is not a phone number; ${without}`,
        );
    }
    // Casing per part too: "Maria de luna" -> last name "De Luna".
    const split = fullName ? splitName(fullName) : null;
    const parts = split && {
      ...split,
      firstName: fixCasing(split.firstName),
      middleName: fixCasing(split.middleName),
      lastName: fixCasing(split.lastName),
    };
    if (
      parts &&
      (parts.firstName.length > 50 ||
        parts.lastName.length > 50 ||
        parts.middleName.length > 50)
    ) {
      warn(
        'ben',
        `${FIELD_LABELS.ben} name longer than 50 characters; ${without}`,
      );
    }
    if (issues.length === before && parts) {
      if (parts.unsure) {
        warn(
          'ben',
          `${FIELD_LABELS.ben} read as first '${parts.firstName}', last '${parts.lastName}'; check the name`,
        );
      }
      beneficiary = {
        firstName: parts.firstName,
        middleName: parts.middleName,
        lastName: parts.lastName,
        relationship,
        contactNumber: benPhone,
        address,
        idNumber,
      };
    }
  }

  const shown = {
    lastName: lastName || collapse(cellText(v.last ?? null)),
    firstName: firstName || collapse(cellText(v.first ?? null)),
    middleName: middleName || collapse(cellText(v.middle ?? null)),
    dateOfBirth: dateOfBirth || collapse(cellText(v.dob ?? null)),
    contactNumber: contactNumber || collapse(cellText(v.contact ?? null)),
    trainingStart: trainingStart || collapse(cellText(v.start ?? null)),
    trainingEnd: trainingEnd || collapse(cellText(v.finish ?? null)),
    schedule: collapse(cellText(v.sched ?? null)),
    hours: hoursText,
  };

  const ok = !issues.some((issue) => issue.level === 'error');
  return {
    excelRow: row.excelRow,
    issues,
    shown,
    trainee: ok
      ? {
          lastName,
          firstName,
          middleName,
          contactNumber,
          streetAddress,
          barangay,
          municipality,
          district,
          province,
          gender: gender!,
          dateOfBirth,
          placeOfBirth,
          citizenship,
          motherName,
          fatherName,
          civilStatus: civilStatus!,
          highestEducation: highestEducation!,
          pwd,
          employmentStatus: employmentStatus!,
          beneficiary,
        }
      : null,
  };
}
