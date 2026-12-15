import { BadRequestException, Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
import ExcelJS from 'exceljs';
import { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  DEFAULT_TRAINEE_PASSWORD,
  toUsernamePart,
} from '../../../enrollments/enrollments.service';
import { CheckedRow, RowIssue, checkRow } from './import-row';
import { ParsedSheet, cellText, parseSheet } from './import-sheet';

type Db = Pick<PrismaService, 'trainee' | 'users'>;

export type RowOutcome =
  | 'VALID'
  | 'CLEANED'
  | 'WARNING'
  | 'REJECTED'
  | 'EXISTING_IN_SYSTEM'
  | 'DUPLICATE_IN_FILE';

const IMPORTABLE: RowOutcome[] = ['VALID', 'CLEANED', 'WARNING'];

export interface ImportRow extends CheckedRow {
  outcome: RowOutcome;
  /** DI-9: what the system already knows about this person. */
  statusInSystem: string;
}

interface Analysis {
  sheet: ParsedSheet;
  program: { id: string; name: string; totalHours: number | null };
  rows: ImportRow[];
}

export interface UploadedSheet {
  buffer: Buffer;
  originalname: string;
}

/** Same key for one import at a time (pg_advisory_xact_lock). */
const IMPORT_LOCK_KEY = 4_404_044;
const CHUNK = 500;
/** 3 + "." + 84 + "_mcctest" = 96, so a number up to 9999 still fits in 100. */
const USERNAME_LAST_MAX = 84;

function chunks<T>(items: T[], size = CHUNK): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size)
    out.push(items.slice(i, i + size));
  return out;
}

function nameKey(text: string): string {
  return text.replace(/\s+/g, ' ').trim().toLowerCase();
}

function personKey(last: string, first: string, dob: string): string {
  return `${nameKey(last)}|${nameKey(first)}|${dob}`;
}

const STATUS_TEXT: Record<string, string> = {
  PENDING: 'Pending',
  ENROLLED: 'Enrolled',
  WITHDRAWN: 'Withdrawn',
  COMPLETED: 'Completed',
  DROPPED: 'Dropped',
};

/** multer reads the file name as latin1; browsers send UTF-8. */
function fileNameOf(file: UploadedSheet): string {
  const name = Buffer.from(file.originalname ?? '', 'latin1').toString('utf8');
  return (name || 'upload.xlsx').slice(0, 255);
}

@Injectable()
export class DataImportService {
  constructor(private readonly prisma: PrismaService) {}

  /** Parses and checks the file; nothing is saved. */
  async preview(file: UploadedSheet) {
    const analysis = await this.analyze(file, this.prisma);
    const counts = this.count(analysis.rows, analysis.sheet.skippedRows.length);
    return {
      fileName: fileNameOf(file),
      sheetName: analysis.sheet.sheetName,
      title: analysis.sheet.title,
      program: {
        name: analysis.program.name,
        totalHours: analysis.program.totalHours,
      },
      ignoredColumns: analysis.sheet.ignoredHeaders,
      skippedRows: analysis.sheet.skippedRows,
      counts,
      rows: analysis.rows.map((row) => ({
        excelRow: row.excelRow,
        outcome: row.outcome,
        statusInSystem: row.statusInSystem,
        issues: row.issues,
        ...row.shown,
      })),
    };
  }

