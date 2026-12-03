import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { clearance_request_status_enum as Status } from '../generated/prisma/client';
import { ClearanceService } from './clearance.service';

const TRAINER_USER = '11111111-1111-4111-8111-111111111111';
const OTHER_TRAINER_USER = '22222222-2222-4222-8222-222222222222';
const REQUEST_ID = '55555555-5555-4555-8555-555555555555';
const BATCH_ID = '66666666-6666-4666-8666-666666666666';

const traineeUser = {
  first_name: 'Ana',
  middle_name: 'B',
  last_name: 'Cruz',
  system_id: 'TRN-ANA',
};

function listRow(overrides: Record<string, unknown> = {}) {
  return {
    id: REQUEST_ID,
    control_number: 'MCCTEST001',
    pipeline_status: Status.PENDING_VALIDATION,
    requested_at: new Date('2026-11-27T01:00:00.000Z'),
    enrollments: {
      id: 'e1',
      batch: { batch_name: 'Batch 1', programs: { name: 'Welding NCII' } },
      trainee: { users: traineeUser },
    },
    clearance: {
      clearance_certificate: [
        { other_specify: 'Good moral', certificate_type: { type: 'OTHER' } },
        { other_specify: null, certificate_type: { type: 'COC' } },
      ],
    },
    status_history: [],
    ...overrides,
  };
}

function detailRow(overrides: Record<string, unknown> = {}) {
  return {
    id: REQUEST_ID,
    control_number: 'MCCTEST001',
    pipeline_status: Status.PENDING_VALIDATION,
    requested_at: new Date('2026-11-27T01:00:00.000Z'),
    purpose_of_request: 'Job application',
    certified: true,
    certified_at: new Date('2026-11-27T01:00:00.000Z'),
    enrollments: {
      id: 'e1',
      enrollment_status: 'ENROLLED',
      batch: {
        batch_name: 'Batch 1',
        end_date: new Date('2026-11-20T00:00:00.000Z'),
        programs: { name: 'Welding NCII' },
        trainer: { users: { first_name: 'Ben', last_name: 'Reyes' } },
      },
      trainee: {
        contact_number: '09170000000',
        street_address: '1 Main St',
        barangay: 'Looc',
        municipality: 'Mandaue',
        province: 'Cebu',
        users: traineeUser,
      },
    },
    clearance: {
      clearance_status: 'PENDING',
      surrendered_id: false,
      schedule: null,
      date_released: null,
      trainer_validated_at: null,
      registrar_validated_at: null,
      encoder_processed_at: null,
      trainer_validator: null,
      registrar_validator: null,
      encoder_processor: null,
      users: null,
      trainer_remarks: null,
      trainer_hours_complete: false,
      trainer_assessments_complete: false,
      trainer_portfolio_submitted: false,
      trainer_tools_returned: false,
      clearance_certificate: [
        { other_specify: null, certificate_type: { type: 'COC' } },
      ],
    },
    status_history: [
      {
        id: 'h1',
        old_status: null,
        new_status: Status.PENDING_VALIDATION,
        changed_at: new Date('2026-11-27T01:00:00.000Z'),
        remarks: null,
        changed_by_user: {
          first_name: 'Ana',
          last_name: 'Cruz',
          role: 'TRAINEE',
        },
      },
    ],
    ...overrides,
  };
}

/**
 * What assertTrainerOwns reads: the request's batch, that batch's trainer, and
 * whether the logged-in trainer decided the request.
 */
function ownedBy(userId: string, decidedByCaller = false) {
  return {
    enrollments: { batch: { trainer: { user_id: userId } } },
    status_history: decidedByCaller ? [{ id: 'h-decision' }] : [],
  };
}

/** The trainer's own decision row: out of PENDING_VALIDATION, by this trainer. */
const OWN_DECISION = {
  changed_by: TRAINER_USER,
  old_status: Status.PENDING_VALIDATION,
  new_status: { in: [Status.TRAINER_VALIDATED, Status.REJECTED] },
};

