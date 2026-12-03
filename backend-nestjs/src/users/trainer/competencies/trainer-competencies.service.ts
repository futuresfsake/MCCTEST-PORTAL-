import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CATEGORY_ORDER } from '../../../competency/competency-progress';
import {
  SETUP_HISTORY_PAGE_SIZE,
  STALE_SETUP_MESSAGE,
} from '../../../competency/competency.constants';
import { Prisma } from '../../../generated/prisma/client';
import {
  batch_status_enum,
  competency_category_enum,
  competency_change_enum,
  competency_entity_enum,
  enrollment_status_enum,
} from '../../../generated/prisma/enums';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  CreateCompetencyDto,
  CreateOutcomeDto,
  ReorderDto,
  UpdateCompetencyDto,
  UpdateOutcomeDto,
} from './dto/competency-setup.dto';

const PROGRAM_NOT_FOUND = 'Program not found.';
const COMPETENCY_NOT_FOUND = 'Competency not found.';
const OUTCOME_NOT_FOUND = 'Learning outcome not found.';
const RETIRED_COMPETENCY = 'This competency is retired. Reactivate it first.';
const HAS_RESULTS =
  'This has assessment results, so it cannot be deleted. Retire it instead.';

type Tx = Prisma.TransactionClient;

interface HistoryEntry {
  entity_type: competency_entity_enum;
  entity_id: string;
  change_type: competency_change_enum;
  old_values?: Prisma.InputJsonValue;
  new_values?: Prisma.InputJsonValue;
}

const resultCounts = {
  _count: {
    select: { trainee_outcome_status: true, assessment_history: true },
  },
} satisfies Prisma.learning_outcomeInclude;

/**
 * The competencies and learning outcomes of a program, set up by the trainers
 * who teach it. One shared list per program.
 */
