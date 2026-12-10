import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import {
  certificate_type_enum,
  clearance_request_status_enum,
  clearance_status_enum,
  enrollment_status_enum,
  outcome_status_enum,
  Prisma,
  request_status_enum,
} from '../generated/prisma/client';
import {
  completedAttendanceHours,
  completedAttendancePercentage,
} from '../common/attendance/attendance-hours';
import {
  traineeProgress,
  type ProgressCompetency,
} from '../competency/competency-progress';
import { PrismaService } from '../prisma/prisma.service';
import { REQUIREMENT_DOCUMENTS } from '../requirements/requirements.constants';
import {
  CLEARANCE_ENROLLMENT_STATUSES,
  CONTROL_NUMBER_PREFIX,
  OPEN_CLEARANCE_STATUSES,
  REQUESTABLE_CERTIFICATES,
} from './clearance.constants';
import { ClearanceQueryDto } from './dto/clearance-query.dto';
import { CreateClearanceRequestDto } from './dto/create-clearance-request.dto';
import { TrainerClearanceDecisionDto } from './dto/trainer-clearance-decision.dto';
import { TrainerClearanceQueryDto } from './dto/trainer-clearance-query.dto';
import { RegistrarClearanceDecisionDto } from './dto/registrar-clearance-decision.dto';
import {
  RegistrarClearanceHistoryQueryDto,
  RegistrarClearanceQueryDto,
} from './dto/registrar-clearance-query.dto';

/**
 * Clearance and certificate request pipeline:
 * PENDING_VALIDATION -> trainer -> TRAINER_VALIDATED -> registrar ->
 * REGISTRAR_VALIDATED -> encoder -> PROCESSED -> encoder -> RELEASED.
 * The trainer and the registrar can REJECT, and the trainee can CANCEL while
 * the request is still PENDING_VALIDATION.
 *
 * This service is shared by every role. MP-60 holds the trainee side.
 */

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_PAYMENT_HISTORY = 50;

const NOT_YOUR_REQUEST = 'You can only open your own clearance requests';
const ALREADY_OPEN =
  'A clearance request is already in progress for this enrollment';

/** Name and role only. Never `password_hash` or contact details. */
const actorSelect = {
  select: { first_name: true, last_name: true, role: true },
} satisfies Prisma.usersDefaultArgs;

/** What the form prints about the trainee. No parents, beneficiary or insurance data. */
const formEnrollmentSelect = {
  id: true,
  enrollment_status: true,
  batch: {
    select: {
      id: true,
      batch_name: true,
      end_date: true,
      programs: { select: { id: true, name: true } },
      trainer: {
        select: { users: { select: { first_name: true, last_name: true } } },
      },
    },
  },
  trainee: {
    select: {
      contact_number: true,
      street_address: true,
      barangay: true,
      municipality: true,
      province: true,
      users: {
        select: {
          first_name: true,
          middle_name: true,
          last_name: true,
          system_id: true,
        },
      },
    },
  },
} satisfies Prisma.enrollmentsSelect;

const certificatesSelect = {
  select: {
    other_specify: true,
    certificate_type: { select: { type: true } },
  },
} satisfies Prisma.clearance$clearance_certificateArgs;

const listSelect = {
  id: true,
  control_number: true,
  pipeline_status: true,
  requested_at: true,
  enrollments: {
    select: {
      id: true,
      batch: {
        select: {
          id: true,
          batch_name: true,
          programs: { select: { id: true, name: true } },
        },
      },
      trainee: {
        select: {
          users: {
            select: {
              first_name: true,
              middle_name: true,
              last_name: true,
              system_id: true,
            },
          },
        },
      },
    },
  },
  clearance: { select: { clearance_certificate: certificatesSelect } },
} satisfies Prisma.request_formSelect;

