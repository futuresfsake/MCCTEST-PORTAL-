import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { TrainerCompetenciesService } from './trainer-competencies.service';

const USER = '11111111-1111-4111-8111-111111111111';
const PROGRAM = '22222222-2222-4222-8222-222222222222';
const COMP = '33333333-3333-4333-8333-333333333333';
const OUT = '44444444-4444-4444-8444-444444444444';
const SEEN = '2026-11-20T01:00:00.000Z';

const competencyRow = {
  competency_id: COMP,
  competency_code: 'BC1',
  competency_title: 'Communicate',
  source_reference: null,
  is_active: true,
  updated_at: new Date(SEEN),
  competency_category: { category_name: 'BASIC' },
};

const edit = {
  category: 'BASIC' as const,
  code: 'BC1',
  title: 'Communicate at work',
  expectedUpdatedAt: SEEN,
};

describe('TrainerCompetenciesService', () => {
  const prisma = {
    $transaction: jest.fn(),
    $queryRaw: jest.fn(),
    programs: { findFirst: jest.fn(), findMany: jest.fn() },
    competency: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      aggregate: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    competency_category: { findFirst: jest.fn() },
    learning_outcome: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    competency_setup_history: { createMany: jest.fn() },
  };
  let service: TrainerCompetenciesService;

  const history = () => {
    const calls = prisma.competency_setup_history.createMany.mock.calls as [
      { data: Record<string, unknown>[] },
    ][];
    return calls[0][0].data;
  };

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation(
      (run: (tx: typeof prisma) => unknown) => run(prisma),
    );
    prisma.programs.findFirst.mockResolvedValue({
      id: PROGRAM,
      name: 'Welding',
      program_code: 'W',
    });
    prisma.competency.findFirst.mockImplementation(
      (args: { where: { programs?: unknown } }) =>
        Promise.resolve(args.where.programs ? { program_id: PROGRAM } : null),
    );
    prisma.competency.findUnique.mockResolvedValue(competencyRow);
    prisma.competency.findMany.mockResolvedValue([]);
    prisma.competency_category.findFirst.mockResolvedValue({
      category_id: 'cat',
    });
    prisma.learning_outcome.findFirst.mockResolvedValue(null);
    prisma.learning_outcome.findMany.mockResolvedValue([]);
    service = new TrainerCompetenciesService(prisma as never);
  });

  const writesNothing = () => {
    expect(prisma.competency.update).not.toHaveBeenCalled();
    expect(prisma.competency.delete).not.toHaveBeenCalled();
    expect(prisma.competency_setup_history.createMany).not.toHaveBeenCalled();
  };

  it('returns 404 for a program the trainer does not teach', async () => {
    prisma.programs.findFirst.mockResolvedValue(null);

    await expect(service.structure(USER, PROGRAM)).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.programs.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: PROGRAM,
          batch: {
            some: {
              trainer: { user_id: USER },
              batch_status: { not: 'CANCELLED' },
            },
          },
        },
      }),
    );
  });

  it('returns 404 for another program’s competency', async () => {
    prisma.competency.findFirst.mockResolvedValue(null);

    await expect(service.updateCompetency(USER, COMP, edit)).rejects.toThrow(
      NotFoundException,
    );
    writesNothing();
  });

  it('refuses a stale edit', async () => {
    await expect(
      service.updateCompetency(USER, COMP, {
        ...edit,
        expectedUpdatedAt: '2026-11-19T01:00:00.000Z',
      }),
    ).rejects.toThrow(ConflictException);
    writesNothing();
  });

  it('writes nothing when an edit changes nothing', async () => {
    await service.updateCompetency(USER, COMP, {
      ...edit,
      title: 'Communicate',
    });
    writesNothing();
  });

  it('saves an edit with the old and new values', async () => {
    await service.updateCompetency(USER, COMP, edit);

    expect(prisma.competency.update).toHaveBeenCalledTimes(1);
    expect(history()[0]).toMatchObject({
      change_type: 'EDITED',
      changed_by: USER,
      program_id: PROGRAM,
      old_values: { title: 'Communicate' },
      new_values: { title: 'Communicate at work' },
    });
  });

  it.each(['BC1', 'bc1', 'Bc1'])(
    'refuses a code already used in the program, written %s',
    async (used) => {
      prisma.competency.findMany.mockResolvedValue([
        { competency_code: used, is_active: true },
      ]);

      await expect(
        service.createCompetency(USER, PROGRAM, edit),
      ).rejects.toThrow('already used');
      expect(prisma.competency.create).not.toHaveBeenCalled();
    },
  );

  it('does not treat _ in a code as any character', async () => {
    prisma.competency.findMany.mockResolvedValueOnce([
      { competency_code: 'BC1', is_active: true },
    ]);
    prisma.competency.aggregate.mockResolvedValue({ _max: { sort_order: 1 } });
    prisma.competency.create.mockResolvedValue({ competency_id: COMP });

    await service.createCompetency(USER, PROGRAM, { ...edit, code: 'B_1' });

    expect(prisma.competency.create).toHaveBeenCalledTimes(1);
  });

  it('lets a competency change the capitals of its own code', async () => {
    await service.updateCompetency(USER, COMP, { ...edit, code: 'bc1' });

    expect(prisma.competency.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { program_id: PROGRAM, competency_id: { not: COMP } },
      }),
    );
    expect(prisma.competency.update).toHaveBeenCalledTimes(1);
  });

  it('locks the program row before it checks for results', async () => {
    await service.deleteCompetency(USER, COMP);

    const [sql] = (prisma.$queryRaw.mock.calls as [TemplateStringsArray][])[0];
    expect(sql.join('?')).toMatch(/FROM programs .* FOR UPDATE/);
    expect(prisma.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      prisma.learning_outcome.findFirst.mock.invocationCallOrder[0],
    );
  });

  it('refuses to delete a competency with results', async () => {
    prisma.learning_outcome.findFirst.mockResolvedValue({
      learning_outcome_id: OUT,
    });

    await expect(service.deleteCompetency(USER, COMP)).rejects.toThrow(
      ConflictException,
    );
    writesNothing();
  });

  it('checks both current results and past attempts before a delete', async () => {
    await service.deleteCompetency(USER, COMP);

    expect(prisma.learning_outcome.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          competency_id: COMP,
          OR: [
            { trainee_outcome_status: { some: {} } },
            { assessment_history: { some: {} } },
          ],
        },
      }),
    );
    expect(prisma.competency.delete).toHaveBeenCalledTimes(1);
  });

  it('refuses to retire what is already retired', async () => {
    prisma.competency.findUnique.mockResolvedValue({
      ...competencyRow,
      is_active: false,
    });

    await expect(
      service.setCompetencyActive(USER, COMP, false),
    ).rejects.toThrow(ConflictException);
    writesNothing();
  });

  it('refuses a new outcome in a retired competency', async () => {
    prisma.competency.findUnique.mockResolvedValue({
      ...competencyRow,
      is_active: false,
    });

    await expect(
      service.createOutcome(USER, COMP, { number: 1, description: 'x' }),
    ).rejects.toThrow('retired');
  });

  it('refuses an order that does not list every item', async () => {
    prisma.competency.findMany.mockResolvedValue([
      {
        competency_id: COMP,
        competency_code: 'BC1',
        sort_order: 1,
        learning_outcome: [],
      },
    ]);

    await expect(
      service.reorder(USER, PROGRAM, { competencies: [] }),
    ).rejects.toThrow(ConflictException);
    writesNothing();
  });

  it('records each outcome deleted with its competency', async () => {
    prisma.learning_outcome.findMany.mockResolvedValue([
      {
        learning_outcome_id: OUT,
        outcome_number: 1,
        outcome_description: 'One',
      },
    ]);

    await service.deleteCompetency(USER, COMP);

    expect(history().map((h) => [h.entity_type, h.change_type])).toEqual([
      ['OUTCOME', 'DELETED'],
      ['COMPETENCY', 'DELETED'],
    ]);
    expect(history()[0]).toMatchObject({
      entity_id: OUT,
      old_values: { competency: 'BC1', number: 1, description: 'One' },
    });
  });

  it('refuses to reactivate an outcome of a retired competency', async () => {
    prisma.learning_outcome.findFirst.mockResolvedValue({
      competency: { program_id: PROGRAM },
    });
    prisma.learning_outcome.findUnique.mockResolvedValue({
      learning_outcome_id: OUT,
      outcome_number: 1,
      outcome_description: 'One',
      is_active: false,
      competency: { competency_code: 'BC1', is_active: false },
    });

    await expect(service.setOutcomeActive(USER, OUT, true)).rejects.toThrow(
      'Reactivate it first',
    );
    expect(prisma.learning_outcome.update).not.toHaveBeenCalled();
    writesNothing();
  });

  it('reports a result saved during a delete as having results', async () => {
    prisma.competency.delete.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('foreign key', {
        code: 'P2003',
        clientVersion: 'test',
      }),
    );

    await expect(service.deleteCompetency(USER, COMP)).rejects.toThrow(
      'cannot be deleted',
    );
  });

  describe('reorder history', () => {
    const OTHER = '55555555-5555-4555-8555-555555555555';
    const competency = (
      id: string,
      code: string,
      category: string,
      sort: number,
      outcomes: {
        learning_outcome_id: string;
        outcome_number: number;
        sort_order: number;
      }[] = [],
    ) => ({
      competency_id: id,
      competency_code: code,
      sort_order: sort,
      competency_category: { category_name: category },
      learning_outcome: outcomes,
    });

    it('renumbers without a history row when no item changed place in its list', async () => {
      // CORE was added first, so it holds number 1 while the screen lists BASIC first.
      prisma.competency.findMany.mockResolvedValueOnce([
        competency(COMP, 'C1', 'CORE', 1),
        competency(OTHER, 'B1', 'BASIC', 2),
      ]);

      await service.reorder(USER, PROGRAM, {
        competencies: [
          { competencyId: OTHER, outcomeIds: [] },
          { competencyId: COMP, outcomeIds: [] },
        ],
      });

      expect(prisma.competency.update).toHaveBeenCalledTimes(2);
      expect(prisma.competency_setup_history.createMany).not.toHaveBeenCalled();
    });

    it('closes gaps in outcome numbers without a history row', async () => {
      const A = '88888888-8888-4888-8888-888888888888';
      const B = '99999999-9999-4999-8999-999999999999';
      // An outcome between them was deleted, so the numbers are 1 and 3.
      prisma.competency.findMany.mockResolvedValueOnce([
        competency(COMP, 'B1', 'BASIC', 1, [
          { learning_outcome_id: A, outcome_number: 1, sort_order: 1 },
          { learning_outcome_id: B, outcome_number: 3, sort_order: 3 },
        ]),
      ]);

      await service.reorder(USER, PROGRAM, {
        competencies: [{ competencyId: COMP, outcomeIds: [A, B] }],
      });

      expect(prisma.learning_outcome.update).toHaveBeenCalledTimes(1);
      expect(prisma.competency_setup_history.createMany).not.toHaveBeenCalled();
    });

    it('records only the items that moved in their list', async () => {
      const A = '66666666-6666-4666-8666-666666666666';
      const B = '77777777-7777-4777-8777-777777777777';
      prisma.competency.findMany.mockResolvedValueOnce([
        competency(COMP, 'B1', 'BASIC', 1, [
          { learning_outcome_id: A, outcome_number: 1, sort_order: 1 },
          { learning_outcome_id: B, outcome_number: 2, sort_order: 2 },
        ]),
        competency(OTHER, 'C1', 'CORE', 3),
      ]);

      await service.reorder(USER, PROGRAM, {
        competencies: [
          { competencyId: COMP, outcomeIds: [B, A] },
          { competencyId: OTHER, outcomeIds: [] },
        ],
      });

      expect(
        history().map((h) => [
          h.entity_type,
          h.entity_id,
          h.old_values,
          h.new_values,
        ]),
      ).toEqual([
        [
          'OUTCOME',
          B,
          { position: 2 },
          { competency: 'B1', number: 2, position: 1 },
        ],
        [
          'OUTCOME',
          A,
          { position: 1 },
          { competency: 'B1', number: 1, position: 2 },
        ],
      ]);
    });
  });
});