@Injectable()
export class TrainerCompetenciesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Programs the trainer teaches or taught: any batch that is not cancelled. */
  private taughtBy(userId: string): Prisma.programsWhereInput {
    return {
      batch: {
        some: {
          trainer: { user_id: userId },
          batch_status: { not: batch_status_enum.CANCELLED },
        },
      },
    };
  }

  private async assertTeaches(db: Tx, userId: string, programId: string) {
    const program = await db.programs.findFirst({
      where: { id: programId, ...this.taughtBy(userId) },
      select: { id: true, name: true, program_code: true },
    });
    if (!program) throw new NotFoundException(PROGRAM_NOT_FOUND);
    return program;
  }

  async programs(userId: string) {
    const rows = await this.prisma.programs.findMany({
      where: this.taughtBy(userId),
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        name: true,
        program_code: true,
        competency: {
          where: { is_active: true },
          select: {
            _count: {
              select: { learning_outcome: { where: { is_active: true } } },
            },
          },
        },
      },
    });
    const graded = await this.prisma.programs.findMany({
      where: {
        id: { in: rows.map((r) => r.id) },
        competency: {
          some: {
            learning_outcome: {
              some: { trainee_outcome_status: { some: {} } },
            },
          },
        },
      },
      select: { id: true },
    });
    const gradedIds = new Set(graded.map((r) => r.id));
    return {
      data: rows.map((row) => ({
        id: row.id,
        name: row.name,
        programCode: row.program_code,
        competencies: row.competency.length,
        outcomes: row.competency.reduce(
          (sum, c) => sum + c._count.learning_outcome,
          0,
        ),
        gradingStarted: gradedIds.has(row.id),
      })),
    };
  }

  async structure(userId: string, programId: string) {
    const program = await this.assertTeaches(this.prisma, userId, programId);
    const rows = await this.prisma.competency.findMany({
      where: { program_id: programId },
      include: {
        competency_category: { select: { category_name: true } },
        learning_outcome: {
          include: resultCounts,
          orderBy: [{ sort_order: 'asc' }, { outcome_number: 'asc' }],
        },
      },
      orderBy: [{ sort_order: 'asc' }, { competency_code: 'asc' }],
    });

    const competencies = rows.map((row) => {
      const outcomes = row.learning_outcome.map((o) => ({
        id: o.learning_outcome_id,
        number: o.outcome_number,
        description: o.outcome_description,
        active: o.is_active,
        updatedAt: o.updated_at.toISOString(),
        results: o._count.trainee_outcome_status + o._count.assessment_history,
      }));
      return {
        id: row.competency_id,
        category: row.competency_category.category_name,
        code: row.competency_code,
        title: row.competency_title,
        sourceReference: row.source_reference,
        active: row.is_active,
        updatedAt: row.updated_at.toISOString(),
        results: outcomes.reduce((sum, o) => sum + o.results, 0),
        outcomes,
      };
    });

    return {
      program: {
        id: program.id,
        name: program.name,
        programCode: program.program_code,
      },
      categories: CATEGORY_ORDER.map((category) => ({
        category,
        competencies: competencies.filter((c) => c.category === category),
      })),
    };
  }

  /** How many trainees and batches use the list now, for the warning. */
  async impact(userId: string, programId: string) {
    await this.assertTeaches(this.prisma, userId, programId);
    const [trainees, batches, results] = await Promise.all([
      this.prisma.enrollments.count({
        where: {
          enrollment_status: enrollment_status_enum.ENROLLED,
          batch: {
            program_id: programId,
            batch_status: batch_status_enum.ONGOING,
          },
        },
      }),
      this.prisma.batch.count({
        where: {
          program_id: programId,
          batch_status: batch_status_enum.ONGOING,
        },
      }),
      this.prisma.trainee_outcome_status.count({
        where: { learning_outcome: { competency: { program_id: programId } } },
      }),
    ]);
    return { trainees, batches, gradingStarted: results > 0 };
  }

  async history(userId: string, programId: string, page: number) {
    await this.assertTeaches(this.prisma, userId, programId);
    const where = { program_id: programId };
    const [rows, total] = await Promise.all([
      this.prisma.competency_setup_history.findMany({
        where,
        orderBy: [{ changed_at: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * SETUP_HISTORY_PAGE_SIZE,
        take: SETUP_HISTORY_PAGE_SIZE,
        include: { users: { select: { first_name: true, last_name: true } } },
      }),
      this.prisma.competency_setup_history.count({ where }),
    ]);
    return {
      data: rows.map((row) => ({
        id: row.id,
        entityType: row.entity_type,
        changeType: row.change_type,
        oldValues: row.old_values,
        newValues: row.new_values,
        changedAt: row.changed_at.toISOString(),
        changedBy: `${row.users.first_name} ${row.users.last_name}`.trim(),
      })),
      page,
      total,
      totalPages: Math.max(1, Math.ceil(total / SETUP_HISTORY_PAGE_SIZE)),
    };
  }

  // ---------------------------------------------------------------- changes

  /**
   * One all-or-nothing change to a program's list. The program row is locked,
   * so two trainers of the program change it one after the other.
   */
  private async change(
    userId: string,
    programId: string,
    apply: (tx: Tx) => Promise<HistoryEntry[]>,
  ) {
    try {
      await this.prisma.$transaction(
        async (tx) => {
          await tx.$queryRaw`SELECT id FROM programs WHERE id = ${programId}::uuid FOR UPDATE`;
          await this.assertTeaches(tx, userId, programId);
          const entries = await apply(tx);
          if (entries.length === 0) return;
          await tx.competency_setup_history.createMany({
            data: entries.map((entry) => ({
              ...entry,
              program_id: programId,
              changed_by: userId,
            })),
          });
        },
        { maxWait: 10000, timeout: 15000 },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('That code or number is already used.');
      }
      // A result saved after the check above blocks the delete in the database.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new ConflictException(HAS_RESULTS);
      }
      throw error;
    }
    return this.structure(userId, programId);
  }

  /** The program of a competency the trainer may change. */
  private async competencyProgram(userId: string, competencyId: string) {
    const found = await this.prisma.competency.findFirst({
      where: { competency_id: competencyId, programs: this.taughtBy(userId) },
      select: { program_id: true },
    });
    if (!found) throw new NotFoundException(COMPETENCY_NOT_FOUND);
    return found.program_id;
  }

  private async outcomeProgram(userId: string, outcomeId: string) {
    const found = await this.prisma.learning_outcome.findFirst({
      where: {
        learning_outcome_id: outcomeId,
        competency: { programs: this.taughtBy(userId) },
      },
      select: { competency: { select: { program_id: true } } },
    });
    if (!found) throw new NotFoundException(OUTCOME_NOT_FOUND);
    return found.competency.program_id;
  }

  private async categoryId(tx: Tx, category: competency_category_enum) {
    const row = await tx.competency_category.findFirst({
      where: { category_name: category },
      select: { category_id: true },
    });
    if (!row) throw new BadRequestException('That category is not set up.');
    return row.category_id;
  }

  private async assertCodeFree(
    tx: Tx,
    programId: string,
    code: string,
    exceptId?: string,
  ) {
    // Codes that differ only in capital letters are the same code. Compared
    // here because a case-insensitive filter would treat _ and % as wildcards.
    const others = await tx.competency.findMany({
      where: {
        program_id: programId,
        ...(exceptId ? { competency_id: { not: exceptId } } : {}),
      },
      select: { competency_code: true, is_active: true },
    });
    const wanted = code.toLowerCase();
    const clash = others.find(
      (other) => other.competency_code.toLowerCase() === wanted,
    );
    if (clash) {
      throw new ConflictException(
        `The code ${code} is already used in this program${clash.is_active ? '' : ' by a retired competency'}.`,
      );
    }
  }

  private async assertNumberFree(
    tx: Tx,
    competencyId: string,
    number: number,
    exceptId?: string,
  ) {
    const clash = await tx.learning_outcome.findFirst({
      where: {
        competency_id: competencyId,
        outcome_number: number,
        ...(exceptId ? { learning_outcome_id: { not: exceptId } } : {}),
      },
      select: { is_active: true },
    });
    if (clash) {
      throw new ConflictException(
        `Outcome number ${number} is already used in this competency${clash.is_active ? '' : ' by a retired outcome'}.`,
      );
    }
  }

  async createCompetency(
    userId: string,
    programId: string,
    dto: CreateCompetencyDto,
  ) {
    await this.assertTeaches(this.prisma, userId, programId);
    return this.change(userId, programId, async (tx) => {
      await this.assertCodeFree(tx, programId, dto.code);
      const last = await tx.competency.aggregate({
        where: { program_id: programId },
        _max: { sort_order: true },
      });
      const values = {
        category: dto.category,
        code: dto.code,
        title: dto.title,
        sourceReference: dto.sourceReference || null,
      };
      const created = await tx.competency.create({
        data: {
          program_id: programId,
          category_id: await this.categoryId(tx, dto.category),
          competency_code: values.code,
          competency_title: values.title,
          source_reference: values.sourceReference,
          sort_order: (last._max.sort_order ?? 0) + 1,
          updated_by: userId,
          updated_at: new Date(),
        },
        select: { competency_id: true },
      });
      return [
        {
          entity_type: competency_entity_enum.COMPETENCY,
          entity_id: created.competency_id,
          change_type: competency_change_enum.CREATED,
          new_values: values,
        },
      ];
    });
  }

  async updateCompetency(
    userId: string,
    competencyId: string,
    dto: UpdateCompetencyDto,
  ) {
    const programId = await this.competencyProgram(userId, competencyId);
    return this.change(userId, programId, async (tx) => {
      const row = await this.lockedCompetency(tx, competencyId);
      this.assertFresh(row.updated_at, dto.expectedUpdatedAt);
      const before = {
        category: row.competency_category.category_name,
        code: row.competency_code,
        title: row.competency_title,
        sourceReference: row.source_reference,
      };
      const after = {
        category: dto.category,
        code: dto.code,
        title: dto.title,
        sourceReference: dto.sourceReference || null,
      };
      if (JSON.stringify(before) === JSON.stringify(after)) return [];
      await this.assertCodeFree(tx, programId, after.code, competencyId);
      await tx.competency.update({
        where: { competency_id: competencyId },
        data: {
          category_id: await this.categoryId(tx, after.category),
          competency_code: after.code,
          competency_title: after.title,
          source_reference: after.sourceReference,
          updated_by: userId,
          updated_at: new Date(),
        },
      });
      return [
        {
          entity_type: competency_entity_enum.COMPETENCY,
          entity_id: competencyId,
          change_type: competency_change_enum.EDITED,
          old_values: before,
          new_values: after,
        },
      ];
    });
  }

  async setCompetencyActive(
    userId: string,
    competencyId: string,
    active: boolean,
  ) {
    const programId = await this.competencyProgram(userId, competencyId);
    return this.change(userId, programId, async (tx) => {
      const row = await this.lockedCompetency(tx, competencyId);
      if (row.is_active === active) {
        throw new ConflictException(STALE_SETUP_MESSAGE);
      }
      await tx.competency.update({
        where: { competency_id: competencyId },
        data: { is_active: active, updated_by: userId, updated_at: new Date() },
      });
      return [
        {
          entity_type: competency_entity_enum.COMPETENCY,
          entity_id: competencyId,
          change_type: active
            ? competency_change_enum.REACTIVATED
            : competency_change_enum.RETIRED,
          new_values: {
            code: row.competency_code,
            title: row.competency_title,
          },
        },
      ];
    });
  }

  async deleteCompetency(userId: string, competencyId: string) {
    const programId = await this.competencyProgram(userId, competencyId);
    return this.change(userId, programId, async (tx) => {
      const row = await this.lockedCompetency(tx, competencyId);
      await this.assertNoResults(tx, { competency_id: competencyId });
      // Its outcomes are deleted with it, so each one is recorded as well.
      const outcomes = await tx.learning_outcome.findMany({
        where: { competency_id: competencyId },
        orderBy: [{ sort_order: 'asc' }, { outcome_number: 'asc' }],
        select: {
          learning_outcome_id: true,
          outcome_number: true,
          outcome_description: true,
        },
      });
      await tx.competency.delete({ where: { competency_id: competencyId } });
      return [
        ...outcomes.map((outcome) => ({
          entity_type: competency_entity_enum.OUTCOME,
          entity_id: outcome.learning_outcome_id,
          change_type: competency_change_enum.DELETED,
          old_values: {
            competency: row.competency_code,
            number: outcome.outcome_number,
            description: outcome.outcome_description,
          },
        })),
        {
          entity_type: competency_entity_enum.COMPETENCY,
          entity_id: competencyId,
          change_type: competency_change_enum.DELETED,
          old_values: {
            code: row.competency_code,
            title: row.competency_title,
          },
        },
      ];
    });
  }

  async createOutcome(
    userId: string,
    competencyId: string,
    dto: CreateOutcomeDto,
  ) {
    const programId = await this.competencyProgram(userId, competencyId);
    return this.change(userId, programId, async (tx) => {
      const competency = await this.lockedCompetency(tx, competencyId);
      if (!competency.is_active) {
        throw new ConflictException(RETIRED_COMPETENCY);
      }
      await this.assertNumberFree(tx, competencyId, dto.number);
      const last = await tx.learning_outcome.aggregate({
        where: { competency_id: competencyId },
        _max: { sort_order: true },
      });
      const created = await tx.learning_outcome.create({
        data: {
          competency_id: competencyId,
          outcome_number: dto.number,
          outcome_description: dto.description,
          sort_order: (last._max.sort_order ?? 0) + 1,
          updated_by: userId,
          updated_at: new Date(),
        },
        select: { learning_outcome_id: true },
      });
      return [
        {
          entity_type: competency_entity_enum.OUTCOME,
          entity_id: created.learning_outcome_id,
          change_type: competency_change_enum.CREATED,
          new_values: {
            competency: competency.competency_code,
            number: dto.number,
            description: dto.description,
          },
        },
      ];
    });
  }

  async updateOutcome(
    userId: string,
    outcomeId: string,
    dto: UpdateOutcomeDto,
  ) {
    const programId = await this.outcomeProgram(userId, outcomeId);
    return this.change(userId, programId, async (tx) => {
      const row = await this.lockedOutcome(tx, outcomeId);
      this.assertFresh(row.updated_at, dto.expectedUpdatedAt);
      const competency = row.competency.competency_code;
      const before = {
        competency,
        number: row.outcome_number,
        description: row.outcome_description,
      };
      const after = {
        competency,
        number: dto.number,
        description: dto.description,
      };
      if (JSON.stringify(before) === JSON.stringify(after)) return [];
      await this.assertNumberFree(tx, row.competency_id, dto.number, outcomeId);
      await tx.learning_outcome.update({
        where: { learning_outcome_id: outcomeId },
        data: {
          outcome_number: dto.number,
          outcome_description: dto.description,
          updated_by: userId,
          updated_at: new Date(),
        },
      });
      return [
        {
          entity_type: competency_entity_enum.OUTCOME,
          entity_id: outcomeId,
          change_type: competency_change_enum.EDITED,
          old_values: before,
          new_values: after,
        },
      ];
    });
  }

  async setOutcomeActive(userId: string, outcomeId: string, active: boolean) {
    const programId = await this.outcomeProgram(userId, outcomeId);
    return this.change(userId, programId, async (tx) => {
      const row = await this.lockedOutcome(tx, outcomeId);
      if (row.is_active === active) {
        throw new ConflictException(STALE_SETUP_MESSAGE);
      }
      if (active && !row.competency.is_active) {
        throw new ConflictException(RETIRED_COMPETENCY);
      }
      await tx.learning_outcome.update({
        where: { learning_outcome_id: outcomeId },
        data: { is_active: active, updated_by: userId, updated_at: new Date() },
      });
      return [
        {
          entity_type: competency_entity_enum.OUTCOME,
          entity_id: outcomeId,
          change_type: active
            ? competency_change_enum.REACTIVATED
            : competency_change_enum.RETIRED,
          new_values: {
            competency: row.competency.competency_code,
            number: row.outcome_number,
            description: row.outcome_description,
          },
        },
      ];
    });
  }

  async deleteOutcome(userId: string, outcomeId: string) {
    const programId = await this.outcomeProgram(userId, outcomeId);
    return this.change(userId, programId, async (tx) => {
      const row = await this.lockedOutcome(tx, outcomeId);
      await this.assertNoResults(tx, { learning_outcome_id: outcomeId });
      await tx.learning_outcome.delete({
        where: { learning_outcome_id: outcomeId },
      });
      return [
        {
          entity_type: competency_entity_enum.OUTCOME,
          entity_id: outcomeId,
          change_type: competency_change_enum.DELETED,
          old_values: {
            competency: row.competency.competency_code,
            number: row.outcome_number,
            description: row.outcome_description,
          },
        },
      ];
    });
  }

  /** The request names every competency and outcome, in the new order. */
  async reorder(userId: string, programId: string, dto: ReorderDto) {
    await this.assertTeaches(this.prisma, userId, programId);
    return this.change(userId, programId, async (tx) => {
      const rows = await tx.competency.findMany({
        where: { program_id: programId },
        select: {
          competency_id: true,
          competency_code: true,
          sort_order: true,
          competency_category: { select: { category_name: true } },
          learning_outcome: {
            select: {
              learning_outcome_id: true,
              outcome_number: true,
              sort_order: true,
            },
          },
        },
      });
      const byId = new Map(rows.map((r) => [r.competency_id, r]));
      const complete =
        dto.competencies.length === rows.length &&
        dto.competencies.every((item) => {
          const row = byId.get(item.competencyId);
          if (!row || row.learning_outcome.length !== item.outcomeIds.length) {
            return false;
          }
          const ids = new Set(
            row.learning_outcome.map((o) => o.learning_outcome_id),
          );
          return item.outcomeIds.every((id) => ids.has(id));
        });
      if (!complete) throw new ConflictException(STALE_SETUP_MESSAGE);

      // The screen shows each category, and each competency's outcomes, as
      // its own list. Renumbering alone is saved but not recorded: only an
      // item whose place in its own list changed gets a history row.
      const category = (row: (typeof rows)[number]) =>
        row.competency_category.category_name;
      const before = [...rows].sort(
        (a, b) =>
          a.sort_order - b.sort_order ||
          a.competency_code.localeCompare(b.competency_code),
      );
      const place = (list: string[], id: string) => list.indexOf(id) + 1;
      const oldPlace = (id: string) => {
        const row = byId.get(id) as (typeof rows)[number];
        const list = before
          .filter((r) => category(r) === category(row))
          .map((r) => r.competency_id);
        return place(list, id);
      };
      const newPlace = (id: string) => {
        const row = byId.get(id) as (typeof rows)[number];
        const list = dto.competencies
          .map((c) => c.competencyId)
          .filter(
            (c) =>
              category(byId.get(c) as (typeof rows)[number]) === category(row),
          );
        return place(list, id);
      };

      const entries: HistoryEntry[] = [];
      for (const [index, item] of dto.competencies.entries()) {
        const row = byId.get(item.competencyId) as (typeof rows)[number];
        if (row.sort_order !== index + 1) {
          await tx.competency.update({
            where: { competency_id: item.competencyId },
            data: { sort_order: index + 1 },
          });
        }
        const from = oldPlace(item.competencyId);
        const to = newPlace(item.competencyId);
        if (from !== to) {
          entries.push({
            entity_type: competency_entity_enum.COMPETENCY,
            entity_id: item.competencyId,
            change_type: competency_change_enum.REORDERED,
            old_values: { position: from },
            new_values: { code: row.competency_code, position: to },
          });
        }
        const outcomesBefore = [...row.learning_outcome]
          .sort(
            (a, b) =>
              a.sort_order - b.sort_order ||
              a.outcome_number - b.outcome_number,
          )
          .map((o) => o.learning_outcome_id);
        for (const [position, id] of item.outcomeIds.entries()) {
          const outcome = row.learning_outcome.find(
            (o) => o.learning_outcome_id === id,
          ) as (typeof row.learning_outcome)[number];
          if (outcome.sort_order !== position + 1) {
            await tx.learning_outcome.update({
              where: { learning_outcome_id: id },
              data: { sort_order: position + 1 },
            });
          }
          const was = place(outcomesBefore, id);
          if (was === position + 1) continue;
          entries.push({
            entity_type: competency_entity_enum.OUTCOME,
            entity_id: id,
            change_type: competency_change_enum.REORDERED,
            old_values: { position: was },
            new_values: {
              competency: row.competency_code,
              number: outcome.outcome_number,
              position: position + 1,
            },
          });
        }
      }
      return entries;
    });
  }

  // ---------------------------------------------------------------- helpers

  private assertFresh(current: Date, expected: string) {
    if (current.getTime() !== new Date(expected).getTime()) {
      throw new ConflictException(STALE_SETUP_MESSAGE);
    }
  }

  private async lockedCompetency(tx: Tx, competencyId: string) {
    const row = await tx.competency.findUnique({
      where: { competency_id: competencyId },
      include: { competency_category: { select: { category_name: true } } },
    });
    if (!row) throw new NotFoundException(COMPETENCY_NOT_FOUND);
    return row;
  }

  private async lockedOutcome(tx: Tx, outcomeId: string) {
    const row = await tx.learning_outcome.findUnique({
      where: { learning_outcome_id: outcomeId },
      include: {
        competency: { select: { competency_code: true, is_active: true } },
      },
    });
    if (!row) throw new NotFoundException(OUTCOME_NOT_FOUND);
    return row;
  }

  /** Current results and past attempts both block a delete. */
  private async assertNoResults(
    tx: Tx,
    where: Prisma.learning_outcomeWhereInput,
  ) {
    const used = await tx.learning_outcome.findFirst({
      where: {
        ...where,
        OR: [
          { trainee_outcome_status: { some: {} } },
          { assessment_history: { some: {} } },
        ],
      },
      select: { learning_outcome_id: true },
    });
    if (used) throw new ConflictException(HAS_RESULTS);
  }
}
