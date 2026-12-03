import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  parseDateOnly,
  toDateOnly,
} from '../../../batch-schedule/batch-schedule.service';
import {
  addCounts,
  CATEGORY_ORDER,
  traineeProgress,
  type ProgressCompetency,
  type ProgressCount,
  type TraineeProgress,
} from '../../../competency/competency-progress';
import {
  CORRECTION_REASON_MIN,
  STALE_RESULT_MESSAGE,
} from '../../../competency/competency.constants';
import { Prisma } from '../../../generated/prisma/client';
import {
  batch_status_enum,
  enrollment_status_enum,
  outcome_status_enum,
} from '../../../generated/prisma/enums';
import { PrismaService } from '../../../prisma/prisma.service';
import { ResultDto, SaveResultsDto } from './dto/grades.dto';
import { exportFileName, gradeSheetCsv } from './grades-csv';

const BATCH_NOT_FOUND = 'Batch not found.';

type Db = Prisma.TransactionClient;

const batchSelect = {
  id: true,
  batch_name: true,
  batch_status: true,
  start_date: true,
  end_date: true,
  program_id: true,
  programs: { select: { name: true } },
} satisfies Prisma.batchSelect;

const enrollmentSelect = {
  id: true,
  enrollment_status: true,
  trainee: {
    select: {
      users: {
        select: { first_name: true, last_name: true, system_id: true },
      },
    },
  },
} satisfies Prisma.enrollmentsSelect;

const resultSelect = {
  id: true,
  enrollment_id: true,
  learning_outcome_id: true,
  status: true,
  assessment_method: true,
  date_checked: true,
  remarks: true,
  updated_at: true,
} satisfies Prisma.trainee_outcome_statusSelect;

type ResultRow = Prisma.trainee_outcome_statusGetPayload<{
  select: typeof resultSelect;
}>;

function toResult(row: ResultRow) {
  return {
    enrollmentId: row.enrollment_id,
    outcomeId: row.learning_outcome_id,
    status: row.status,
    method: row.assessment_method,
    dateChecked: row.date_checked ? toDateOnly(row.date_checked) : null,
    remarks: row.remarks,
    updatedAt: row.updated_at.toISOString(),
  };
}

/** Name and system ID only. */
function toTrainee(
  row: Prisma.enrollmentsGetPayload<{ select: typeof enrollmentSelect }>,
) {
  const user = row.trainee.users;
  return {
    enrollmentId: row.id,
    enrollmentStatus: row.enrollment_status,
    name: user ? `${user.last_name}, ${user.first_name}` : 'Unknown',
    systemId: user?.system_id ?? null,
  };
}

/** Today's date in the school's time zone, as YYYY-MM-DD. */
export function manilaToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(
    now,
  );
}

const keyOf = (enrollmentId: string, outcomeId: string) =>
  `${enrollmentId}:${outcomeId}`;

/** Grading of the logged-in trainer's own batches. */
@Injectable()
export class TrainerGradesService {
  constructor(private readonly prisma: PrismaService) {}

  private async ownBatch(db: Db, userId: string, batchId: string) {
    const batch = await db.batch.findFirst({
      where: { id: batchId, trainer: { user_id: userId } },
      select: batchSelect,
    });
    if (!batch) throw new NotFoundException(BATCH_NOT_FOUND);
    return batch;
  }

  /** Ongoing batches, and any other batch that already has results. */
  async batches(userId: string) {
    const rows = await this.prisma.batch.findMany({
      where: {
        trainer: { user_id: userId },
        OR: [
          { batch_status: batch_status_enum.ONGOING },
          { enrollments: { some: { trainee_outcome_status: { some: {} } } } },
        ],
      },
      select: batchSelect,
      orderBy: [{ start_date: 'desc' }, { id: 'asc' }],
    });
    return {
      data: rows.map((row) => ({
        id: row.id,
        batchName: row.batch_name,
        status: row.batch_status,
        programName: row.programs.name,
      })),
    };
  }

  /** The active competencies of a program, in the order they are shown. */
  private async activeStructure(db: Db, programId: string) {
    const rows = await db.competency.findMany({
      where: { program_id: programId, is_active: true },
      select: {
        competency_id: true,
        competency_code: true,
        competency_title: true,
        competency_category: { select: { category_name: true } },
        learning_outcome: {
          where: { is_active: true },
          select: {
            learning_outcome_id: true,
            outcome_number: true,
            outcome_description: true,
          },
          orderBy: [{ sort_order: 'asc' }, { outcome_number: 'asc' }],
        },
      },
      orderBy: [{ sort_order: 'asc' }, { competency_code: 'asc' }],
    });
    return CATEGORY_ORDER.flatMap((category) =>
      rows
        .filter((r) => r.competency_category.category_name === category)
        .map((r) => ({
          id: r.competency_id,
          category,
          code: r.competency_code,
          title: r.competency_title,
          outcomes: r.learning_outcome.map((o) => ({
            id: o.learning_outcome_id,
            number: o.outcome_number,
            description: o.outcome_description,
          })),
        })),
    );
  }