  /**
   * Checks the file again and inserts every importable row in one
   * transaction, with the history entry. If anything fails, nothing stays.
   */
  async confirm(file: UploadedSheet, adminId: string) {
    const sheet = await parseSheet(file.buffer);
    const program = await this.findProgram(sheet);
    const checked = sheet.rows.map((row) =>
      checkRow(row, { programHours: program.totalHours, today: new Date() }),
    );
    const passwordHash = await bcrypt.hash(DEFAULT_TRAINEE_PASSWORD, 12);

    const result = await this.prisma.$transaction(
      async (tx) => {
        // One import at a time, so two uploads of the same file cannot both
        // pass the duplicate check.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(${IMPORT_LOCK_KEY})`;
        const rows = await this.classify(tx, checked);
        const toInsert = rows.filter((row) => IMPORTABLE.includes(row.outcome));
        if (toInsert.length === 0) {
          throw new BadRequestException('No row of this file can be imported.');
        }
        const usernames = await this.usernames(tx, toInsert);

        const users: Prisma.usersCreateManyInput[] = [];
        const trainees: Prisma.traineeCreateManyInput[] = [];
        const beneficiaries: Prisma.trainee_beneficiariesCreateManyInput[] = [];
        toInsert.forEach((row, index) => {
          const t = row.trainee!;
          const userId = randomUUID();
          const traineeId = randomUUID();
          users.push({
            id: userId,
            system_id: usernames[index],
            first_name: t.firstName,
            middle_name: t.middleName,
            last_name: t.lastName,
            password_hash: passwordHash,
            role: 'TRAINEE',
            // Stored as history: the user row holds the name, but the
            // account cannot log in until someone switches it on.
            is_active: false,
          });
          trainees.push({
            id: traineeId,
            users_id: userId,
            contact_number: t.contactNumber,
            street_address: t.streetAddress,
            barangay: t.barangay,
            municipality: t.municipality,
            district: t.district,
            province: t.province,
            gender: t.gender,
            date_of_birth: new Date(`${t.dateOfBirth}T00:00:00Z`),
            place_of_birth: t.placeOfBirth,
            citizenship: t.citizenship,
            mother_name: t.motherName,
            father_name: t.fatherName,
            civil_status: t.civilStatus,
            highest_education: t.highestEducation,
            pwd: t.pwd,
            employment_status: t.employmentStatus,
            // Rule 9: the template has no employment type column.
            employment_type: 'NA',
          });
          if (t.beneficiary) {
            beneficiaries.push({
              trainee_id: traineeId,
              first_name: t.beneficiary.firstName,
              middle_name: t.beneficiary.middleName,
              last_name: t.beneficiary.lastName,
              relationship: t.beneficiary.relationship,
              contact_number: t.beneficiary.contactNumber,
              address: t.beneficiary.address,
              id_number: t.beneficiary.idNumber,
            });
          }
        });
        for (const part of chunks(users)) {
          await tx.users.createMany({ data: part });
        }
        for (const part of chunks(trainees)) {
          await tx.trainee.createMany({ data: part });
        }
        for (const part of chunks(beneficiaries)) {
          await tx.trainee_beneficiaries.createMany({ data: part });
        }

        const counts = this.count(rows, sheet.skippedRows.length);
        const history = await tx.data_import_history.create({
          data: {
            imported_by: adminId,
            file_name: fileNameOf(file),
            program_name: program.name,
            total_rows: rows.length,
            inserted_count: toInsert.length,
            rejected_count: rows.length - toInsert.length,
          },
          select: { id: true, imported_at: true },
        });
        return {
          history,
          counts,
          inserted: toInsert.length,
          notImported: rows.length - toInsert.length,
        };
      },
      { maxWait: 10000, timeout: 120000 },
    );

    return {
      id: result.history.id,
      importedAt: result.history.imported_at,
      fileName: fileNameOf(file),
      program: program.name,
      inserted: result.inserted,
      notImported: result.notImported,
      counts: result.counts,
    };
  }

  /** The rows that will not be imported, with the reasons, as .xlsx. */
  async rejectedRowsWorkbook(file: UploadedSheet): Promise<Buffer> {
    const analysis = await this.analyze(file, this.prisma);
    const rejected = analysis.rows.filter(
      (row) => !IMPORTABLE.includes(row.outcome),
    );
    const byRow = new Map(
      analysis.sheet.rows.map((row) => [row.excelRow, row]),
    );

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Rejected rows');
    const headers = analysis.sheet.columns.map(
      (column) => column.header || `Column ${column.col}`,
    );
    sheet.addRow(['Excel row', 'Why it was not imported', ...headers]);
    sheet.getRow(1).font = { bold: true };
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
    for (const row of rejected) {
      const reason = row.issues
        .filter(
          (issue) => issue.level === 'error' || issue.field === 'duplicate',
        )
        .map((issue) => issue.message)
        .join('; ');
      // Every original value is written as plain text: a name such as
      // "=HYPERLINK(...)" stays text and is never run as a formula.
      const cells = (byRow.get(row.excelRow)?.cells ?? []).map((value) =>
        cellText(value),
      );
      sheet.addRow([row.excelRow, reason, ...cells]);
    }
    sheet.getColumn(2).width = 60;
    for (let c = 3; c <= headers.length + 2; c += 1)
      sheet.getColumn(c).width = 18;
    return Buffer.from(await workbook.xlsx.writeBuffer());
  }

