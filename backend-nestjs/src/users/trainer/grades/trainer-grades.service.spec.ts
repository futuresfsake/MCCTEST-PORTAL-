import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { ResultDto } from './dto/grades.dto';
import { manilaToday, TrainerGradesService } from './trainer-grades.service';

const USER = '11111111-1111-4111-8111-111111111111';
const BATCH = '22222222-2222-4222-8222-222222222222';
const ENR = '33333333-3333-4333-8333-333333333333';
const OUT = '44444444-4444-4444-8444-444444444444';
const SEEN = '2026-11-20T01:00:00.000Z';

const batchRow = {
  id: BATCH,
  batch_name: 'Batch 1',
  batch_status: 'ONGOING',
  start_date: new Date('2026-01-10T00:00:00.000Z'),
  end_date: new Date('2027-12-10T00:00:00.000Z'),
  program_id: 'program-1',
  programs: { name: 'Welding NC II' },
};

const currentRow = (status: string) => ({
  id: 'row-1',
  enrollment_id: ENR,
  learning_outcome_id: OUT,
  status,
  assessment_method: 'PRACTICAL',
  date_checked: new Date('2026-02-01T00:00:00.000Z'),
  remarks: null,
  updated_at: new Date(SEEN),
});

const item = (overrides: Partial<ResultDto> = {}): ResultDto => ({
  enrollmentId: ENR,
  outcomeId: OUT,
  status: 'PASSED',
  method: 'PRACTICAL',
  dateChecked: '2026-02-01',
  remarks: null,
  reason: null,
  expectedUpdatedAt: null,
  ...overrides,
});