  /** A fixed number of queries whatever the size of the batch. */
  private async gradeSheet(userId: string, batchId: string) {
    const batch = await this.ownBatch(this.prisma, userId, batchId);
    const [competencies, enrollments, results] = await Promise.all([
      this.activeStructure(this.prisma, batch.program_id),
      this.prisma.enrollments.findMany({
        where: {
          batch_id: batchId,
          OR: [
            { enrollment_status: enrollment_status_enum.ENROLLED },
            { trainee_outcome_status: { some: {} } },
          ],
        },
        select: enrollmentSelect,
        orderBy: [
          { trainee: { users: { last_name: 'asc' } } },
          { trainee: { users: { first_name: 'asc' } } },
          { id: 'asc' },
        ],
      }),
      this.prisma.trainee_outcome_status.findMany({
        where: { enrollments: { batch_id: batchId } },
        select: resultSelect,
      }),
    ]);

    const progressInput: ProgressCompetency[] = competencies.map((c) => ({
      competencyId: c.id,
      category: c.category,
      outcomeIds: c.outcomes.map((o) => o.id),
    }));
    const byTrainee = new Map<string, Map<string, outcome_status_enum>>();
    for (const row of results) {
      const map =
        byTrainee.get(row.enrollment_id) ??
        new Map<string, outcome_status_enum>();
      map.set(row.learning_outcome_id, row.status);
      byTrainee.set(row.enrollment_id, map);
    }
    const trainees = enrollments.map((row) => ({
      ...toTrainee(row),
      progress: traineeProgress(
        progressInput,
        byTrainee.get(row.id) ?? new Map(),
      ),
    }));

    return { batch, competencies, trainees, results };
  }

  private batchInfo(
    batch: Prisma.batchGetPayload<{ select: typeof batchSelect }>,
  ) {
    return {
      id: batch.id,
      batchName: batch.batch_name,
      status: batch.batch_status,
      programName: batch.programs.name,
      startDate: toDateOnly(batch.start_date),
      endDate: toDateOnly(batch.end_date),
      canGrade: batch.batch_status === batch_status_enum.ONGOING,
    };
  }

  /** Totals over the trainees who are still enrolled. */
  private totals(
    trainees: {
      enrollmentStatus: enrollment_status_enum;
      progress: TraineeProgress;
    }[],
  ) {
    const enrolled = trainees.filter(
      (t) => t.enrollmentStatus === enrollment_status_enum.ENROLLED,
    );
    const sum = (counts: ProgressCount[]) =>
      counts.reduce<ProgressCount>(addCounts, {
        competenciesDone: 0,
        competenciesTotal: 0,
        outcomesDone: 0,
        outcomesTotal: 0,
      });
    return {
      trainees: enrolled.length,
      ...sum(enrolled.map((t) => t.progress.overall)),
      byCategory: CATEGORY_ORDER.map((category) => ({
        category,
        ...sum(
          enrolled.flatMap((t) =>
            t.progress.byCategory.filter((c) => c.category === category),
          ),
        ),
      })),
    };
  }

  async matrix(userId: string, batchId: string) {
    const sheet = await this.gradeSheet(userId, batchId);
    return {
      batch: this.batchInfo(sheet.batch),
      today: manilaToday(),
      competencies: sheet.competencies,
      trainees: sheet.trainees,
      results: sheet.results.map(toResult),
      totals: this.totals(sheet.trainees),
    };
  }

  /**
   * The grade sheet as a CSV file. Reads only, with the same queries as the
   * sheet. A closed batch can be exported too.
   */
  async exportCsv(userId: string, batchId: string) {
    const sheet = await this.gradeSheet(userId, batchId);
    return {
      fileName: exportFileName(sheet.batch.batch_name, manilaToday()),
      content: gradeSheetCsv(sheet),
    };
  }

  async summary(userId: string, batchId: string) {
    const sheet = await this.gradeSheet(userId, batchId);
    return {
      batch: this.batchInfo(sheet.batch),
      trainees: sheet.trainees,
      totals: this.totals(sheet.trainees),
    };
  }

