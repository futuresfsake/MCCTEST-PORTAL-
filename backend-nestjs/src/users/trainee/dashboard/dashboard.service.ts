import {
  HttpException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import {
  attendance_status_enum,
  enrollment_status_enum,
  outcome_status_enum,
  Prisma,
} from '../../../generated/prisma/client';
import { CATEGORY_ORDER } from '../../../competency/competency-progress';
import { PrismaService } from '../../../prisma/prisma.service';
import type {
  DashboardAttendance,
  DashboardCompetencyGroup,
  DashboardEnrollment,
  DashboardEnrollmentDetail,
  DashboardSession,
  TraineeDashboardPayload,
} from './dashboard.types';
import {
  completedAttendanceHours,
  completedAttendancePercentage,
} from '../../../common/attendance/attendance-hours';

/** Statuses that tie the trainee to a batch's live schedule. */
const ACTIVE_STATUSES: enrollment_status_enum[] = [
  enrollment_status_enum.ENROLLED,
  enrollment_status_enum.PENDING,
];

const RECENT_ATTENDANCE_LIMIT = 10;
const UPCOMING_SESSION_LIMIT = 5;

const enrollmentInclude = {
  batch: {
    include: {
      programs: {
        include: {
          program_schedule: { orderBy: { schedule_name: 'asc' } },
        },
      },
      trainer: {
        include: {
          users: {
            select: { first_name: true, middle_name: true, last_name: true },
          },
        },
      },
    },
  },
} satisfies Prisma.enrollmentsInclude;

type EnrollmentWithBatch = Prisma.enrollmentsGetPayload<{
  include: typeof enrollmentInclude;
}>;

function toDateOnly(value: Date): string {
  return value.toISOString().slice(0, 10);
}

/** TIME columns come back as 1970-01-01T<time>Z. */
function toTimeOnly(value: Date): string {
  return value.toISOString().slice(11, 16);
}

function fullName(person: {
  first_name: string;
  middle_name: string | null;
  last_name: string;
}): string {
  return [person.first_name, person.middle_name, person.last_name]
    .filter((part) => part?.trim())
    .join(' ');
}

/** Today's calendar date in server time, as a UTC-midnight Date for DATE columns. */
function startOfToday(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

@Injectable()
export class DashboardService {
  private readonly logger = new Logger(DashboardService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Builds the dashboard for the logged-in trainee. The trainee is always
   * resolved from the JWT user id — never from client input.
   */
  async getDashboard(userId: string): Promise<TraineeDashboardPayload> {
    try {
      const enrollments = await this.findEnrollments(userId);
      const details = await Promise.all(
        enrollments.map((e) => this.buildEnrollmentDetail(e)),
      );

      return {
        // Active enrollments come first, so the first one is the default card.
        defaultEnrollmentId: enrollments[0]?.id ?? null,
        enrollments: details,
      };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.error(
        `Failed to load trainee dashboard for user ${userId}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException(
        'Unable to load your dashboard right now. Please try again later.',
      );
    }
  }

  /**
   * Every enrollment of the trainee: ENROLLED/PENDING first, then the rest
   * (completed, withdrawn, dropped), each group newest first. Empty when the
   * trainee has never been enrolled.
   */
  private async findEnrollments(
    userId: string,
  ): Promise<EnrollmentWithBatch[]> {
    const trainee = await this.prisma.trainee.findUnique({
      where: { users_id: userId },
      select: { id: true },
    });
    if (!trainee) return [];

    const enrollments = await this.prisma.enrollments.findMany({
      where: { trainee_id: trainee.id },
      include: enrollmentInclude,
      orderBy: { enrolled_at: 'desc' },
    });

    const isActive = (e: EnrollmentWithBatch) =>
      ACTIVE_STATUSES.includes(e.enrollment_status);
    return [
      ...enrollments.filter(isActive),
      ...enrollments.filter((e) => !isActive(e)),
    ];
  }

  private async buildEnrollmentDetail(
    enrollment: EnrollmentWithBatch,
  ): Promise<DashboardEnrollmentDetail> {
    const isActive = ACTIVE_STATUSES.includes(enrollment.enrollment_status);
    const [attendance, competencies, upcomingSessions] = await Promise.all([
      this.getAttendance(
        enrollment.id,
        enrollment.batch.programs.total_training_hours,
      ),
      this.getCompetencies(enrollment),
      isActive ? this.getUpcomingSessions(enrollment.batch_id) : [],
    ]);

    return {
      ...this.mapEnrollment(enrollment),
      attendance,
      competencies,
      upcomingSessions,
    };
  }

  private mapEnrollment(enrollment: EnrollmentWithBatch): DashboardEnrollment {
    const { batch } = enrollment;
    const trainerUser = batch.trainer?.users;

    return {
      enrollmentId: enrollment.id,
      enrollmentStatus: enrollment.enrollment_status,
      enrolledAt: enrollment.enrolled_at.toISOString(),
      idCardNumber: enrollment.id_card_number,
      program: {
        id: batch.programs.id,
        name: batch.programs.name,
        programCode: batch.programs.program_code,
        schedules: batch.programs.program_schedule.map((schedule) => ({
          scheduleName: schedule.schedule_name,
          days: schedule.days,
          startTime: toTimeOnly(schedule.start_time),
          endTime: toTimeOnly(schedule.end_time),
        })),
      },
      batch: {
        id: batch.id,
        batchName: batch.batch_name,
        batchStatus: batch.batch_status,
        startDate: toDateOnly(batch.start_date),
        endDate: toDateOnly(batch.end_date),
        startDateConfirmedAt:
          batch.start_date_confirmed_at?.toISOString() ?? null,
      },
      trainer: trainerUser ? { name: fullName(trainerUser) } : null,
    };
  }

  private async getAttendance(
    enrollmentId: string,
    totalTrainingHours: Prisma.Decimal | null,
  ): Promise<DashboardAttendance> {
    const counts = Object.fromEntries(
      Object.values(attendance_status_enum).map((status) => [status, 0]),
    ) as Record<attendance_status_enum, number>;

    const [grouped, records] = await Promise.all([
      this.prisma.attendance.groupBy({
        by: ['status'],
        where: { enrollment_id: enrollmentId },
        _count: { _all: true },
      }),
      this.prisma.attendance.findMany({
        where: { enrollment_id: enrollmentId },
        include: {
          training_session: {
            select: { session_date: true, topics_covered: true, hours: true },
          },
        },
        orderBy: { training_session: { session_date: 'desc' } },
      }),
    ]);

    for (const row of grouped) counts[row.status] = row._count._all;
    const totalSessions = grouped.reduce(
      (sum, row) => sum + row._count._all,
      0,
    );
    const hoursCompleted = completedAttendanceHours(
      records.map((record) => ({
        status: record.status,
        hours: Number(record.training_session.hours),
      })),
    );
    const recent = records.slice(0, RECENT_ATTENDANCE_LIMIT);

    return {
      counts,
      totalSessions,
      hoursCompleted,
      totalTrainingHours: totalTrainingHours
        ? Number(totalTrainingHours)
        : null,
      attendancePercentage: completedAttendancePercentage(
        hoursCompleted,
        totalTrainingHours ? Number(totalTrainingHours) : null,
      ),
      recent: recent.map((record) => ({
        id: record.id,
        sessionDate: toDateOnly(record.training_session.session_date),
        topicsCovered: record.training_session.topics_covered,
        status: record.status,
        remarks: record.remarks,
      })),
    };
  }

  /**
   * Every learning outcome of the enrolled program, with this enrollment's
   * status. Outcomes without a status row are NOT_YET_ASSESSED.
   */
  private async getCompetencies(
    enrollment: EnrollmentWithBatch,
  ): Promise<DashboardCompetencyGroup[]> {
    const competencies = await this.prisma.competency.findMany({
      // Retired competencies and outcomes are not part of the progress.
      where: { program_id: enrollment.batch.program_id, is_active: true },
      include: {
        competency_category: { select: { category_name: true } },
        learning_outcome: {
          where: { is_active: true },
          include: {
            trainee_outcome_status: {
              where: { enrollment_id: enrollment.id },
              select: { status: true, date_checked: true },
              take: 1,
            },
          },
          orderBy: [{ sort_order: 'asc' }, { outcome_number: 'asc' }],
        },
      },
      orderBy: [{ sort_order: 'asc' }, { competency_code: 'asc' }],
    });

    return CATEGORY_ORDER.map((category) => ({
      category,
      competencies: competencies
        .filter((c) => c.competency_category.category_name === category)
        .map((c) => ({
          competencyId: c.competency_id,
          competencyCode: c.competency_code,
          competencyTitle: c.competency_title,
          outcomes: c.learning_outcome.map((outcome) => {
            const status = outcome.trainee_outcome_status[0];
            return {
              learningOutcomeId: outcome.learning_outcome_id,
              outcomeNumber: outcome.outcome_number,
              outcomeDescription: outcome.outcome_description,
              status: status?.status ?? outcome_status_enum.NOT_YET_ASSESSED,
              dateChecked: status?.date_checked
                ? toDateOnly(status.date_checked)
                : null,
            };
          }),
        })),
    })).filter((group) => group.competencies.length > 0);
  }

  private async getUpcomingSessions(
    batchId: string,
  ): Promise<DashboardSession[]> {
    const sessions = await this.prisma.training_session.findMany({
      where: { batch_id: batchId, session_date: { gte: startOfToday() } },
      select: { session_id: true, session_date: true, topics_covered: true },
      orderBy: { session_date: 'asc' },
      take: UPCOMING_SESSION_LIMIT,
    });

    return sessions.map((session) => ({
      sessionId: session.session_id,
      sessionDate: toDateOnly(session.session_date),
      topicsCovered: session.topics_covered,
    }));
  }
}