describe('TrainerGradesService.save', () => {
  const prisma = {
    $transaction: jest.fn(),
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn(),
    batch: { findFirst: jest.fn(), findMany: jest.fn() },
    competency: { findMany: jest.fn() },
    enrollments: { findMany: jest.fn(), findFirst: jest.fn() },
    learning_outcome: { findMany: jest.fn() },
    trainee_outcome_status: { findMany: jest.fn() },
    outcome_assessment_history: {
      groupBy: jest.fn(),
      createMany: jest.fn(),
      findMany: jest.fn(),
    },
  };
  let service: TrainerGradesService;

  const history = () => {
    const calls = prisma.outcome_assessment_history.createMany.mock.calls as [
      { data: Record<string, unknown>[] },
    ][];
    return calls[0][0].data;
  };

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation(
      (run: (tx: typeof prisma) => unknown) => run(prisma),
    );
    prisma.batch.findFirst.mockResolvedValue(batchRow);
    prisma.competency.findMany.mockResolvedValue([]);
    prisma.enrollments.findMany.mockResolvedValue([
      {
        id: ENR,
        enrollment_status: 'ENROLLED',
        trainee: { users: null },
      },
    ]);
    prisma.learning_outcome.findMany.mockResolvedValue([
      { is_active: true, competency: { is_active: true } },
    ]);
    prisma.trainee_outcome_status.findMany.mockResolvedValue([]);
    prisma.outcome_assessment_history.groupBy.mockResolvedValue([]);
    service = new TrainerGradesService(prisma as never);
  });

  const save = (...results: ResultDto[]) =>
    service.save(USER, BATCH, { results });

  const refuses = async (
    promise: Promise<unknown>,
    error: new (...args: never[]) => Error,
  ) => {
    await expect(promise).rejects.toThrow(error);
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
    expect(prisma.outcome_assessment_history.createMany).not.toHaveBeenCalled();
  };

  it('saves a first result as attempt 1 by the logged-in trainer', async () => {
    await expect(save(item())).resolves.toMatchObject({ saved: 1 });

    // The batch row, then a shared lock on the program row.
    const locks = prisma.$queryRaw.mock.calls as [TemplateStringsArray][];
    expect(locks.map(([sql]) => sql.join('?'))).toEqual([
      expect.stringMatching(/FROM batch .* FOR UPDATE/),
      expect.stringMatching(/FROM programs .* FOR SHARE/),
    ]);
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(history()).toEqual([
      expect.objectContaining({
        attempt_number: 1,
        status: 'PASSED',
        assessed_by: USER,
        reason: null,
      }),
    ]);
  });

  it('only looks at the trainer’s own batch', async () => {
    prisma.batch.findFirst.mockResolvedValue(null);

    await refuses(save(item()), NotFoundException);
    expect(prisma.batch.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: BATCH, trainer: { user_id: USER } },
      }),
    );
  });

  it.each(['OPEN', 'CLOSED', 'CANCELLED'])(
    'refuses a %s batch',
    async (batch_status) => {
      prisma.batch.findFirst.mockResolvedValue({ ...batchRow, batch_status });
      await refuses(save(item()), ConflictException);
    },
  );

  it('refuses a date in the future', async () => {
    const tomorrow = manilaToday(new Date(Date.now() + 2 * 86_400_000));
    await refuses(save(item({ dateChecked: tomorrow })), BadRequestException);
  });

  it('refuses a date before the batch starts', async () => {
    await refuses(
      save(item({ dateChecked: '2026-01-09' })),
      BadRequestException,
    );
  });

  it('refuses a trainee of another batch', async () => {
    prisma.enrollments.findMany.mockResolvedValue([]);
    await refuses(save(item()), BadRequestException);
  });

  it('refuses a trainee who is not enrolled', async () => {
    prisma.enrollments.findMany.mockResolvedValue([
      { id: ENR, enrollment_status: 'WITHDRAWN' },
    ]);
    await refuses(save(item()), BadRequestException);
  });

  it('refuses an outcome of another program', async () => {
    prisma.learning_outcome.findMany.mockResolvedValue([]);
    await refuses(save(item()), BadRequestException);
  });

  it.each([
    [{ is_active: false, competency: { is_active: true } }],
    [{ is_active: true, competency: { is_active: false } }],
  ])('refuses a retired outcome or competency', async (row) => {
    prisma.learning_outcome.findMany.mockResolvedValue([row]);
    await refuses(save(item()), ConflictException);
  });

  it('locks the program before it reads the outcomes', async () => {
    await save(item());

    expect(prisma.$queryRaw.mock.invocationCallOrder[1]).toBeLessThan(
      prisma.learning_outcome.findMany.mock.invocationCallOrder[0],
    );
  });

  it('refuses the same trainee and outcome twice in one save', async () => {
    await refuses(save(item(), item()), BadRequestException);
  });

  it('refuses a result that appeared since the page was loaded', async () => {
    prisma.trainee_outcome_status.findMany.mockResolvedValue([
      currentRow('FAILED'),
    ]);
    await refuses(save(item()), ConflictException);
  });

  it('refuses a result that changed since the page was loaded', async () => {
    prisma.trainee_outcome_status.findMany.mockResolvedValue([
      currentRow('FAILED'),
    ]);
    await refuses(
      save(item({ expectedUpdatedAt: '2026-11-19T01:00:00.000Z' })),
      ConflictException,
    );
  });

  it('writes nothing when nothing changed', async () => {
    prisma.trainee_outcome_status.findMany.mockResolvedValue([
      currentRow('PASSED'),
    ]);

    await expect(
      save(item({ expectedUpdatedAt: SEEN })),
    ).resolves.toMatchObject({ saved: 0 });
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
    expect(prisma.outcome_assessment_history.createMany).not.toHaveBeenCalled();
  });

  it('needs a reason to change a Competent result', async () => {
    prisma.trainee_outcome_status.findMany.mockResolvedValue([
      currentRow('PASSED'),
    ]);
    await refuses(
      save(item({ status: 'FAILED', expectedUpdatedAt: SEEN, reason: 'no' })),
      BadRequestException,
    );
  });

  it('records the reason and the next attempt number', async () => {
    prisma.trainee_outcome_status.findMany.mockResolvedValue([
      currentRow('PASSED'),
    ]);
    prisma.outcome_assessment_history.groupBy.mockResolvedValue([
      {
        enrollment_id: ENR,
        learning_outcome_id: OUT,
        _max: { attempt_number: 2 },
      },
    ]);

    await save(
      item({
        status: 'FAILED',
        expectedUpdatedAt: SEEN,
        reason: 'Wrong trainee graded',
      }),
    );

    expect(history()[0]).toMatchObject({
      attempt_number: 3,
      reason: 'Wrong trainee graded',
    });
  });

  it('allows reassessing Not Yet Competent without a reason', async () => {
    prisma.trainee_outcome_status.findMany.mockResolvedValue([
      currentRow('FAILED'),
    ]);
    await expect(
      save(item({ expectedUpdatedAt: SEEN, reason: 'ignored here' })),
    ).resolves.toMatchObject({ saved: 1 });
    expect(history()[0]).toMatchObject({ reason: null });
  });

  it('returns 404 for a trainee outside the batch', async () => {
    prisma.enrollments.findFirst.mockResolvedValue(null);
    await expect(service.trainee(USER, BATCH, ENR)).rejects.toThrow(
      NotFoundException,
    );
  });

  describe('exportCsv', () => {
    it('exports the trainer’s own batch, including a closed one, and writes nothing', async () => {
      prisma.batch.findFirst.mockResolvedValue({
        ...batchRow,
        batch_name: 'Cookery 2026 Batch A',
        batch_status: 'CLOSED',
      });

      const file = await service.exportCsv(USER, BATCH);

      expect(prisma.batch.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: BATCH, trainer: { user_id: USER } },
        }),
      );
      expect(file.fileName).toBe(
        `Cookery-2026-Batch-A_grades_${manilaToday()}.csv`,
      );
      expect(file.content.startsWith('\uFEFF"System ID"')).toBe(true);
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
      expect(
        prisma.outcome_assessment_history.createMany,
      ).not.toHaveBeenCalled();
    });

    it('refuses another trainer’s batch', async () => {
      prisma.batch.findFirst.mockResolvedValue(null);

      await expect(service.exportCsv(USER, BATCH)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});

describe('manilaToday', () => {
  it('uses the date in Manila, not UTC', () => {
    expect(manilaToday(new Date('2026-11-30T17:00:00.000Z'))).toBe(
      '2026-12-01',
    );
  });
});