  /** One trainee's current results and every attempt, newest first. */
  async trainee(userId: string, batchId: string, enrollmentId: string) {
    await this.ownBatch(this.prisma, userId, batchId);
    const enrollment = await this.prisma.enrollments.findFirst({
      where: { id: enrollmentId, batch_id: batchId },
      select: enrollmentSelect,
    });
    if (!enrollment) throw new NotFoundException('Trainee not found.');
    const [results, attempts] = await Promise.all([
      this.prisma.trainee_outcome_status.findMany({
        where: { enrollment_id: enrollmentId },
        select: resultSelect,
      }),
      this.prisma.outcome_assessment_history.findMany({
        where: { enrollment_id: enrollmentId },
        include: {
          users: { select: { first_name: true, last_name: true } },
          learning_outcome: {
            select: {
              outcome_number: true,
              outcome_description: true,
              is_active: true,
              competency: {
                select: { competency_code: true, is_active: true },
              },
            },
          },
        },
        orderBy: [{ assessed_at: 'desc' }, { attempt_number: 'desc' }],
      }),
    ]);
    return {
      trainee: toTrainee(enrollment),
      results: results.map(toResult),
      attempts: attempts.map((a) => ({
        id: a.id,
        outcomeId: a.learning_outcome_id,
        competencyCode: a.learning_outcome.competency.competency_code,
        outcomeNumber: a.learning_outcome.outcome_number,
        outcomeDescription: a.learning_outcome.outcome_description,
        retired: !(
          a.learning_outcome.is_active &&
          a.learning_outcome.competency.is_active
        ),
        attempt: a.attempt_number,
        status: a.status,
        method: a.assessment_method,
        dateChecked: toDateOnly(a.date_checked),
        remarks: a.remarks,
        reason: a.reason,
        assessedAt: a.assessed_at.toISOString(),
        assessedBy: `${a.users.first_name} ${a.users.last_name}`.trim(),
      })),
    };
  }