const detailSelect = {
  id: true,
  control_number: true,
  pipeline_status: true,
  requested_at: true,
  purpose_of_request: true,
  certified: true,
  certified_at: true,
  enrollments: {
    select: {
      ...formEnrollmentSelect,
      official_receipts: {
        orderBy: [{ payment_date: 'asc' }, { created_at: 'asc' }],
        take: MAX_PAYMENT_HISTORY,
        select: {
          or_number: true,
          payment_date: true,
          amount: true,
          payment_method: true,
          reason_of_dues: true,
        },
      },
      requirement_checklist: {
        select: {
          bc_nso_psa_copy: true,
          diploma_tor: true,
          brgy_clearance: true,
          one_by_one_pic: true,
          two_by_two_pic: true,
          passport_size: true,
        },
      },
      distribution_checklist: {
        select: {
          uniform_given: true,
          id_card_given: true,
          size_issued: true,
          date_distributed: true,
          remarks: true,
        },
      },
    },
  },
  clearance: {
    select: {
      clearance_status: true,
      surrendered_id: true,
      finances_cleared: true,
      documents_submitted: true,
      trainer_remarks: true,
      trainer_hours_complete: true,
      trainer_assessments_complete: true,
      trainer_portfolio_submitted: true,
      trainer_tools_returned: true,
      registrar_remarks: true,
      schedule: true,
      date_released: true,
      trainer_validated_at: true,
      registrar_validated_at: true,
      encoder_processed_at: true,
      trainer_validator: actorSelect,
      registrar_validator: actorSelect,
      encoder_processor: actorSelect,
      users: actorSelect,
      clearance_certificate: certificatesSelect,
    },
  },
  status_history: {
    orderBy: [{ changed_at: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      old_status: true,
      new_status: true,
      changed_at: true,
      remarks: true,
      changed_by_user: actorSelect,
    },
  },
} satisfies Prisma.request_formSelect;

/**
 * The trainer's own decision is the history row that took the request out of
 * PENDING_VALIDATION. The status alone cannot tell it: a request the trainer
 * validated can later be rejected by the Registrar.
 */
const TRAINER_DECISION_STATUSES = [
  clearance_request_status_enum.TRAINER_VALIDATED,
  clearance_request_status_enum.REJECTED,
];

const trainerDecisionWhere = (
  userId: string,
  status:
    clearance_request_status_enum | { in: clearance_request_status_enum[] },
): Prisma.clearance_status_historyWhereInput => ({
  changed_by: userId,
  old_status: clearance_request_status_enum.PENDING_VALIDATION,
  new_status: status,
});

/**
 * The list row (the shared row already carries the trainee's name and system
 * ID). The decision shown is this trainer's own row, the newest one, so
 * another person's row can never hide it.
 */
const trainerListSelect = (userId: string) =>
  ({
    ...listSelect,
    status_history: {
      where: trainerDecisionWhere(userId, { in: TRAINER_DECISION_STATUSES }),
      orderBy: [{ changed_at: 'desc' }, { id: 'desc' }],
      select: { new_status: true, changed_at: true, changed_by: true },
      take: 1,
    },
  }) satisfies Prisma.request_formSelect;

/**
 * What a trainer may read: requests from the batches they train now, and any
 * request they decided themselves, even after the batch moved to another
 * trainer. Acting on a request still needs the current trainer.
 */
const trainerReadScope = (userId: string): Prisma.request_formWhereInput => ({
  OR: [
    { enrollments: { batch: { trainer: { user_id: userId } } } },
    {
      status_history: {
        some: trainerDecisionWhere(userId, { in: TRAINER_DECISION_STATUSES }),
      },
    },
  ],
});

/** The trainee's detail plus the trainer's four checks and remark. */
const trainerDetailSelect = {
  ...detailSelect,
  clearance: {
    select: {
      ...detailSelect.clearance.select,
      trainer_remarks: true,
      trainer_hours_complete: true,
      trainer_assessments_complete: true,
      trainer_portfolio_submitted: true,
      trainer_tools_returned: true,
    },
  },
} satisfies Prisma.request_formSelect;

type ListRow = Prisma.request_formGetPayload<{ select: typeof listSelect }>;
type TrainerListRow = Prisma.request_formGetPayload<{
  select: ReturnType<typeof trainerListSelect>;
}>;
type TrainerDetailRow = Prisma.request_formGetPayload<{
  select: typeof trainerDetailSelect;
}>;
type DetailRow = Prisma.request_formGetPayload<{ select: typeof detailSelect }>;
type FormEnrollment = Prisma.enrollmentsGetPayload<{
  select: typeof formEnrollmentSelect;
}>;

function fullName(
  person: {
    first_name: string;
    middle_name?: string | null;
    last_name: string;
  } | null,
): string | null {
  if (!person) return null;
  return [person.first_name, person.middle_name, person.last_name]
    .filter((part) => part?.trim())
    .join(' ');
}

function dateOnly(value: Date | null | undefined): string | null {
  return value ? value.toISOString().slice(0, 10) : null;
}

/**
 * The requests this registrar decided, whatever happened to them afterwards.
 * The decision is kept on the clearance row (`registrar_validated_by` and
 * `clearance_status`), so a request the Encoder processes or releases stays in
 * the registrar's history (MP-62 F-1, CR-4, CR-21). Only the Registrar step
 * sets `registrar_validated_by`; it saves CLEARED to validate and NOT_CLEARED
 * to reject.
 */
function registrarDecisionWhere(
  userId: string,
  decision: 'ALL' | 'VALIDATED' | 'REJECTED',
): Prisma.request_formWhereInput {
  return {
    clearance: {
      is: {
        registrar_validated_by: userId,
        ...(decision === 'VALIDATED'
          ? { clearance_status: clearance_status_enum.CLEARED }
          : decision === 'REJECTED'
            ? { clearance_status: clearance_status_enum.NOT_CLEARED }
            : {}),
      },
    },
  };
}

function registrarSearchWhere(search?: string): Prisma.request_formWhereInput {
  const terms = (search ?? '').split(/\s+/).filter(Boolean);
  if (terms.length === 0) return {};

  return {
    AND: terms.map((term) => ({
      OR: [
        { control_number: { contains: term, mode: 'insensitive' } },
        {
          enrollments: {
            trainee: {
              users: { first_name: { contains: term, mode: 'insensitive' } },
            },
          },
        },
        {
          enrollments: {
            trainee: {
              users: { middle_name: { contains: term, mode: 'insensitive' } },
            },
          },
        },
        {
          enrollments: {
            trainee: {
              users: { last_name: { contains: term, mode: 'insensitive' } },
            },
          },
        },
        {
          enrollments: {
            trainee: {
              users: { system_id: { contains: term, mode: 'insensitive' } },
            },
          },
        },
      ],
    })),
  };
}

@Injectable()
export class ClearanceService {
  constructor(private readonly prisma: PrismaService) {}

  // ---------------------------------------------------------------- trainee

  /**
   * The read-only part of the form for each of the trainee's enrollments that
   * can ask for a clearance, and whether one already has an open request.
   */
  async getFormOptionsForTrainee(userId: string) {
    const traineeId = await this.requireTraineeId(userId);
    const rows = await this.prisma.enrollments.findMany({
      where: {
        trainee_id: traineeId,
        enrollment_status: { in: CLEARANCE_ENROLLMENT_STATUSES },
      },
      select: {
        ...formEnrollmentSelect,
        request_form: {
          where: { pipeline_status: { in: OPEN_CLEARANCE_STATUSES } },
          select: { id: true },
          take: 1,
        },
      },
      orderBy: [{ enrolled_at: 'desc' }, { id: 'desc' }],
    });

    return {
      enrollments: rows.map((row) => ({
        ...this.serializeFormEnrollment(row),
        openRequestId: row.request_form[0]?.id ?? null,
      })),
    };
  }

  /** Submit the form for one of the trainee's own enrollments. */
  async createForTrainee(userId: string, dto: CreateClearanceRequestDto) {
    const traineeId = await this.requireTraineeId(userId);
    // Printed order, whatever order the client sent. The first one fills the
    // schema's required request_form.certificate_type_id.
    const chosen = REQUESTABLE_CERTIFICATES.filter((type) =>
      dto.certificates.includes(type),
    );
    const otherText = chosen.includes(certificate_type_enum.OTHER)
      ? (dto.other_specify ?? null)
      : null;

    const requestId = await this.prisma.$transaction(async (tx) => {
      // Lock the enrollment row: a second submit for the same enrollment waits
      // here, then sees the first request. Other enrollments are not blocked.
      await tx.$queryRaw`SELECT id FROM enrollments WHERE id = ${dto.enrollment_id}::uuid FOR UPDATE`;

      const enrollment = await tx.enrollments.findUnique({
        where: { id: dto.enrollment_id },
        select: { id: true, trainee_id: true, enrollment_status: true },
      });
      // Same answer for "missing" and "someone else's": do not reveal which.
      if (!enrollment || enrollment.trainee_id !== traineeId) {
        throw new ForbiddenException(
          'You can only request a clearance for your own enrollment',
        );
      }
      this.assertCanRequest(enrollment.enrollment_status);

      const open = await tx.request_form.findFirst({
        where: {
          enrollment_id: enrollment.id,
          pipeline_status: { in: OPEN_CLEARANCE_STATUSES },
        },
        select: { id: true },
      });
      if (open) throw new ConflictException(ALREADY_OPEN);

      const types = await tx.certificate_type.findMany({
        where: { type: { in: chosen } },
        select: { certificate_type_id: true, type: true },
      });
      const typeIds = chosen.map((type) => {
        const found = types.find((row) => row.type === type);
        if (!found) {
          throw new InternalServerErrorException(
            'The certificate types are not set up. Please contact the school.',
          );
        }
        return { type, id: found.certificate_type_id };
      });

      const now = new Date();
      const request = await tx.request_form.create({
        data: {
          enrollment_id: enrollment.id,
          certificate_type_id: typeIds[0].id,
          other_specify: otherText,
          purpose_of_request: dto.purpose_of_request,
          control_number: await this.nextControlNumber(tx),
          pipeline_status: clearance_request_status_enum.PENDING_VALIDATION,
          certified: true,
          certified_at: now,
          requested_at: now,
        },
        select: { id: true },
      });
      await tx.clearance.create({
        data: {
          request_form_id: request.id,
          enrollment_id: enrollment.id,
          clearance_status: clearance_status_enum.PENDING,
          clearance_certificate: {
            create: typeIds.map(({ type, id }) => ({
              certificate_type_id: id,
              other_specify:
                type === certificate_type_enum.OTHER ? otherText : null,
            })),
          },
        },
        select: { id: true },
      });
      await tx.clearance_status_history.create({
        data: {
          request_form_id: request.id,
          old_status: null,
          new_status: clearance_request_status_enum.PENDING_VALIDATION,
          changed_by: userId,
        },
      });
      return request.id;
    });

    return this.getForTrainee(userId, requestId);
  }

  /** The trainee's own requests, newest first. */
  async listForTrainee(userId: string, query: ClearanceQueryDto) {
    const traineeId = await this.requireTraineeId(userId);
    const page = query.page ?? DEFAULT_PAGE;
    const limit = query.limit ?? DEFAULT_LIMIT;

    const where: Prisma.request_formWhereInput = {
      enrollments: { trainee_id: traineeId },
      // A row without a status predates this pipeline and is not shown.
      pipeline_status: query.status ?? { not: null },
    };

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.request_form.findMany({
        where,
        select: listSelect,
        orderBy: [{ requested_at: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.request_form.count({ where }),
    ]);

    return {
      data: rows.map((row) => this.serializeListRow(row)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  /** One of the trainee's requests with its full status history. */
  async getForTrainee(userId: string, requestId: string) {
    const traineeId = await this.requireTraineeId(userId);
    const row = await this.prisma.request_form.findFirst({
      where: {
        id: requestId,
        enrollments: { trainee_id: traineeId },
        pipeline_status: { not: null },
      },
      select: detailSelect,
    });
    // Someone else's request looks exactly like a missing one.
    if (!row) throw new ForbiddenException(NOT_YOUR_REQUEST);
    return this.serializeDetail(row);
  }

  /** Cancel a request. Only allowed before the trainer has acted on it. */
  async cancelForTrainee(userId: string, requestId: string) {
    const traineeId = await this.requireTraineeId(userId);

    await this.prisma.$transaction(async (tx) => {
      const own = await tx.request_form.findFirst({
        where: { id: requestId, enrollments: { trainee_id: traineeId } },
        select: { id: true },
      });
      if (!own) throw new ForbiddenException(NOT_YOUR_REQUEST);

      // Conditional update: if the trainer acts at the same moment, only one
      // of the two writes wins.
      const updated = await tx.request_form.updateMany({
        where: {
          id: requestId,
          pipeline_status: clearance_request_status_enum.PENDING_VALIDATION,
        },
        data: {
          pipeline_status: clearance_request_status_enum.CANCELLED,
          request_status: request_status_enum.CANCELLED,
        },
      });
      if (updated.count === 0) {
        throw new BadRequestException(
          'Only a request that is still pending validation can be cancelled',
        );
      }
      await tx.clearance_status_history.create({
        data: {
          request_form_id: requestId,
          old_status: clearance_request_status_enum.PENDING_VALIDATION,
          new_status: clearance_request_status_enum.CANCELLED,
          changed_by: userId,
        },
      });
    });

    return this.getForTrainee(userId, requestId);
  }

  // ---------------------------------------------------------------- trainer

  /**
   * Requests from trainees in the trainer's own batches. Left without a view it
   * shows what waits for the trainer, oldest first. `DECIDED` is the trainer's
   * Request history: what this trainer validated or rejected, newest first.
   */
  async listForTrainer(userId: string, query: TrainerClearanceQueryDto) {
    const page = query.page ?? DEFAULT_PAGE;
    const limit = query.limit ?? DEFAULT_LIMIT;
    const view = query.status ?? 'WAITING';

    // Each word must match the first, middle or last name or the system ID.
    const terms = (query.search ?? '').split(/\s+/).filter(Boolean).slice(0, 5);
    const decisionFilter =
      view === 'VALIDATED_BY_ME'
        ? trainerDecisionWhere(
            userId,
            clearance_request_status_enum.TRAINER_VALIDATED,
          )
        : view === 'REJECTED_BY_ME'
          ? trainerDecisionWhere(userId, clearance_request_status_enum.REJECTED)
          : view === 'DECIDED'
            ? trainerDecisionWhere(userId, { in: TRAINER_DECISION_STATUSES })
            : null;

    const where: Prisma.request_formWhereInput = {
      pipeline_status:
        view === 'WAITING'
          ? clearance_request_status_enum.PENDING_VALIDATION
          : { not: null },
      AND: [trainerReadScope(userId)],
      enrollments: {
        ...(query.batchId ? { batch: { id: query.batchId } } : {}),
        ...(terms.length
          ? {
              trainee: {
                users: {
                  AND: terms.map((term) => ({
                    OR: [
                      { first_name: { contains: term, mode: 'insensitive' } },
                      { middle_name: { contains: term, mode: 'insensitive' } },
                      { last_name: { contains: term, mode: 'insensitive' } },
                      { system_id: { contains: term, mode: 'insensitive' } },
                    ],
                  })),
                },
              },
            }
          : {}),
      },
      ...(decisionFilter ? { status_history: { some: decisionFilter } } : {}),
    };

    const orderBy: Prisma.request_formOrderByWithRelationInput[] =
      decisionFilter
        ? [{ clearance: { trainer_validated_at: 'desc' } }, { id: 'desc' }]
        : view === 'WAITING'
          ? [{ requested_at: 'asc' }, { id: 'asc' }]
          : [{ requested_at: 'desc' }, { id: 'desc' }];

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.request_form.findMany({
        where,
        select: trainerListSelect(userId),
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.request_form.count({ where }),
    ]);

    return {
      data: rows.map((row) => this.serializeTrainerListRow(row, userId)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  /** The views and the trainer's own batches, for the filters. */
  async getTrainerFilterOptions(userId: string) {
    const batches = await this.prisma.batch.findMany({
      where: { trainer: { user_id: userId } },
      select: {
        id: true,
        batch_name: true,
        programs: { select: { name: true } },
      },
      orderBy: [{ start_date: 'desc' }, { id: 'asc' }],
    });
    return {
      views: ['WAITING', 'ALL', 'VALIDATED_BY_ME', 'REJECTED_BY_ME'],
      batches: batches.map((b) => ({
        id: b.id,
        batchName: b.batch_name,
        programName: b.programs.name,
      })),
    };
  }

  /** One request from the trainer's own batches, with its full history. */
  async getForTrainer(userId: string, requestId: string) {
    await this.assertTrainerOwns(this.prisma, userId, requestId, {
      orDecidedByThem: true,
    });
    const row = await this.prisma.request_form.findUniqueOrThrow({
      where: { id: requestId },
      select: trainerDetailSelect,
    });
    return {
      ...this.serializeTrainerDetail(row),
      evidence: await this.trainerEvidence(row.enrollments.id),
    };
  }

  /**
   * What the system already knows about the first two checks (decision T-45):
   * hours from attendance (MP-67) and outcomes graded Competent (MP-71).
   * Shown to the trainer as information only; the trainer still ticks the
   * boxes. Uses the shared functions, so the numbers match the Trainee
   * Dashboard and the grading page. Four queries, whatever the record size.
   */
  private async trainerEvidence(enrollmentId: string) {
    const enrollment = await this.prisma.enrollments.findUniqueOrThrow({
      where: { id: enrollmentId },
      select: {
        batch: {
          select: {
            program_id: true,
            programs: { select: { total_training_hours: true } },
          },
        },
      },
    });
    const programId = enrollment.batch.program_id;
    const [attendance, competencies, results] = await Promise.all([
      this.prisma.attendance.findMany({
        where: { enrollment_id: enrollmentId },
        select: { status: true, training_session: { select: { hours: true } } },
      }),
      this.prisma.competency.findMany({
        where: { program_id: programId, is_active: true },
        select: {
          competency_id: true,
          competency_category: { select: { category_name: true } },
          learning_outcome: {
            where: { is_active: true },
            select: { learning_outcome_id: true },
          },
        },
      }),
      this.prisma.trainee_outcome_status.findMany({
        where: { enrollment_id: enrollmentId },
        select: { learning_outcome_id: true, status: true },
      }),
    ]);

    const programHours =
      enrollment.batch.programs.total_training_hours === null
        ? null
        : Number(enrollment.batch.programs.total_training_hours);
    const hoursCompleted =
      Math.round(
        completedAttendanceHours(
          attendance.map((row) => ({
            status: row.status,
            hours: Number(row.training_session.hours),
          })),
        ) * 100,
      ) / 100;

    const structure: ProgressCompetency[] = competencies.map((c) => ({
      competencyId: c.competency_id,
      category: c.competency_category.category_name,
      outcomeIds: c.learning_outcome.map((o) => o.learning_outcome_id),
    }));
    const progress = traineeProgress(
      structure,
      new Map(results.map((r) => [r.learning_outcome_id, r.status])),
    ).overall;
    // Active outcomes with a result, so "nothing graded yet" is not shown as 0.
    const activeOutcomes = new Set(structure.flatMap((c) => c.outcomeIds));
    const outcomesRecorded = results.filter(
      (r) =>
        activeOutcomes.has(r.learning_outcome_id) &&
        r.status !== outcome_status_enum.NOT_YET_ASSESSED,
    ).length;

    return {
      attendance: {
        sessionsRecorded: attendance.length,
        hoursCompleted,
        programHours,
        percentage: completedAttendancePercentage(hoursCompleted, programHours),
      },
      assessments: {
        outcomesRecorded,
        outcomesCompetent: progress.outcomesDone,
        outcomesTotal: progress.outcomesTotal,
        competenciesCompetent: progress.competenciesDone,
        competenciesTotal: progress.competenciesTotal,
      },
    };
  }

  /**
   * First validation step. Only a request still waiting for the trainer can be
   * decided. Validate (all four checks confirmed) moves it on to the
   * Registrar; reject ends it and needs a reason. The status change, the
   * trainer's fields and the history row are saved together or not at all.
   */
  async decideByTrainer(
    userId: string,
    requestId: string,
    dto: TrainerClearanceDecisionDto,
  ) {
    const validate = dto.decision === 'VALIDATE';
    const next = validate
      ? clearance_request_status_enum.TRAINER_VALIDATED
      : clearance_request_status_enum.REJECTED;
    const checks = {
      trainer_hours_complete: dto.hoursComplete ?? false,
      trainer_assessments_complete: dto.assessmentsComplete ?? false,
      trainer_portfolio_submitted: dto.portfolioSubmitted ?? false,
      trainer_tools_returned: dto.toolsReturned ?? false,
    };
    // Also checked by the request rules; repeated here so no path can skip it.
    if (validate && !Object.values(checks).every(Boolean)) {
      throw new BadRequestException(
        'All four checks must be confirmed to validate: hours, assessments, portfolio and tools',
      );
    }
    const remarks = dto.remarks ?? null;

    await this.prisma.$transaction(async (tx) => {
      await this.assertTrainerOwns(tx, userId, requestId);

      // Conditional update: if the trainee cancels or a second tab acts at the
      // same moment, only one write wins and the other gets a clean 400.
      const updated = await tx.request_form.updateMany({
        where: {
          id: requestId,
          pipeline_status: clearance_request_status_enum.PENDING_VALIDATION,
        },
        data: {
          pipeline_status: next,
          ...(validate ? {} : { request_status: request_status_enum.REJECTED }),
        },
      });
      if (updated.count === 0) {
        throw new BadRequestException(
          'Only a request that is waiting for the trainer can be validated or rejected',
        );
      }
      await tx.clearance.update({
        where: { request_form_id: requestId },
        data: {
          ...checks,
          trainer_validated_by: userId,
          trainer_validated_at: new Date(),
          trainer_remarks: remarks,
          ...(validate
            ? {}
            : { clearance_status: clearance_status_enum.NOT_CLEARED }),
        },
      });
      await tx.clearance_status_history.create({
        data: {
          request_form_id: requestId,
          old_status: clearance_request_status_enum.PENDING_VALIDATION,
          new_status: next,
          changed_by: userId,
          remarks,
        },
      });
    });

    return this.getForTrainer(userId, requestId);
  }

  /**
   * The request must exist (404) and come from a batch assigned to this
   * trainer (403). A role check alone is not enough: another trainer's request
   * must not be readable or actionable.
   */
  private async assertTrainerOwns(
    db: Prisma.TransactionClient,
    userId: string,
    requestId: string,
    options: { orDecidedByThem?: boolean } = {},
  ): Promise<void> {
    const row = await db.request_form.findFirst({
      where: { id: requestId, pipeline_status: { not: null } },
      select: {
        enrollments: {
          select: {
            batch: { select: { trainer: { select: { user_id: true } } } },
          },
        },
        status_history: {
          where: trainerDecisionWhere(userId, {
            in: TRAINER_DECISION_STATUSES,
          }),
          select: { id: true },
          take: 1,
        },
      },
    });
    if (!row) throw new NotFoundException('Clearance request not found');
    const decidedByThem =
      options.orDecidedByThem === true && row.status_history.length > 0;
    if (row.enrollments.batch.trainer.user_id !== userId && !decidedByThem) {
      throw new ForbiddenException(
        'This request is not from one of your batches',
      );
    }
  }

  // ------------------------------------------------------------ registrar

  async listForRegistrar(userId: string, query: RegistrarClearanceQueryDto) {
    const page = query.page ?? DEFAULT_PAGE;
    const limit = query.limit ?? DEFAULT_LIMIT;
    const filter = query.status ?? 'WAITING';
    const where: Prisma.request_formWhereInput = {
      pipeline_status:
        filter === 'WAITING'
          ? clearance_request_status_enum.TRAINER_VALIDATED
          : { not: null },
      ...(filter === 'VALIDATED' || filter === 'REJECTED'
        ? registrarDecisionWhere(userId, filter)
        : {}),
      enrollments: {
        batch: {
          ...(query.batchId ? { id: query.batchId } : {}),
          ...(query.programId ? { program_id: query.programId } : {}),
        },
      },
      ...registrarSearchWhere(query.search),
    };

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.request_form.findMany({
        where,
        select: listSelect,
        orderBy: [{ requested_at: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.request_form.count({ where }),
    ]);

    return {
      data: rows.map((row) => this.serializeRegistrarListRow(row)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async listRegistrarHistory(
    userId: string,
    query: RegistrarClearanceHistoryQueryDto,
  ) {
    const page = query.page ?? DEFAULT_PAGE;
    const limit = query.limit ?? DEFAULT_LIMIT;
    const status = query.status ?? 'ALL';
    const where: Prisma.request_formWhereInput = {
      pipeline_status: { not: null },
      ...registrarDecisionWhere(
        userId,
        status === 'ALL'
          ? 'ALL'
          : status === clearance_request_status_enum.REJECTED
            ? 'REJECTED'
            : 'VALIDATED',
      ),
      ...registrarSearchWhere(query.search),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.request_form.findMany({
        where,
        select: listSelect,
        orderBy: [
          { clearance: { registrar_validated_at: 'desc' } },
          { id: 'desc' },
        ],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.request_form.count({ where }),
    ]);

    return {
      data: rows.map((row) => this.serializeRegistrarListRow(row)),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getRegistrarClearanceFilterOptions() {
    const [programs, batches] = await Promise.all([
      this.prisma.programs.findMany({
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.batch.findMany({
        select: { id: true, batch_name: true, program_id: true },
        orderBy: { batch_name: 'asc' },
      }),
    ]);
    return {
      programs,
      batches: batches.map((batch) => ({
        id: batch.id,
        name: batch.batch_name,
        programId: batch.program_id,
      })),
    };
  }

  async getForRegistrar(requestId: string) {
    const row = await this.prisma.request_form.findUnique({
      where: { id: requestId },
      select: detailSelect,
    });
    if (!row) throw new NotFoundException('Clearance request not found');
    return this.serializeRegistrarDetail(row);
  }

  async registrarDecide(
    userId: string,
    requestId: string,
    dto: RegistrarClearanceDecisionDto,
  ) {
    if (
      dto.action === 'VALIDATE' &&
      !(dto.surrenderedId && dto.financesCleared && dto.documentsSubmitted)
    ) {
      throw new BadRequestException(
        'ID surrender, fees and documents must all be confirmed before validating',
      );
    }

    const nextStatus =
      dto.action === 'VALIDATE'
        ? clearance_request_status_enum.REGISTRAR_VALIDATED
        : clearance_request_status_enum.REJECTED;
    const nextClearanceStatus =
      dto.action === 'VALIDATE'
        ? clearance_status_enum.CLEARED
        : clearance_status_enum.NOT_CLEARED;
    const remarks = dto.remarks ?? null;

    await this.prisma.$transaction(async (tx) => {
      const exists = await tx.request_form.findUnique({
        where: { id: requestId },
        select: { id: true },
      });
      if (!exists) throw new NotFoundException('Clearance request not found');

      const updated = await tx.request_form.updateMany({
        where: {
          id: requestId,
          pipeline_status: clearance_request_status_enum.TRAINER_VALIDATED,
        },
        data: { pipeline_status: nextStatus },
      });
      if (updated.count === 0) {
        throw new BadRequestException(
          'Only a request validated by the trainer can be decided',
        );
      }

      await tx.clearance.update({
        where: { request_form_id: requestId },
        data: {
          clearance_status: nextClearanceStatus,
          surrendered_id: dto.surrenderedId,
          finances_cleared: dto.financesCleared,
          documents_submitted: dto.documentsSubmitted,
          registrar_validated_by: userId,
          registrar_validated_at: new Date(),
          registrar_remarks: remarks,
        },
      });
      await tx.clearance_status_history.create({
        data: {
          request_form_id: requestId,
          old_status: clearance_request_status_enum.TRAINER_VALIDATED,
          new_status: nextStatus,
          changed_by: userId,
          remarks,
        },
      });
    });

    return this.getForRegistrar(requestId);
  }

  // ---------------------------------------------------------------- helpers

  private async requireTraineeId(userId: string): Promise<string> {
    const trainee = await this.prisma.trainee.findUnique({
      where: { users_id: userId },
      select: { id: true },
    });
    if (!trainee) {
      throw new ForbiddenException('No trainee profile for this account');
    }
    return trainee.id;
  }

  private assertCanRequest(status: enrollment_status_enum): void {
    if (!CLEARANCE_ENROLLMENT_STATUSES.includes(status)) {
      throw new BadRequestException(
        'Only an enrolled or completed enrollment can request a clearance',
      );
    }
  }

  /**
   * The next number of a database sequence, so two submits at the same moment
   * never get the same one. A rolled back submit leaves a gap.
   */
  private async nextControlNumber(
    tx: Prisma.TransactionClient,
  ): Promise<string> {
    const [row] = await tx.$queryRaw<
      { value: bigint }[]
    >`SELECT nextval('clearance_control_number_seq') AS value`;
    return `${CONTROL_NUMBER_PREFIX}${row.value.toString()}`;
  }

  private serializeCertificates(row: ListRow['clearance']) {
    const chosen = row?.clearance_certificate ?? [];
    return REQUESTABLE_CERTIFICATES.flatMap((type) => {
      const match = chosen.find((c) => c.certificate_type.type === type);
      return match ? [{ type, otherSpecify: match.other_specify }] : [];
    });
  }

  private serializeFormEnrollment(row: FormEnrollment) {
    const { trainee, batch } = row;
    return {
      enrollmentId: row.id,
      enrollmentStatus: row.enrollment_status,
      programName: batch.programs.name,
      batchName: batch.batch_name,
      // The schema has no completion date: the batch's end date stands in for
      // it once the enrollment is completed.
      dateCompleted:
        row.enrollment_status === enrollment_status_enum.COMPLETED
          ? dateOnly(batch.end_date)
          : null,
      trainerName: fullName(batch.trainer.users),
      trainee: {
        name: fullName(trainee.users),
        systemId: trainee.users?.system_id ?? null,
        contactNumber: trainee.contact_number,
        address: [
          trainee.street_address,
          trainee.barangay,
          trainee.municipality,
          trainee.province,
        ]
          .filter((part) => part?.trim())
          .join(', '),
      },
    };
  }

  private serializeRegistrarListRow(row: ListRow) {
    const trainee = row.enrollments.trainee.users;
    return {
      id: row.id,
      controlNumber: row.control_number,
      status: row.pipeline_status!,
      requestedAt: row.requested_at,
      certificates: this.serializeCertificates(row.clearance),
      programId: row.enrollments.batch.programs.id,
      programName: row.enrollments.batch.programs.name,
      batchId: row.enrollments.batch.id,
      batchName: row.enrollments.batch.batch_name,
      trainee: {
        name: fullName(trainee),
        systemId: trainee?.system_id ?? null,
      },
    };
  }

  private serializeRegistrarDetail(row: DetailRow) {
    const clearance = row.clearance;
    const enrollment = row.enrollments;
    const checklist = enrollment.requirement_checklist;
    const distribution = enrollment.distribution_checklist;
    const requirements = REQUIREMENT_DOCUMENTS.map((document) => ({
      ...document,
      submitted: checklist?.[document.key] ?? false,
    }));

    return {
      ...this.serializeRegistrarListRow(row),
      purpose: row.purpose_of_request,
      certified: row.certified,
      certifiedAt: row.certified_at,
      form: this.serializeFormEnrollment(enrollment),
      clearanceStatus: clearance?.clearance_status ?? null,
      surrenderedId: clearance?.surrendered_id ?? false,
      financesCleared: clearance?.finances_cleared ?? false,
      documentsSubmitted: clearance?.documents_submitted ?? false,
      trainer: {
        by: fullName(clearance?.trainer_validator ?? null),
        at: clearance?.trainer_validated_at ?? null,
        remarks: clearance?.trainer_remarks ?? null,
        checks: {
          hoursComplete: clearance?.trainer_hours_complete ?? false,
          assessmentsComplete: clearance?.trainer_assessments_complete ?? false,
          portfolioSubmitted: clearance?.trainer_portfolio_submitted ?? false,
          toolsReturned: clearance?.trainer_tools_returned ?? false,
        },
      },
      registrar: {
        by: fullName(clearance?.registrar_validator ?? null),
        at: clearance?.registrar_validated_at ?? null,
        remarks: clearance?.registrar_remarks ?? null,
      },
      payments: enrollment.official_receipts.map((receipt) => ({
        orNumber: receipt.or_number,
        paymentDate: receipt.payment_date.toISOString().slice(0, 10),
        amount: receipt.amount.toString(),
        method: receipt.payment_method,
        reason: receipt.reason_of_dues,
      })),
      requirements: {
        submitted: requirements.filter((item) => item.submitted).length,
        total: requirements.length,
        items: requirements,
      },
      uniformDistribution: {
        uniformGiven: distribution?.uniform_given ?? false,
        idCardGiven: distribution?.id_card_given ?? false,
        sizeIssued: distribution?.size_issued ?? null,
        distributedAt: dateOnly(distribution?.date_distributed),
        remarks: distribution?.remarks ?? null,
      },
      stages: {
        trainer: {
          by: fullName(clearance?.trainer_validator ?? null),
          at: clearance?.trainer_validated_at ?? null,
        },
        registrar: {
          by: fullName(clearance?.registrar_validator ?? null),
          at: clearance?.registrar_validated_at ?? null,
        },
        encoder: {
          by: fullName(clearance?.encoder_processor ?? null),
          at: clearance?.encoder_processed_at ?? null,
        },
        release: {
          by: fullName(clearance?.users ?? null),
          at: clearance?.date_released ?? null,
        },
      },
      history: row.status_history.map((entry) => ({
        id: entry.id,
        oldStatus: entry.old_status,
        newStatus: entry.new_status,
        changedAt: entry.changed_at,
        remarks: entry.remarks,
        changedBy: {
          name: fullName(entry.changed_by_user),
          role: entry.changed_by_user.role,
        },
      })),
    };
  }

  private serializeListRow(row: ListRow) {
    return {
      id: row.id,
      controlNumber: row.control_number,
      status: row.pipeline_status,
      requestedAt: row.requested_at,
      certificates: this.serializeCertificates(row.clearance),
      programName: row.enrollments.batch.programs.name,
      batchName: row.enrollments.batch.batch_name,
    };
  }

  private serializeTrainerListRow(row: TrainerListRow, userId: string) {
    const decision = row.status_history[0];
    const mine = decision && decision.changed_by === userId ? decision : null;
    const user = row.enrollments.trainee.users;
    return {
      ...this.serializeListRow(row),
      trainee: { name: fullName(user), systemId: user?.system_id ?? null },
      myDecision: mine
        ? {
            decision:
              mine.new_status ===
              clearance_request_status_enum.TRAINER_VALIDATED
                ? 'VALIDATED'
                : 'REJECTED',
            at: mine.changed_at,
          }
        : null,
    };
  }

  private serializeTrainerDetail(row: TrainerDetailRow) {
    const clearance = row.clearance;
    return {
      ...this.serializeDetail(row),
      canDecide:
        row.pipeline_status ===
        clearance_request_status_enum.PENDING_VALIDATION,
      trainerChecks: {
        hoursComplete: clearance?.trainer_hours_complete ?? false,
        assessmentsComplete: clearance?.trainer_assessments_complete ?? false,
        portfolioSubmitted: clearance?.trainer_portfolio_submitted ?? false,
        toolsReturned: clearance?.trainer_tools_returned ?? false,
      },
      trainerRemarks: clearance?.trainer_remarks ?? null,
    };
  }

  /**
   * Detail = the filled-in form, who acted at each stage, and the history. A
   * rejection reason travels in the history row's remarks.
   */
  private serializeDetail(row: DetailRow) {
    const clearance = row.clearance;
    const stage = (
      actor: { first_name: string; last_name: string } | null | undefined,
      at: Date | null | undefined,
    ) => ({ by: fullName(actor ?? null), at: at ?? null });

    return {
      id: row.id,
      controlNumber: row.control_number,
      status: row.pipeline_status,
      requestedAt: row.requested_at,
      purpose: row.purpose_of_request,
      certified: row.certified,
      certifiedAt: row.certified_at,
      certificates: this.serializeCertificates(clearance),
      form: this.serializeFormEnrollment(row.enrollments),
      clearanceStatus: clearance?.clearance_status ?? null,
      idSurrendered: clearance?.surrendered_id ?? false,
      scheduleReleaseDate: dateOnly(clearance?.schedule),
      dateReleased: dateOnly(clearance?.date_released),
      stages: {
        trainer: stage(
          clearance?.trainer_validator,
          clearance?.trainer_validated_at,
        ),
        registrar: stage(
          clearance?.registrar_validator,
          clearance?.registrar_validated_at,
        ),
        encoder: stage(
          clearance?.encoder_processor,
          clearance?.encoder_processed_at,
        ),
        // date_released is a calendar date; the exact time is in the history.
        release: stage(clearance?.users, clearance?.date_released),
      },
      history: row.status_history.map((entry) => ({
        id: entry.id,
        oldStatus: entry.old_status,
        newStatus: entry.new_status,
        changedAt: entry.changed_at,
        remarks: entry.remarks,
        changedBy: {
          name: fullName(entry.changed_by_user),
          role: entry.changed_by_user.role,
        },
      })),
    };
  }
}
