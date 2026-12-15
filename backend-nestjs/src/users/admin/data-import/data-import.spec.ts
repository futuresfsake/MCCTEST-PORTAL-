import {
  BadRequestException,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import ExcelJS from 'exceljs';
import { RolesGuard } from '../../../auth/guards/roles.guard';
import { Role } from '../../../common/enums/role.enum';
import { DataImportController } from './data-import.controller';
import { DataImportService } from './data-import.service';
import type { UploadedSheet } from './data-import.service';
import { parseSheet } from './import-sheet';

// The real JwtAuthGuard pulls in an ESM-only package Jest can't load (TECH-01).
jest.mock('../../../auth/guards/jwt-auth.guard', () => ({
  JwtAuthGuard: class {},
}));

const HEADERS = [
  'No.',
  'Last Name',
  'First Name',
  'Middle Name',
  'Contact Number',
  'Street Address',
  'Barangay',
  'Municipality',
  'District',
  'Province',
  'Gender',
  'Place of Birth',
  'Date of Birth',
  'Mother’s Name',
  'Father’s Name',
  'Civil Status',
  'Highest Educational Attainment',
  'Employment Status',
  'Religion',
];

type Cell = string | number | Date | null;

/** One trainee row in HEADERS order; `changes` is keyed by header. */
function trainee(
  no: number,
  last: string,
  first: string,
  changes: Record<string, Cell> = {},
): Cell[] {
  const base: Record<string, Cell> = {
    'No.': no,
    'Last Name': last,
    'First Name': first,
    'Middle Name': 'Santos',
    'Contact Number': `0917123${String(no).padStart(4, '0')}`,
    'Street Address': '12 Rizal St.',
    Barangay: 'Poblacion',
    Municipality: 'Mandaue City',
    District: 'District 6',
    Province: 'Cebu',
    Gender: 'MALE',
    'Place of Birth': 'Cebu City',
    'Date of Birth': new Date('2000-05-17T00:00:00Z'),
    'Mother’s Name': 'Maria Cruz',
    'Father’s Name': 'Jose Cruz',
    'Civil Status': 'SINGLE',
    'Highest Educational Attainment': 'COLLEGE',
    'Employment Status': 'UNEMPLOYED',
    Religion: 'Catholic',
    ...changes,
  };
  return HEADERS.map((h) => base[h]);
}

async function workbook(
  rows: Cell[][],
  options: { title?: string; headers?: string[] } = {},
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Batch');
  ws.addRow([options.title ?? 'BATCH 71 AUTOCAD']);
  ws.addRow(options.headers ?? HEADERS);
  rows.forEach((r) => ws.addRow(r));
  return Buffer.from(await wb.xlsx.writeBuffer());
}

const upload = (buffer: Buffer, name = 'batch71.xlsx'): UploadedSheet =>
  ({ buffer, originalname: name, size: buffer.length }) as UploadedSheet;

describe('parseSheet', () => {
  it('reads the title, maps the headers and lists the ignored columns', async () => {
    const sheet = await parseSheet(
      await workbook([trainee(1, 'Reyes', 'Juan'), trainee(2, 'Cruz', 'Ana')]),
    );
    expect(sheet.programName).toBe('AUTOCAD');
    expect(sheet.rows.map((r) => r.excelRow)).toEqual([3, 4]);
    expect(sheet.rows[0].values.last).toBe('Reyes');
    expect(sheet.ignoredHeaders).toEqual(['Religion']);
  });

  it('skips a blank row between trainees and reports it', async () => {
    const sheet = await parseSheet(
      await workbook([
        trainee(1, 'Reyes', 'Juan'),
        [],
        trainee(2, 'Cruz', 'Ana'),
        [],
      ]),
    );
    expect(sheet.rows).toHaveLength(2);
    expect(sheet.skippedRows).toEqual([4]);
  });

  it('stops at the footer', async () => {
    const sheet = await parseSheet(
      await workbook([
        trainee(1, 'Reyes', 'Juan'),
        ['Total', null, null, null, null, null, null, null, null, null, 'M: 1'],
        ['Prepared by:', 'Registrar Name'],
        trainee(9, 'Signature', 'Line'),
      ]),
    );
    expect(sheet.rows.map((r) => r.excelRow)).toEqual([3]);
  });

  it('does not stop at a trainee row that has a footer word in it (audit F-3)', async () => {
    const sheet = await parseSheet(
      await workbook([
        trainee(1, 'Reyes', 'Juan', { 'Street Address': 'Total Village' }),
        // No birth date or contact: rejected later, but still a trainee row.
        trainee(2, 'Cruz', 'Ana', {
          Barangay: 'Legend Homes',
          'Date of Birth': null,
          'Contact Number': null,
        }),
        // A real surname in the name column: the birth date shows it is a trainee.
        trainee(3, 'Legend', 'Ben'),
        trainee(4, 'Lim', 'Ben'),
      ]),
    );
    expect(sheet.rows.map((r) => r.excelRow)).toEqual([3, 4, 5, 6]);
  });

  it('refuses a file missing a required column', async () => {
    const headers = HEADERS.filter((h) => h !== 'District');
    await expect(
      parseSheet(await workbook([trainee(1, 'Reyes', 'Juan')], { headers })),
    ).rejects.toThrow('The file has no column for: District');
  });

  it('refuses a file with headers but no trainees', async () => {
    await expect(parseSheet(await workbook([]))).rejects.toThrow(
      BadRequestException,
    );
  });
});

describe('DataImportService', () => {
  const program = {
    id: 'p1',
    name: 'AUTOCAD',
    total_training_hours: 160,
  };
  let prisma: {
    programs: { findFirst: jest.Mock };
    trainee: { findMany: jest.Mock; createMany: jest.Mock };
    users: { findMany: jest.Mock; createMany: jest.Mock };
    trainee_beneficiaries: { createMany: jest.Mock };
    data_import_history: { create: jest.Mock };
    $executeRaw: jest.Mock;
    $transaction: jest.Mock;
  };
  let service: DataImportService;

  beforeEach(() => {
    prisma = {
      programs: { findFirst: jest.fn().mockResolvedValue(program) },
      trainee: {
        findMany: jest.fn().mockResolvedValue([]),
        createMany: jest.fn(),
      },
      users: {
        findMany: jest.fn().mockResolvedValue([]),
        createMany: jest.fn(),
      },
      trainee_beneficiaries: { createMany: jest.fn() },
      data_import_history: {
        create: jest
          .fn()
          .mockResolvedValue({ id: 'h1', imported_at: new Date() }),
      },
      $executeRaw: jest.fn(),
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
      fn(prisma),
    );
    service = new DataImportService(prisma as never);
  });

  it('refuses a file whose program is not in the system', async () => {
    prisma.programs.findFirst.mockResolvedValue(null);
    const file = upload(
      await workbook([trainee(1, 'Reyes', 'Juan')], {
        title: 'BATCH 76 WELDING NC II',
      }),
    );
    await expect(service.preview(file)).rejects.toThrow(
      'The program "WELDING NC II"',
    );
  });

  it('flags trainees already in the system and repeats in the file, with the status from the system', async () => {
    prisma.trainee.findMany.mockResolvedValue([
      {
        date_of_birth: new Date('2000-05-17T00:00:00Z'),
        users: {
          first_name: 'Juan',
          last_name: 'Reyes',
          system_id: 'jua.reyes_mcctest',
        },
        enrollments: [
          {
            enrollment_status: 'DROPPED',
            batch: { batch_name: 'Batch 70', programs: { name: 'AUTOCAD' } },
          },
        ],
      },
      {
        date_of_birth: new Date('1990-01-01T00:00:00Z'),
        users: {
          first_name: 'Ana',
          last_name: 'Cruz',
          system_id: 'ana.cruz_mcctest',
        },
        enrollments: [],
      },
    ]);
    const preview = await service.preview(
      upload(
        await workbook([
          trainee(1, 'REYES', 'JUAN'),
          trainee(2, 'Lim', 'Ben'),
          trainee(3, 'Lim', 'Ben'),
          trainee(4, 'Cruz', 'Ana'),
        ]),
      ),
    );
    expect(preview.rows.map((r) => [r.outcome, r.statusInSystem])).toEqual([
      ['EXISTING_IN_SYSTEM', 'Dropped in Batch 70 (AUTOCAD)'],
      ['VALID', 'New trainee, no enrollments'],
      ['DUPLICATE_IN_FILE', 'New trainee, no enrollments'],
      ['WARNING', 'New trainee, no enrollments'],
    ]);
    expect(preview.counts).toMatchObject({
      ready: 2,
      existing: 1,
      duplicates: 1,
    });
    expect(prisma.trainee.createMany).not.toHaveBeenCalled();
  });

  it('confirm stores trainees as switched-off accounts with usernames that fit', async () => {
    const longLast = 'Abcdefghij'.repeat(9); // 90 letters
    prisma.users.findMany.mockResolvedValue([
      { system_id: 'jua.reyes_mcctest' },
    ]);
    const result = await service.confirm(
      upload(
        await workbook([
          trainee(1, 'Reyes', 'Juan'),
          trainee(2, longLast, 'Ana'),
          trainee(3, 'Lim', 'Ben', { 'Civil Status': 'Live-in' }),
        ]),
      ),
      'admin-1',
    );

    expect(prisma.$executeRaw).toHaveBeenCalled();
    const users = prisma.users.createMany.mock.calls[0][0].data;
    expect(users).toHaveLength(2);
    expect(
      users.every((u: { is_active: boolean }) => u.is_active === false),
    ).toBe(true);
    expect(users[0].system_id).toBe('jua.reyes_mcctest2');
    expect(users[1].system_id.length).toBeLessThanOrEqual(100);
    expect(prisma.trainee.createMany.mock.calls[0][0].data).toHaveLength(2);
    expect(prisma.data_import_history.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          imported_by: 'admin-1',
          file_name: 'batch71.xlsx',
          program_name: 'AUTOCAD',
          total_rows: 3,
          inserted_count: 2,
          rejected_count: 1,
        }),
      }),
    );
    expect(result).toMatchObject({ inserted: 2, notImported: 1 });
  });

  it('confirm refuses a file with nothing to import', async () => {
    await expect(
      service.confirm(
        upload(
          await workbook([
            trainee(1, 'Lim', 'Ben', { 'Civil Status': 'Live-in' }),
          ]),
        ),
        'admin-1',
      ),
    ).rejects.toThrow('No row of this file can be imported.');
    expect(prisma.data_import_history.create).not.toHaveBeenCalled();
  });
});