  async history(page: number, limit: number) {
    const [total, items] = await this.prisma.$transaction([
      this.prisma.data_import_history.count(),
      this.prisma.data_import_history.findMany({
        orderBy: [{ imported_at: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          imported_at: true,
          file_name: true,
          program_name: true,
          total_rows: true,
          inserted_count: true,
          rejected_count: true,
          users: {
            select: { first_name: true, last_name: true, system_id: true },
          },
        },
      }),
    ]);
    return {
      total,
      page,
      limit,
      items: items.map((item) => ({
        id: item.id,
        importedAt: item.imported_at,
        importedBy: `${item.users.first_name} ${item.users.last_name}`.trim(),
        importedByUsername: item.users.system_id,
        fileName: item.file_name,
        program: item.program_name,
        totalRows: item.total_rows,
        inserted: item.inserted_count,
        rejected: item.rejected_count,
      })),
    };
  }

  private async analyze(file: UploadedSheet, db: Db): Promise<Analysis> {
    const sheet = await parseSheet(file.buffer);
    const program = await this.findProgram(sheet);
    const checked = sheet.rows.map((row) =>
      checkRow(row, { programHours: program.totalHours, today: new Date() }),
    );
    return { sheet, program, rows: await this.classify(db, checked) };
  }

  /** Rule 11: the program named in the title must exist. */
  private async findProgram(sheet: ParsedSheet) {
    const program = await this.prisma.programs.findFirst({
      where: { name: { equals: sheet.programName, mode: 'insensitive' } },
      select: { id: true, name: true, total_training_hours: true },
    });
    if (!program) {
      throw new BadRequestException(
        `The program "${sheet.programName}" in the title "${sheet.title}" is not in the system. Add the program first or fix the title.`,
      );
    }
    return {
      id: program.id,
      name: program.name,
      totalHours:
        program.total_training_hours === null
          ? null
          : Number(program.total_training_hours),
    };
  }

  /**
   * Adds the duplicate checks and the outcome. A duplicate is the same last
   * name, first name and date of birth after cleaning (rule 6).
   */
  private async classify(db: Db, checked: CheckedRow[]): Promise<ImportRow[]> {
    const lastNames = [
      ...new Set(
        checked.filter((r) => r.trainee).map((r) => r.trainee!.lastName),
      ),
    ];
    const byPerson = new Map<string, { username: string; status: string }>();
    const byName = new Map<string, string>();
    for (const part of chunks(lastNames)) {
      const found = await db.trainee.findMany({
        where: {
          users: { is: { last_name: { in: part, mode: 'insensitive' } } },
        },
        select: {
          date_of_birth: true,
          users: {
            select: { first_name: true, last_name: true, system_id: true },
          },
          enrollments: {
            orderBy: { enrolled_at: 'desc' },
            take: 1,
            select: {
              enrollment_status: true,
              batch: {
                select: {
                  batch_name: true,
                  programs: { select: { name: true } },
                },
              },
            },
          },
        },
      });
      for (const trainee of found) {
        if (!trainee.users) continue;
        const latest = trainee.enrollments[0];
        const status = latest
          ? `${STATUS_TEXT[latest.enrollment_status] ?? latest.enrollment_status} in ${latest.batch.batch_name} (${latest.batch.programs.name})`
          : 'In the system, no enrollments';
        const username = trainee.users.system_id ?? '';
        const dob = trainee.date_of_birth.toISOString().slice(0, 10);
        byPerson.set(
          personKey(trainee.users.last_name, trainee.users.first_name, dob),
          {
            username,
            status,
          },
        );
        byName.set(
          `${nameKey(trainee.users.last_name)}|${nameKey(trainee.users.first_name)}`,
          username,
        );
      }
    }

    const firstInFile = new Map<string, number>();
    return checked.map((row) => {
      const issues: RowIssue[] = [...row.issues];
      const hasError = issues.some((issue) => issue.level === 'error');
      if (hasError || !row.trainee) {
        return { ...row, issues, outcome: 'REJECTED', statusInSystem: '' };
      }
      const t = row.trainee;
      const key = personKey(t.lastName, t.firstName, t.dateOfBirth);
      const existing = byPerson.get(key);
      if (existing) {
        issues.unshift({
          field: 'duplicate',
          level: 'error',
          message: `Already in the system as ${existing.username} (same name and date of birth); not imported again`,
        });
        return {
          ...row,
          issues,
          outcome: 'EXISTING_IN_SYSTEM',
          statusInSystem: existing.status,
        };
      }
      const earlier = firstInFile.get(key);
      if (earlier !== undefined) {
        issues.unshift({
          field: 'duplicate',
          level: 'error',
          message: `Same trainee as Excel row ${earlier} in this file; only the first one is imported`,
        });
        return {
          ...row,
          issues,
          outcome: 'DUPLICATE_IN_FILE',
          statusInSystem: 'New trainee, no enrollments',
        };
      }
      firstInFile.set(key, row.excelRow);
      const sameName = byName.get(
        `${nameKey(t.lastName)}|${nameKey(t.firstName)}`,
      );
      if (sameName !== undefined) {
        issues.push({
          field: 'duplicate',
          level: 'warning',
          message: `Same name as ${sameName} in the system but a different date of birth; imported as a new trainee`,
        });
      }
      const outcome: RowOutcome = issues.some((i) => i.level === 'warning')
        ? 'WARNING'
        : issues.some((i) => i.level === 'cleaned')
          ? 'CLEANED'
          : 'VALID';
      return {
        ...row,
        issues,
        outcome,
        statusInSystem: 'New trainee, no enrollments',
      };
    });
  }

  /** first3.lastname_mcctest, numbered on collision, as at enrollment. */
  private async usernames(db: Db, rows: ImportRow[]): Promise<string[]> {
    const bases = rows.map((row) => {
      const first = toUsernamePart(row.trainee!.firstName).slice(0, 3) || 'trn';
      // users.system_id is 100 characters: leave room for "abc.", "_mcctest"
      // and a number.
      const last =
        toUsernamePart(row.trainee!.lastName).slice(0, USERNAME_LAST_MAX) ||
        'trainee';
      return `${first}.${last}_mcctest`;
    });
    const taken = new Set<string>();
    for (const part of chunks([...new Set(bases)], 200)) {
      const users = await db.users.findMany({
        where: {
          OR: part.map((base) => ({ system_id: { startsWith: base } })),
        },
        select: { system_id: true },
      });
      users.forEach((user) => user.system_id && taken.add(user.system_id));
    }
    return bases.map((base) => {
      let name = base;
      let suffix = 2;
      while (taken.has(name)) {
        name = `${base}${suffix}`;
        suffix += 1;
      }
      taken.add(name);
      return name;
    });
  }

  private count(rows: ImportRow[], skipped: number) {
    const counts = {
      total: rows.length,
      ready: 0,
      valid: 0,
      cleaned: 0,
      warnings: 0,
      rejected: 0,
      existing: 0,
      duplicates: 0,
      skipped,
    };
    for (const row of rows) {
      if (row.outcome === 'VALID') counts.valid += 1;
      if (row.outcome === 'CLEANED') counts.cleaned += 1;
      if (row.outcome === 'WARNING') counts.warnings += 1;
      if (row.outcome === 'REJECTED') counts.rejected += 1;
      if (row.outcome === 'EXISTING_IN_SYSTEM') counts.existing += 1;
      if (row.outcome === 'DUPLICATE_IN_FILE') counts.duplicates += 1;
    }
    counts.ready = counts.valid + counts.cleaned + counts.warnings;
    return counts;
  }
}