  /**
   * Saves one result or many, all or nothing. The batch row is locked, so two
   * saves for one batch run one after the other and the second sees the first.
   */
  async save(userId: string, batchId: string, dto: SaveResultsDto) {
    const keys = dto.results.map((r) => keyOf(r.enrollmentId, r.outcomeId));
    if (new Set(keys).size !== keys.length) {
      throw new BadRequestException(
        'The same trainee and outcome appear twice in one save.',
      );
    }

    const saved = await this.prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM batch WHERE id = ${batchId}::uuid FOR UPDATE`;
        const batch = await this.ownBatch(tx, userId, batchId);
        if (batch.batch_status !== batch_status_enum.ONGOING) {
          throw new ConflictException(
            `Only an ongoing batch can be graded. This batch is ${batch.batch_status}.`,
          );
        }
        // Setup changes lock the program row for update. This shared lock makes
        // a save and a delete or retire run one after the other.
        await tx.$queryRaw`SELECT id FROM programs WHERE id = ${batch.program_id}::uuid FOR SHARE`;
        this.assertDates(dto.results, toDateOnly(batch.start_date));

        const enrollmentIds = [
          ...new Set(dto.results.map((r) => r.enrollmentId)),
        ];
        const outcomeIds = [...new Set(dto.results.map((r) => r.outcomeId))];
        await this.assertTrainees(tx, batchId, enrollmentIds);
        await this.assertOutcomes(tx, batch.program_id, outcomeIds);

        const scope = {
          enrollment_id: { in: enrollmentIds },
          learning_outcome_id: { in: outcomeIds },
        };
        const [current, attempts] = await Promise.all([
          tx.trainee_outcome_status.findMany({
            where: scope,
            select: resultSelect,
          }),
          tx.outcome_assessment_history.groupBy({
            by: ['enrollment_id', 'learning_outcome_id'],
            where: scope,
            _max: { attempt_number: true },
          }),
        ]);
        const currentByKey = new Map(
          current.map((r) => [
            keyOf(r.enrollment_id, r.learning_outcome_id),
            r,
          ]),
        );
        const lastAttempt = new Map(
          attempts.map((a) => [
            keyOf(a.enrollment_id, a.learning_outcome_id),
            a._max.attempt_number ?? 0,
          ]),
        );

        const changed = dto.results.filter((item) => {
          const row = currentByKey.get(
            keyOf(item.enrollmentId, item.outcomeId),
          );
          this.assertFresh(row, item.expectedUpdatedAt);
          if (row && this.isSame(row, item)) return false;
          this.assertReason(row, item);
          return true;
        });
        if (changed.length === 0) return 0;

        const now = new Date();
        const rows = changed.map((item) => ({
          id: randomUUID(),
          enrollment_id: item.enrollmentId,
          learning_outcome_id: item.outcomeId,
          status: item.status,
          assessment_method: item.method ?? null,
          date_checked: item.dateChecked,
          remarks: item.remarks || null,
        }));
        // One statement for new and changed results alike.
        await tx.$executeRaw`
          INSERT INTO trainee_outcome_status
            (id, enrollment_id, learning_outcome_id, status, assessment_method, date_checked, remarks, checked_by, updated_at)
          SELECT r.id, r.enrollment_id, r.learning_outcome_id,
                 r.status::outcome_status_enum, r.assessment_method::assessment_method_enum,
                 r.date_checked, r.remarks, ${userId}::uuid, ${now.toISOString()}::timestamptz
          FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS r(
            id uuid, enrollment_id uuid, learning_outcome_id uuid, status text,
            assessment_method text, date_checked date, remarks text)
          ON CONFLICT (enrollment_id, learning_outcome_id) DO UPDATE SET
            status = EXCLUDED.status,
            assessment_method = EXCLUDED.assessment_method,
            date_checked = EXCLUDED.date_checked,
            remarks = EXCLUDED.remarks,
            checked_by = EXCLUDED.checked_by,
            updated_at = EXCLUDED.updated_at`;
        await tx.outcome_assessment_history.createMany({
          data: changed.map((item) => {
            const key = keyOf(item.enrollmentId, item.outcomeId);
            const corrected =
              currentByKey.get(key)?.status === outcome_status_enum.PASSED &&
              item.status !== outcome_status_enum.PASSED;
            return {
              enrollment_id: item.enrollmentId,
              learning_outcome_id: item.outcomeId,
              attempt_number: (lastAttempt.get(key) ?? 0) + 1,
              status: item.status,
              assessment_method: item.method ?? null,
              date_checked: parseDateOnly(item.dateChecked),
              remarks: item.remarks || null,
              reason: corrected ? item.reason : null,
              assessed_by: userId,
              assessed_at: now,
            };
          }),
        });
        return changed.length;
      },
      { maxWait: 10000, timeout: 20000 },
    );

    return { saved, ...(await this.matrix(userId, batchId)) };
  }

  // ---------------------------------------------------------------- checks

  private assertDates(items: ResultDto[], batchStart: string) {
    const today = manilaToday();
    for (const item of items) {
      parseDateOnly(item.dateChecked);
      if (item.dateChecked > today) {
        throw new BadRequestException(
          'The date checked cannot be in the future.',
        );
      }
      if (item.dateChecked < batchStart) {
        throw new BadRequestException(
          `The date checked cannot be before the batch start date (${batchStart}).`,
        );
      }
    }
  }

  private async assertTrainees(db: Db, batchId: string, ids: string[]) {
    const found = await db.enrollments.findMany({
      where: { id: { in: ids }, batch_id: batchId },
      select: { id: true, enrollment_status: true },
    });
    if (found.length !== ids.length) {
      throw new BadRequestException('A trainee is not in this batch.');
    }
    if (
      found.some((e) => e.enrollment_status !== enrollment_status_enum.ENROLLED)
    ) {
      throw new BadRequestException('Only enrolled trainees can be graded.');
    }
  }

  private async assertOutcomes(db: Db, programId: string, ids: string[]) {
    const found = await db.learning_outcome.findMany({
      where: {
        learning_outcome_id: { in: ids },
        competency: { program_id: programId },
      },
      select: { is_active: true, competency: { select: { is_active: true } } },
    });
    if (found.length !== ids.length) {
      throw new BadRequestException(
        'A learning outcome does not belong to this program.',
      );
    }
    if (found.some((o) => !o.is_active || !o.competency.is_active)) {
      throw new ConflictException(
        'A retired learning outcome cannot get a new result.',
      );
    }
  }

  private assertFresh(row: ResultRow | undefined, expected: string | null) {
    const current = row ? row.updated_at.getTime() : null;
    const seen = expected === null ? null : new Date(expected).getTime();
    if (current !== seen) throw new ConflictException(STALE_RESULT_MESSAGE);
  }

  private isSame(row: ResultRow, item: ResultDto) {
    return (
      row.status === item.status &&
      row.assessment_method === (item.method ?? null) &&
      (row.date_checked ? toDateOnly(row.date_checked) : null) ===
        item.dateChecked &&
      (row.remarks ?? null) === (item.remarks || null)
    );
  }

  /** Changing a Competent result is a correction and needs a reason. */
  private assertReason(row: ResultRow | undefined, item: ResultDto) {
    if (
      row?.status === outcome_status_enum.PASSED &&
      item.status !== outcome_status_enum.PASSED &&
      (item.reason ?? '').length < CORRECTION_REASON_MIN
    ) {
      throw new BadRequestException(
        `Give a reason of at least ${CORRECTION_REASON_MIN} characters to change a Competent result.`,
      );
    }
  }
}