describe('DataImportController file check', () => {
  const service = { preview: jest.fn().mockResolvedValue('ok') };
  const controller = new DataImportController(service as never);
  const zip = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0, 0]);
  const ole = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0, 0]);

  it.each([
    ['no file', undefined, 'Choose an Excel file'],
    ['a csv', upload(Buffer.from('a,b\n1,2'), 'list.csv'), 'Only Excel files'],
    [
      'a csv renamed .xlsx',
      upload(Buffer.from('a,b\n1,2'), 'list.xlsx'),
      'Only Excel files',
    ],
    ['an old .xls', upload(ole, 'old.xls'), 'Save As'],
    ['a zip named .pdf', upload(zip, 'file.pdf'), 'Only Excel files'],
  ])('refuses %s', (_label, file, message) => {
    expect(() => controller.preview(file as UploadedSheet)).toThrow(message);
    expect(service.preview).not.toHaveBeenCalled();
  });

  it('passes an .xlsx on to the service', async () => {
    await expect(controller.preview(upload(zip))).resolves.toBe('ok');
  });
});

describe('DataImportController role access', () => {
  const guard = new RolesGuard();
  const handlers = ['preview', 'confirm', 'rejectedRows', 'history'] as const;

  it.each(handlers)('%s: only Admin is let in', (handler) => {
    for (const role of Object.values(Role)) {
      const context = {
        getClass: () => DataImportController,
        getHandler: () =>
          (
            DataImportController.prototype as unknown as Record<string, unknown>
          )[handler],
        switchToHttp: () => ({ getRequest: () => ({ user: { role } }) }),
      } as unknown as ExecutionContext;
      if (role === Role.ADMIN) expect(guard.canActivate(context)).toBe(true);
      else expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    }
  });
});