/** Requests from the trainer's current batches, or ones they decided (#4). */
const READ_SCOPE = {
  OR: [
    { enrollments: { batch: { trainer: { user_id: TRAINER_USER } } } },
    { status_history: { some: OWN_DECISION } },
  ],
};

/** What trainerEvidence reads first: the program of the request's batch. */
function programWithHours(hours: number | null) {
  return {
    batch: {
      program_id: 'p1',
      programs: { total_training_hours: hours },
    },
  };
}

const allChecks = {
  hoursComplete: true,
  assessmentsComplete: true,
  portfolioSubmitted: true,
  toolsReturned: true,
};

describe('ClearanceService (trainer)', () => {
  const prisma = {
    $transaction: jest.fn(),
    request_form: {
      findFirst: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      updateMany: jest.fn(),
    },
    clearance: { update: jest.fn() },
    clearance_status_history: { create: jest.fn() },
    batch: { findMany: jest.fn() },
    enrollments: { findUniqueOrThrow: jest.fn() },
    attendance: { findMany: jest.fn() },
    competency: { findMany: jest.fn() },
    trainee_outcome_status: { findMany: jest.fn() },
  };
  const service = new ClearanceService(prisma as never);

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation((arg: unknown) =>
      typeof arg === 'function'
        ? (arg as (tx: unknown) => unknown)(prisma)
        : Promise.all(arg as Promise<unknown>[]),
    );
    // The figures beside the checks (T-45): no records unless a test sets them.
    prisma.enrollments.findUniqueOrThrow.mockResolvedValue(
      programWithHours(316),
    );
    prisma.attendance.findMany.mockResolvedValue([]);
    prisma.competency.findMany.mockResolvedValue([]);
    prisma.trainee_outcome_status.findMany.mockResolvedValue([]);
  });

  describe('listForTrainer', () => {
    beforeEach(() => {
      prisma.request_form.findMany.mockResolvedValue([listRow()]);
      prisma.request_form.count.mockResolvedValue(1);
    });

    const findArgs = () =>
      prisma.request_form.findMany.mock.calls[0][0] as {
        where: Record<string, unknown>;
        orderBy: unknown[];
        skip: number;
        take: number;
        select: Record<string, unknown>;
      };

    it("defaults to what waits for the trainer, oldest first, in the trainer's own batches only", async () => {
      const result = await service.listForTrainer(TRAINER_USER, {});

      expect(findArgs().where).toEqual({
        pipeline_status: Status.PENDING_VALIDATION,
        AND: [READ_SCOPE],
        enrollments: {},
      });
      expect(findArgs().orderBy).toEqual([
        { requested_at: 'asc' },
        { id: 'asc' },
      ]);
      expect(findArgs().skip).toBe(0);
      expect(findArgs().take).toBe(10);
      expect(result.meta).toEqual({
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1,
      });
      expect(result.data[0]).toMatchObject({
        id: REQUEST_ID,
        controlNumber: 'MCCTEST001',
        status: Status.PENDING_VALIDATION,
        programName: 'Welding NCII',
        batchName: 'Batch 1',
        trainee: { name: 'Ana B Cruz', systemId: 'TRN-ANA' },
        certificates: [
          { type: 'COC', otherSpecify: null },
          { type: 'OTHER', otherSpecify: 'Good moral' },
        ],
        myDecision: null,
      });
    });

    it('ALL keeps every status of the own batches, newest first', async () => {
      await service.listForTrainer(TRAINER_USER, { status: 'ALL' });

      expect(findArgs().where).toEqual({
        pipeline_status: { not: null },
        AND: [READ_SCOPE],
        enrollments: {},
      });
      expect(findArgs().orderBy[0]).toEqual({ requested_at: 'desc' });
    });

    it("DECIDED is the trainer's Request history: own decisions only, newest decision first", async () => {
      await service.listForTrainer(TRAINER_USER, { status: 'DECIDED' });

      expect(findArgs().where.status_history).toEqual({
        some: {
          changed_by: TRAINER_USER,
          old_status: Status.PENDING_VALIDATION,
          new_status: { in: [Status.TRAINER_VALIDATED, Status.REJECTED] },
        },
      });
      expect(findArgs().where.pipeline_status).toEqual({ not: null });
      expect(findArgs().orderBy[0]).toEqual({
        clearance: { trainer_validated_at: 'desc' },
      });
    });

    it('VALIDATED_BY_ME and REJECTED_BY_ME read the trainer decision from the history, not the current status', async () => {
      await service.listForTrainer(TRAINER_USER, { status: 'VALIDATED_BY_ME' });
      await service.listForTrainer(TRAINER_USER, { status: 'REJECTED_BY_ME' });

      const [validated, rejected] = prisma.request_form.findMany.mock.calls.map(
        (call) => (call[0] as { where: Record<string, unknown> }).where,
      );
      expect(validated.status_history).toEqual({
        some: {
          changed_by: TRAINER_USER,
          old_status: Status.PENDING_VALIDATION,
          new_status: Status.TRAINER_VALIDATED,
        },
      });
      expect(rejected.status_history).toEqual({
        some: {
          changed_by: TRAINER_USER,
          old_status: Status.PENDING_VALIDATION,
          new_status: Status.REJECTED,
        },
      });
    });

    it('a batch narrows the batch, still inside the own batches', async () => {
      await service.listForTrainer(TRAINER_USER, { batchId: BATCH_ID });

      expect(findArgs().where.enrollments).toEqual({
        batch: { id: BATCH_ID },
      });
      expect(findArgs().where.AND).toEqual([READ_SCOPE]);
    });

    it('keeps the requests a trainer decided after their batch moved to another trainer (#4)', async () => {
      await service.listForTrainer(TRAINER_USER, { status: 'DECIDED' });

      expect(findArgs().where.AND).toEqual([READ_SCOPE]);
      expect(findArgs().where.status_history).toEqual({ some: OWN_DECISION });
      // No condition on the current trainer outside the scope.
      expect(findArgs().where.enrollments).toEqual({});
    });

    it("reads this trainer's own newest decision row for the list (#7)", async () => {
      await service.listForTrainer(TRAINER_USER, {});

      expect(findArgs().select.status_history).toEqual({
        where: OWN_DECISION,
        orderBy: [{ changed_at: 'desc' }, { id: 'desc' }],
        select: { new_status: true, changed_at: true, changed_by: true },
        take: 1,
      });
    });

    it('searches by name or system ID, every word must match, at most 5 words', async () => {
      await service.listForTrainer(TRAINER_USER, {
        search: '  ana   cruz a b c d ',
      });

      const enrollments = findArgs().where.enrollments as {
        batch?: unknown;
        trainee: { users: { AND: { OR: unknown[] }[] } };
      };
      expect(enrollments.batch).toBeUndefined();
      expect(findArgs().where.AND).toEqual([READ_SCOPE]);
      const and = enrollments.trainee.users.AND;
      expect(and).toHaveLength(5);
      expect(and[0].OR).toEqual([
        { first_name: { contains: 'ana', mode: 'insensitive' } },
        { middle_name: { contains: 'ana', mode: 'insensitive' } },
        { last_name: { contains: 'ana', mode: 'insensitive' } },
        { system_id: { contains: 'ana', mode: 'insensitive' } },
      ]);
    });

    it('paginates', async () => {
      prisma.request_form.count.mockResolvedValue(45);
      const result = await service.listForTrainer(TRAINER_USER, {
        page: 3,
        limit: 20,
      });

      expect(findArgs().skip).toBe(40);
      expect(findArgs().take).toBe(20);
      expect(result.meta.totalPages).toBe(3);
    });

    it('shows the decision only when it is this trainer’s own', async () => {
      const decidedAt = new Date('2026-11-28T02:00:00.000Z');
      prisma.request_form.findMany.mockResolvedValue([
        listRow({
          pipeline_status: Status.REJECTED,
          status_history: [
            {
              new_status: Status.REJECTED,
              changed_at: decidedAt,
              changed_by: TRAINER_USER,
            },
          ],
        }),
        listRow({
          status_history: [
            {
              new_status: Status.TRAINER_VALIDATED,
              changed_at: decidedAt,
              changed_by: OTHER_TRAINER_USER,
            },
          ],
        }),
      ]);
      const result = await service.listForTrainer(TRAINER_USER, {
        status: 'ALL',
      });

      expect(result.data[0].myDecision).toEqual({
        decision: 'REJECTED',
        at: decidedAt,
      });
      expect(result.data[1].myDecision).toBeNull();
    });

    it('never selects a password hash, contact details, parents, beneficiary or insurance', async () => {
      await service.listForTrainer(TRAINER_USER, {});

      const selected = JSON.stringify(findArgs().select);
      for (const field of [
        'password',
        'contact_number',
        'mother',
        'father',
        'beneficiar',
        'insurance',
      ]) {
        expect(selected).not.toContain(field);
      }
    });
  });

  describe('getTrainerFilterOptions', () => {
    it("lists the views and only the trainer's own batches", async () => {
      prisma.batch.findMany.mockResolvedValue([
        { id: BATCH_ID, batch_name: 'Batch 1', programs: { name: 'Welding' } },
      ]);

      const result = await service.getTrainerFilterOptions(TRAINER_USER);

      expect(prisma.batch.findMany.mock.calls[0][0].where).toEqual({
        trainer: { user_id: TRAINER_USER },
      });
      expect(result).toEqual({
        views: ['WAITING', 'ALL', 'VALIDATED_BY_ME', 'REJECTED_BY_ME'],
        batches: [
          { id: BATCH_ID, batchName: 'Batch 1', programName: 'Welding' },
        ],
      });
    });
  });

  describe('the figures beside the checks (T-45)', () => {
    const open = () => {
      prisma.request_form.findFirst.mockResolvedValue(ownedBy(TRAINER_USER));
      prisma.request_form.findUniqueOrThrow.mockResolvedValue(detailRow());
      return service.getForTrainer(TRAINER_USER, REQUEST_ID);
    };

    it('says there is nothing yet when no attendance or result exists', async () => {
      const result = await open();

      expect(result.evidence).toEqual({
        attendance: {
          sessionsRecorded: 0,
          hoursCompleted: 0,
          programHours: 316,
          percentage: 0,
        },
        assessments: {
          outcomesRecorded: 0,
          outcomesCompetent: 0,
          outcomesTotal: 0,
          competenciesCompetent: 0,
          competenciesTotal: 0,
        },
      });
    });

    it('counts hours with the shared attendance rule: present and late count, absent and excused do not', async () => {
      prisma.attendance.findMany.mockResolvedValue([
        { status: 'PRESENT', training_session: { hours: '4.00' } },
        { status: 'LATE', training_session: { hours: '3.75' } },
        { status: 'ABSENT', training_session: { hours: '4.00' } },
        { status: 'EXCUSED', training_session: { hours: '4.00' } },
      ]);

      const { evidence } = await open();

      expect(evidence.attendance).toEqual({
        sessionsRecorded: 4,
        hoursCompleted: 7.75,
        programHours: 316,
        percentage: 2.45,
      });
    });

    it('gives no percentage when the program has no total hours', async () => {
      prisma.enrollments.findUniqueOrThrow.mockResolvedValue(
        programWithHours(null),
      );
      prisma.attendance.findMany.mockResolvedValue([
        { status: 'PRESENT', training_session: { hours: '4.00' } },
      ]);

      const { evidence } = await open();

      expect(evidence.attendance.programHours).toBeNull();
      expect(evidence.attendance.percentage).toBeNull();
      expect(evidence.attendance.hoursCompleted).toBe(4);
    });

    it('counts outcomes graded Competent with the shared progress rule', async () => {
      prisma.competency.findMany.mockResolvedValue([
        {
          competency_id: 'c1',
          competency_category: { category_name: 'CORE' },
          learning_outcome: [
            { learning_outcome_id: 'o1' },
            { learning_outcome_id: 'o2' },
          ],
        },
        {
          competency_id: 'c2',
          competency_category: { category_name: 'BASIC' },
          learning_outcome: [
            { learning_outcome_id: 'o3' },
            { learning_outcome_id: 'o4' },
          ],
        },
      ]);
      prisma.trainee_outcome_status.findMany.mockResolvedValue([
        { learning_outcome_id: 'o1', status: 'PASSED' },
        { learning_outcome_id: 'o2', status: 'PASSED' },
        { learning_outcome_id: 'o3', status: 'FAILED' },
        // A result for an outcome that is no longer active is not counted.
        { learning_outcome_id: 'retired', status: 'PASSED' },
      ]);

      const { evidence } = await open();

      expect(evidence.assessments).toEqual({
        // o1, o2 and o3 have a result; the retired outcome does not count.
        outcomesRecorded: 3,
        outcomesCompetent: 2,
        outcomesTotal: 4,
        competenciesCompetent: 1,
        competenciesTotal: 2,
      });
    });

    it('counts no outcome as recorded when the program has outcomes and nothing is graded yet (#5)', async () => {
      prisma.competency.findMany.mockResolvedValue([
        {
          competency_id: 'c1',
          competency_category: { category_name: 'CORE' },
          learning_outcome: [
            { learning_outcome_id: 'o1' },
            { learning_outcome_id: 'o2' },
          ],
        },
      ]);
      prisma.trainee_outcome_status.findMany.mockResolvedValue([
        { learning_outcome_id: 'o1', status: 'NOT_YET_ASSESSED' },
      ]);

      const { evidence } = await open();

      expect(evidence.assessments).toMatchObject({
        outcomesRecorded: 0,
        outcomesCompetent: 0,
        outcomesTotal: 2,
      });
    });

    it("reads only this request's enrollment and the program's active competencies and outcomes", async () => {
      await open();

      expect(
        prisma.enrollments.findUniqueOrThrow.mock.calls[0][0],
      ).toMatchObject({ where: { id: 'e1' } });
      expect(prisma.attendance.findMany.mock.calls[0][0]).toMatchObject({
        where: { enrollment_id: 'e1' },
      });
      expect(
        prisma.trainee_outcome_status.findMany.mock.calls[0][0],
      ).toMatchObject({ where: { enrollment_id: 'e1' } });
      expect(prisma.competency.findMany.mock.calls[0][0]).toMatchObject({
        where: { program_id: 'p1', is_active: true },
        select: { learning_outcome: { where: { is_active: true } } },
      });
    });

    it('does not tick any check by itself', async () => {
      prisma.attendance.findMany.mockResolvedValue([
        { status: 'PRESENT', training_session: { hours: '316.00' } },
      ]);

      const result = await open();

      expect(result.evidence.attendance.percentage).toBe(100);
      expect(result.trainerChecks.hoursComplete).toBe(false);
    });
  });

  describe('getForTrainer', () => {
    it('returns the form, the four checks, the stages and the history', async () => {
      prisma.request_form.findFirst.mockResolvedValue(ownedBy(TRAINER_USER));
      prisma.request_form.findUniqueOrThrow.mockResolvedValue(detailRow());

      const result = await service.getForTrainer(TRAINER_USER, REQUEST_ID);

      expect(result).toMatchObject({
        id: REQUEST_ID,
        canDecide: true,
        purpose: 'Job application',
        trainerChecks: {
          hoursComplete: false,
          assessmentsComplete: false,
          portfolioSubmitted: false,
          toolsReturned: false,
        },
        trainerRemarks: null,
        form: {
          trainee: {
            name: 'Ana B Cruz',
            systemId: 'TRN-ANA',
            contactNumber: '09170000000',
            address: '1 Main St, Looc, Mandaue, Cebu',
          },
        },
      });
      expect(result.history).toHaveLength(1);
      const selected = JSON.stringify(
        prisma.request_form.findUniqueOrThrow.mock.calls[0][0],
      );
      for (const field of [
        'password',
        'mother',
        'father',
        'beneficiar',
        'insurance',
      ]) {
        expect(selected).not.toContain(field);
      }
    });

    it('a decided request cannot be decided again', async () => {
      prisma.request_form.findFirst.mockResolvedValue(ownedBy(TRAINER_USER));
      prisma.request_form.findUniqueOrThrow.mockResolvedValue(
        detailRow({ pipeline_status: Status.TRAINER_VALIDATED }),
      );

      const result = await service.getForTrainer(TRAINER_USER, REQUEST_ID);

      expect(result.canDecide).toBe(false);
    });

    it('404 for a request that does not exist', async () => {
      prisma.request_form.findFirst.mockResolvedValue(null);

      await expect(
        service.getForTrainer(TRAINER_USER, REQUEST_ID),
      ).rejects.toThrow(NotFoundException);
    });

    it("403 for another trainer's batch, and nothing is read", async () => {
      prisma.request_form.findFirst.mockResolvedValue(
        ownedBy(OTHER_TRAINER_USER),
      );

      await expect(
        service.getForTrainer(TRAINER_USER, REQUEST_ID),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.request_form.findUniqueOrThrow).not.toHaveBeenCalled();
    });

    it('a trainer can still open a request they decided after the batch moved to another trainer (#4)', async () => {
      prisma.request_form.findFirst.mockResolvedValue(
        ownedBy(OTHER_TRAINER_USER, true),
      );
      prisma.request_form.findUniqueOrThrow.mockResolvedValue(detailRow());

      await expect(
        service.getForTrainer(TRAINER_USER, REQUEST_ID),
      ).resolves.toMatchObject({ id: REQUEST_ID });
    });
  });

  describe('decideByTrainer', () => {
    beforeEach(() => {
      prisma.request_form.findFirst.mockResolvedValue(ownedBy(TRAINER_USER));
      prisma.request_form.updateMany.mockResolvedValue({ count: 1 });
      prisma.clearance.update.mockResolvedValue({});
      prisma.clearance_status_history.create.mockResolvedValue({});
      prisma.request_form.findUniqueOrThrow.mockResolvedValue(
        detailRow({ pipeline_status: Status.TRAINER_VALIDATED }),
      );
    });

    it('validate: moves to TRAINER_VALIDATED only from PENDING_VALIDATION, saves the checks, who and when, and one history row', async () => {
      const result = await service.decideByTrainer(TRAINER_USER, REQUEST_ID, {
        decision: 'VALIDATE',
        ...allChecks,
        remarks: 'Complete',
      });

      // The guard is in the update itself, so a concurrent cancel cannot slip through.
      expect(prisma.request_form.updateMany).toHaveBeenCalledWith({
        where: { id: REQUEST_ID, pipeline_status: Status.PENDING_VALIDATION },
        data: { pipeline_status: Status.TRAINER_VALIDATED },
      });
      const update = prisma.clearance.update.mock.calls[0][0] as {
        where: unknown;
        data: Record<string, unknown>;
      };
      expect(update.where).toEqual({ request_form_id: REQUEST_ID });
      expect(update.data).toMatchObject({
        trainer_hours_complete: true,
        trainer_assessments_complete: true,
        trainer_portfolio_submitted: true,
        trainer_tools_returned: true,
        trainer_validated_by: TRAINER_USER,
        trainer_remarks: 'Complete',
      });
      expect(update.data.trainer_validated_at).toBeInstanceOf(Date);
      expect(update.data).not.toHaveProperty('clearance_status');
      expect(update.data).not.toHaveProperty('registrar_validated_by');
      expect(prisma.clearance_status_history.create).toHaveBeenCalledTimes(1);
      expect(prisma.clearance_status_history.create).toHaveBeenCalledWith({
        data: {
          request_form_id: REQUEST_ID,
          old_status: Status.PENDING_VALIDATION,
          new_status: Status.TRAINER_VALIDATED,
          changed_by: TRAINER_USER,
          remarks: 'Complete',
        },
      });
      expect(result.status).toBe(Status.TRAINER_VALIDATED);
    });

    it('validate without remarks stores none', async () => {
      await service.decideByTrainer(TRAINER_USER, REQUEST_ID, {
        decision: 'VALIDATE',
        ...allChecks,
      });

      expect(
        (prisma.clearance.update.mock.calls[0][0] as { data: object }).data,
      ).toMatchObject({ trainer_remarks: null });
      expect(
        (
          prisma.clearance_status_history.create.mock.calls[0][0] as {
            data: object;
          }
        ).data,
      ).toMatchObject({ remarks: null });
    });

    it.each([
      ['hoursComplete'],
      ['assessmentsComplete'],
      ['portfolioSubmitted'],
      ['toolsReturned'],
    ])(
      'validate with %s not confirmed is refused before anything is read or written',
      async (missing) => {
        await expect(
          service.decideByTrainer(TRAINER_USER, REQUEST_ID, {
            decision: 'VALIDATE',
            ...allChecks,
            [missing]: false,
          }),
        ).rejects.toThrow(BadRequestException);
        expect(prisma.$transaction).not.toHaveBeenCalled();
        expect(prisma.request_form.updateMany).not.toHaveBeenCalled();
      },
    );

    it('reject: REJECTED, the request rejected, the clearance NOT_CLEARED, and the reason in the history', async () => {
      await service.decideByTrainer(TRAINER_USER, REQUEST_ID, {
        decision: 'REJECT',
        hoursComplete: true,
        remarks: 'Tools not returned',
      });

      expect(prisma.request_form.updateMany).toHaveBeenCalledWith({
        where: { id: REQUEST_ID, pipeline_status: Status.PENDING_VALIDATION },
        data: { pipeline_status: Status.REJECTED, request_status: 'REJECTED' },
      });
      expect(
        (prisma.clearance.update.mock.calls[0][0] as { data: object }).data,
      ).toMatchObject({
        clearance_status: 'NOT_CLEARED',
        trainer_hours_complete: true,
        trainer_assessments_complete: false,
        trainer_portfolio_submitted: false,
        trainer_tools_returned: false,
        trainer_validated_by: TRAINER_USER,
        trainer_remarks: 'Tools not returned',
      });
      expect(prisma.clearance_status_history.create).toHaveBeenCalledWith({
        data: {
          request_form_id: REQUEST_ID,
          old_status: Status.PENDING_VALIDATION,
          new_status: Status.REJECTED,
          changed_by: TRAINER_USER,
          remarks: 'Tools not returned',
        },
      });
    });

    it('400 when the request is no longer waiting for the trainer (any other status, a cancel or a second tab), with no write after it', async () => {
      prisma.request_form.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.decideByTrainer(TRAINER_USER, REQUEST_ID, {
          decision: 'VALIDATE',
          ...allChecks,
        }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.clearance.update).not.toHaveBeenCalled();
      expect(prisma.clearance_status_history.create).not.toHaveBeenCalled();
    });

    it("403 for another trainer's request, with no update and no history", async () => {
      prisma.request_form.findFirst.mockResolvedValue(
        ownedBy(OTHER_TRAINER_USER),
      );

      await expect(
        service.decideByTrainer(TRAINER_USER, REQUEST_ID, {
          decision: 'REJECT',
          remarks: 'No',
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.request_form.updateMany).not.toHaveBeenCalled();
      expect(prisma.clearance_status_history.create).not.toHaveBeenCalled();
    });

    it('a trainer who decided earlier cannot act once the batch moved to another trainer (#4)', async () => {
      prisma.request_form.findFirst.mockResolvedValue(
        ownedBy(OTHER_TRAINER_USER, true),
      );

      await expect(
        service.decideByTrainer(TRAINER_USER, REQUEST_ID, {
          decision: 'REJECT',
          remarks: 'No',
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.request_form.updateMany).not.toHaveBeenCalled();
    });

    it('404 for a request that does not exist', async () => {
      prisma.request_form.findFirst.mockResolvedValue(null);

      await expect(
        service.decideByTrainer(TRAINER_USER, REQUEST_ID, {
          decision: 'VALIDATE',
          ...allChecks,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('a failed history write fails the whole decision inside the one transaction', async () => {
      prisma.clearance_status_history.create.mockRejectedValue(
        new Error('history insert failed'),
      );

      await expect(
        service.decideByTrainer(TRAINER_USER, REQUEST_ID, {
          decision: 'VALIDATE',
          ...allChecks,
        }),
      ).rejects.toThrow('history insert failed');
      // Every write went through the same transaction callback.
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.request_form.findUniqueOrThrow).not.toHaveBeenCalled();
    });
  });
});
