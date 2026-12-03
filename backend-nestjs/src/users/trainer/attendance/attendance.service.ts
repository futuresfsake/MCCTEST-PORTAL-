import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import ExcelJS from 'exceljs';
import {
  Prisma,
  attendance_status_enum,
  batch_status_enum,
  enrollment_status_enum,
} from '../../../generated/prisma/client';
import { completedAttendancePercentage } from '../../../common/attendance/attendance-hours';
import { PrismaService } from '../../../prisma/prisma.service';
import { SaveAttendanceDto } from './dto/save-attendance.dto';
import {
  isHoursCompleted,
  SESSION_HOURS_STEP,
  suggestedSessionHours,
} from './attendance.constants';

const DAY_NAMES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;

type TrainerBatch = Prisma.batchGetPayload<{
  include: {
    programs: { include: { program_schedule: true } };
    trainer: {
      include: {
        users: {
          select: { first_name: true; middle_name: true; last_name: true };
        };
      };
    };
  };
}>;

@Injectable()
export class AttendanceService {
  constructor(private readonly prisma: PrismaService) {}

  async listBatches(trainerId: string) {
    const batches = await this.prisma.batch.findMany({
      where: {
        trainer: { is: { user_id: trainerId } },
        OR: [
          { batch_status: batch_status_enum.ONGOING },
          { training_session: { some: {} } },
        ],
      },
      include: {
        programs: {
          include: { program_schedule: { orderBy: { schedule_name: 'asc' } } },
        },
        trainer: {
          include: {
            users: {
              select: { first_name: true, middle_name: true, last_name: true },
            },
          },
        },
      },
      orderBy: { start_date: 'asc' },
    });
    return batches.map((batch) => this.batchSummary(batch));
  }

  async getSession(trainerId: string, batchId: string, date: string) {
    const batch = await this.findBatch(trainerId, batchId);
    const sessionDate = this.parseDate(date);
    this.assertDateRange(batch, sessionDate);
    const session = await this.prisma.training_session.findUnique({
      where: {
        batch_id_session_date: { batch_id: batchId, session_date: sessionDate },
      },
      include: {
        attendance: {
          include: {
            enrollments: {
              include: {
                trainee: {
                  include: {
                    users: {
                      select: {
                        first_name: true,
                        middle_name: true,
                        last_name: true,
                      },
                    },
                  },
                },
              },
            },
          },
          orderBy: { enrollments: { trainee_id: 'asc' } },
        },
      },
    });
    if (batch.batch_status !== batch_status_enum.ONGOING && !session) {
      throw new ConflictException(
        'This batch has no saved attendance session for that date',
      );
    }
    const enrollments = await this.roster(
      batchId,
      session?.session_id,
      sessionDate,
    );
    const byEnrollment = new Map(
      (session?.attendance ?? []).map((row) => [row.enrollment_id, row]),
    );
    const entries = enrollments.map((enrollment) => {
      const row = byEnrollment.get(enrollment.id);
      return {
        enrollmentId: enrollment.id,
        traineeName: this.traineeName(enrollment.trainee.users),
        status: row?.status ?? null,
        remark: row?.remarks ?? '',
        readOnly:
          enrollment.enrollment_status !== enrollment_status_enum.ENROLLED,
      };
    });
    return {
      batch: this.batchSummary(batch),
      date,
      scheduled: this.isScheduled(batch, sessionDate),
      suggestedHours: this.defaultHours(batch, sessionDate),
      session: session
        ? {
            id: session.session_id,
            hours: Number(session.hours),
            updatedAt: session.updated_at.toISOString(),
            topics: session.topics_covered,
          }
        : null,
      readOnly: batch.batch_status !== batch_status_enum.ONGOING,
      entries,
      counts: this.counts(entries),
    };
  }

  async listSessions(trainerId: string, batchId: string) {
    const batch = await this.findBatch(trainerId, batchId);
    const sessions = await this.prisma.training_session.findMany({
      where: { batch_id: batch.id },
      include: {
        attendance: { select: { status: true } },
        users_training_updated_by: {
          select: { first_name: true, middle_name: true, last_name: true },
        },
      },
      orderBy: { session_date: 'desc' },
    });
    const recordedDates = new Set(
      sessions.map((session) => this.dateString(session.session_date)),
    );
    const end = this.today();
    const missingDates: string[] = [];
    for (
      let date = new Date(batch.start_date);
      date <= end;
      date = new Date(date.getTime() + 24 * 60 * 60 * 1000)
    ) {
      if (
        this.isScheduled(batch, date) &&
        !recordedDates.has(this.dateString(date))
      ) {
        missingDates.push(this.dateString(date));
      }
    }
    return {
      sessions: sessions.map((session) => ({
        id: session.session_id,
        date: this.dateString(session.session_date),
        hours: Number(session.hours),
        updatedAt: session.updated_at.toISOString(),
        updatedBy: session.users_training_updated_by
          ? this.traineeName(session.users_training_updated_by)
          : 'Unknown trainer',
        scheduled: this.isScheduled(batch, session.session_date),
        counts: this.counts(session.attendance),
      })),
      missingDates,
    };
  }

  async summary(trainerId: string, batchId: string) {
    const batch = await this.findBatch(trainerId, batchId);
    const enrollments = await this.prisma.enrollments.findMany({
      where: { batch_id: batch.id },
      include: {
        trainee: {
          include: {
            users: {
              select: { first_name: true, middle_name: true, last_name: true },
            },
          },
        },
        attendance: {
          include: { training_session: { select: { hours: true } } },
        },
      },
      orderBy: { trainee_id: 'asc' },
    });
    const totalHours = batch.programs.total_training_hours
      ? Number(batch.programs.total_training_hours)
      : null;
    return {
      batch: this.batchSummary(batch),
      totalProgramHours: totalHours,
      trainees: enrollments.map((enrollment) => {
        const counts = this.counts(enrollment.attendance);
        const hoursCompleted = enrollment.attendance.reduce(
          (sum, row) =>
            sum +
            (isHoursCompleted(row.status)
              ? Number(row.training_session.hours)
              : 0),
          0,
        );
        return {
          enrollmentId: enrollment.id,
          traineeName: this.traineeName(enrollment.trainee.users),
          hoursCompleted,
          percentage: completedAttendancePercentage(hoursCompleted, totalHours),
          counts,
        };
      }),
    };
  }

  async save(trainerId: string, batchId: string, dto: SaveAttendanceDto) {
    const batch = await this.findBatch(trainerId, batchId);
    this.assertOngoing(batch);
    const sessionDate = this.parseDate(dto.sessionDate);
    this.assertDateRange(batch, sessionDate);
    if ((dto.hours / SESSION_HOURS_STEP) % 1 !== 0) {
      throw new BadRequestException('Hours must be in 0.25-hour steps');
    }
    if (sessionDate < this.today()) {
      if (!dto.reason?.trim() || dto.reason.trim().length < 5) {
        throw new BadRequestException(
          'A reason of at least 5 characters is required when saving a past session',
        );
      }
    }
    if (dto.entries.length === 0) {
      throw new BadRequestException(
        'Attendance cannot be saved for an empty roster',
      );
    }

    const existingSession = await this.prisma.training_session.findUnique({
      where: {
        batch_id_session_date: { batch_id: batchId, session_date: sessionDate },
      },
      select: { session_id: true },
    });
    const roster = await this.roster(
      batchId,
      existingSession?.session_id,
      sessionDate,
    );
    const expectedIds = new Set(roster.map((item) => item.id));
    const editableIds = new Set(
      roster
        .filter(
          (item) => item.enrollment_status === enrollment_status_enum.ENROLLED,
        )
        .map((item) => item.id),
    );
    const providedIds = new Set(dto.entries.map((entry) => entry.enrollmentId));
    if (providedIds.size !== dto.entries.length) {
      throw new BadRequestException('Duplicate trainee attendance rows found');
    }
    if (dto.entries.some((entry) => !expectedIds.has(entry.enrollmentId))) {
      throw new BadRequestException(
        'Attendance can only be recorded for enrolled trainees',
      );
    }
    const missingNames = roster
      .filter((entry) => !providedIds.has(entry.id))
      .map((entry) => this.traineeName(entry.trainee.users));
    if (missingNames.length > 0) {
      throw new BadRequestException(
        `Missing attendance status for: ${missingNames.join(', ')}`,
      );
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.lockOwnedOngoingBatch(tx, trainerId, batchId);
        await tx.$queryRaw`
          SELECT "session_id"
          FROM "training_session"
          WHERE "batch_id" = ${batchId}::uuid
            AND "session_date" = ${sessionDate}::date
          FOR UPDATE
        `;
        const existing = await tx.training_session.findUnique({
          where: {
            batch_id_session_date: {
              batch_id: batchId,
              session_date: sessionDate,
            },
          },
          include: { attendance: true },
        });
        if (existing && !dto.expectedUpdatedAt) {
          throw new ConflictException(
            'This session already exists. Reload before saving.',
          );
        }
        if (
          existing &&
          existing.updated_at.getTime() !==
            new Date(dto.expectedUpdatedAt!).getTime()
        ) {
          throw new ConflictException(
            'This session changed elsewhere. Reload before saving.',
          );
        }
        if (!existing && dto.expectedUpdatedAt) {
          throw new ConflictException(
            'This session was removed elsewhere. Reload before saving.',
          );
        }
        const oldByEnrollment = new Map(
          (existing?.attendance ?? []).map((row) => [row.enrollment_id, row]),
        );
        const changes: Array<{
          id: string;
          enrollmentId: string;
          oldStatus: attendance_status_enum;
          newStatus: attendance_status_enum;
          oldRemark: string | null;
          newRemark: string | null;
        }> = [];
        const additions: Array<{
          enrollmentId: string;
          status: attendance_status_enum;
          remark: string | null;
        }> = [];
        for (const entry of dto.entries) {
          const old = oldByEnrollment.get(entry.enrollmentId);
          const newRemark = entry.remark?.trim() || null;
          if (!editableIds.has(entry.enrollmentId)) {
            if (
              !old ||
              old.status !== entry.status ||
              old.remarks !== newRemark
            ) {
              throw new BadRequestException(
                'Withdrawn trainee attendance is read-only',
              );
            }
            continue;
          }
          if (old) {
            if (old.status !== entry.status || old.remarks !== newRemark) {
              changes.push({
                id: old.id,
                enrollmentId: entry.enrollmentId,
                oldStatus: old.status,
                newStatus: entry.status,
                oldRemark: old.remarks,
                newRemark,
              });
            }
          } else {
            additions.push({
              enrollmentId: entry.enrollmentId,
              status: entry.status,
              remark: newRemark,
            });
          }
        }
        const hoursChanged = existing
          ? Number(existing.hours) !== dto.hours
          : true;
        const nextTopics =
          dto.topics === undefined
            ? (existing?.topics_covered ?? null)
            : dto.topics.trim() || null;
        const topicsChanged = existing
          ? existing.topics_covered !== nextTopics
          : nextTopics !== null;
        const sessionChanged =
          !existing ||
          hoursChanged ||
          topicsChanged ||
          changes.length > 0 ||
          additions.length > 0;
        const now = new Date();
        const session = existing
          ? sessionChanged
            ? await tx.training_session.update({
                where: { session_id: existing.session_id },
                data: {
                  hours: dto.hours,
                  topics_covered: nextTopics,
                  updated_at: now,
                  updated_by: trainerId,
                },
              })
            : existing
          : await tx.training_session.create({
              data: {
                batch_id: batchId,
                session_date: sessionDate,
                hours: dto.hours,
                topics_covered: nextTopics,
                created_by: trainerId,
                updated_by: trainerId,
              },
            });

        if (changes.length > 0) {
          await tx.$executeRaw(Prisma.sql`
            UPDATE "attendance" AS a
            SET "status" = v."status"::"attendance_status_enum",
                "remarks" = v."remarks",
                "updated_at" = ${now},
                "updated_by" = ${trainerId}::uuid
            FROM (VALUES ${Prisma.join(
              changes.map(
                (change) => Prisma.sql`
                  (${change.id}::uuid, ${change.newStatus}::text, ${change.newRemark}::text)
                `,
              ),
            )}) AS v("id", "status", "remarks")
            WHERE a."id" = v."id"
          `);
        }

        const createdRows =
          additions.length > 0
            ? await tx.attendance.createManyAndReturn({
                data: additions.map((entry) => ({
                  session_id: session.session_id,
                  enrollment_id: entry.enrollmentId,
                  status: entry.status,
                  remarks: entry.remark,
                  recorded_by: trainerId,
                  updated_at: now,
                  updated_by: trainerId,
                })),
              })
            : [];
        const historyRows: Prisma.attendance_historyCreateManyInput[] = [
          ...changes.flatMap((change) => [
            ...(change.oldStatus !== change.newStatus
              ? [
                  {
                    session_id: session.session_id,
                    batch_id: batchId,
                    session_date: sessionDate,
                    attendance_id: change.id,
                    enrollment_id: change.enrollmentId,
                    event_type: 'STATUS_CHANGED' as const,
                    old_status: change.oldStatus,
                    new_status: change.newStatus,
                    changed_by: trainerId,
                    reason: dto.reason,
                  },
                ]
              : []),
            ...(change.oldRemark !== change.newRemark
              ? [
                  {
                    session_id: session.session_id,
                    batch_id: batchId,
                    session_date: sessionDate,
                    attendance_id: change.id,
                    enrollment_id: change.enrollmentId,
                    event_type: 'REMARK_CHANGED' as const,
                    old_remarks: change.oldRemark,
                    new_remarks: change.newRemark,
                    changed_by: trainerId,
                    reason: dto.reason,
                  },
                ]
              : []),
          ]),
          ...createdRows.map((created) => ({
            session_id: session.session_id,
            batch_id: batchId,
            session_date: sessionDate,
            attendance_id: created.id,
            enrollment_id: created.enrollment_id,
            event_type: 'RECORDED' as const,
            new_status: created.status,
            new_remarks: created.remarks,
            changed_by: trainerId,
            reason: dto.reason,
          })),
          ...(hoursChanged
            ? [
                {
                  session_id: session.session_id,
                  batch_id: batchId,
                  session_date: sessionDate,
                  event_type: 'HOURS_CHANGED' as const,
                  old_hours: existing?.hours ?? null,
                  new_hours: dto.hours,
                  changed_by: trainerId,
                  reason: dto.reason,
                },
              ]
            : []),
          ...(topicsChanged
            ? [
                {
                  session_id: session.session_id,
                  batch_id: batchId,
                  session_date: sessionDate,
                  event_type: 'TOPICS_CHANGED' as const,
                  old_topics: existing?.topics_covered ?? null,
                  new_topics: nextTopics,
                  changed_by: trainerId,
                  reason: dto.reason,
                },
              ]
            : []),
        ];
        if (historyRows.length > 0) {
          await tx.attendance_history.createMany({ data: historyRows });
        }
        return {
          sessionId: session.session_id,
          updatedAt: session.updated_at.toISOString(),
        };
      });
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Another save won this session. Reload before saving.',
        );
      }
      throw error;
    }
  }

  async exportXlsx(
    trainerId: string,
    batchId: string,
    from?: string,
    to?: string,
  ) {
    const batch = await this.findBatch(trainerId, batchId);
    if (
      batch.batch_status !== batch_status_enum.ONGOING &&
      batch.batch_status !== batch_status_enum.CLOSED
    ) {
      throw new NotFoundException('Batch attendance is unavailable for export');
    }
    const fromDate = from ? this.parseDate(from) : null;
    const toDate = to ? this.parseDate(to) : null;
    if (fromDate && toDate && fromDate > toDate) {
      throw new BadRequestException(
        'Export from date must be on or before export to date',
      );
    }
    const sessions = await this.prisma.training_session.findMany({
      where: {
        batch_id: batch.id,
        ...(from || to
          ? {
              session_date: {
                ...(from ? { gte: this.parseDate(from) } : {}),
                ...(to ? { lte: this.parseDate(to) } : {}),
              },
            }
          : {}),
      },
      include: { attendance: true },
      orderBy: { session_date: 'asc' },
    });
    if (sessions.length === 0) {
      throw new ConflictException('The batch has no saved sessions to export');
    }
    const enrollments = await this.prisma.enrollments.findMany({
      where: { batch_id: batch.id },
      include: {
        trainee: {
          include: {
            users: {
              select: {
                system_id: true,
                first_name: true,
                middle_name: true,
                last_name: true,
              },
            },
          },
        },
      },
      orderBy: { trainee_id: 'asc' },
    });
    const sessionDates = sessions.map((session) =>
      this.dateString(session.session_date),
    );
    const programHours = batch.programs.total_training_hours
      ? Number(batch.programs.total_training_hours)
      : null;
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'MCCTEST Portal';
    workbook.created = new Date();
    const sheet = workbook.addWorksheet('Attendance');
    const statusColumns = sessions.map((session) => ({
      header: this.dateString(session.session_date),
      key: session.session_id,
      width: 14,
    }));
    const summaryColumns = [
      { header: 'Present', key: 'present', width: 11 },
      { header: 'Absent', key: 'absent', width: 11 },
      { header: 'Late', key: 'late', width: 11 },
      { header: 'Excused', key: 'excused', width: 11 },
      { header: 'Hours completed', key: 'hours', width: 17 },
      { header: 'Program hours %', key: 'percentage', width: 17 },
      { header: 'Remarks', key: 'remarks', width: 40 },
    ];
    sheet.columns = [
      { header: 'Trainee', key: 'trainee', width: 30 },
      { header: 'System ID', key: 'systemId', width: 18 },
      ...statusColumns,
      ...summaryColumns,
    ];
    const lastColumn = sheet.columnCount;
    const generatedAt = new Intl.DateTimeFormat('en-PH', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Manila',
    }).format(new Date());
    sheet.mergeCells(1, 1, 1, lastColumn);
    sheet.getCell(1, 1).value = 'MCCTEST TRAINER ATTENDANCE';
    sheet.getCell(1, 1).font = { bold: true, size: 16 };
    sheet.getCell(2, 1).value = 'Program';
    sheet.getCell(2, 2).value = this.safeExcelText(batch.programs.name);
    sheet.getCell(3, 1).value = 'Batch';
    sheet.getCell(3, 2).value = this.safeExcelText(batch.batch_name);
    sheet.getCell(4, 1).value = 'Trainer';
    sheet.getCell(4, 2).value = this.safeExcelText(
      this.traineeName(batch.trainer.users),
    );
    sheet.getCell(5, 1).value = 'Date range';
    sheet.getCell(5, 2).value =
      `${sessionDates[0]} to ${sessionDates[sessionDates.length - 1]}`;
    sheet.getCell(6, 1).value = 'Generated';
    sheet.getCell(6, 2).value = generatedAt;
    const hoursRow = sheet.getRow(8);
    hoursRow.getCell(1).value = 'Session hours';
    sessions.forEach((session, index) => {
      hoursRow.getCell(index + 3).value =
        `${Number(session.hours).toFixed(2)} h`;
    });
    hoursRow.font = { italic: true, color: { argb: 'FF475569' } };
    const headerRow = sheet.getRow(9);
    headerRow.values = [
      'Trainee',
      'System ID',
      ...sessionDates,
      ...summaryColumns.map((column) => column.header),
    ];
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E3A8A' },
    };
    sheet.views = [{ state: 'frozen', xSplit: 2, ySplit: 9 }];

    for (const enrollment of enrollments) {
      const bySession = new Map(
        sessions.map((session) => [
          session.session_id,
          session.attendance.find((row) => row.enrollment_id === enrollment.id),
        ]),
      );
      const statuses = sessions.map(
        (session) => bySession.get(session.session_id)?.status ?? null,
      );
      const counts = this.counts(statuses.map((status) => ({ status })));
      const hours = sessions.reduce((sum, session) => {
        const row = bySession.get(session.session_id);
        return (
          sum +
          (row && isHoursCompleted(row.status) ? Number(session.hours) : 0)
        );
      }, 0);
      const percentage = completedAttendancePercentage(hours, programHours);
      const remarks = sessions
        .map((session) => {
          const remark = bySession.get(session.session_id)?.remarks?.trim();
          return remark
            ? this.safeExcelText(
                `${this.dateString(session.session_date)}: ${remark}`,
              )
            : null;
        })
        .filter((remark): remark is string => remark !== null)
        .join(' | ');
      const row = sheet.addRow([
        this.safeExcelText(this.traineeName(enrollment.trainee.users)),
        this.safeExcelText(enrollment.trainee.users?.system_id ?? ''),
        ...statuses.map((status) => this.statusLetter(status ?? '')),
        counts.PRESENT,
        counts.ABSENT,
        counts.LATE,
        counts.EXCUSED,
        hours,
        percentage,
        remarks,
      ]);
      row.getCell(2).numFmt = '@';
      row.eachCell((cell) => {
        cell.border = {
          bottom: { style: 'hair', color: { argb: 'FFE2E8F0' } },
        };
      });
    }
    sheet.autoFilter = {
      from: { row: 9, column: 1 },
      to: { row: 9 + enrollments.length, column: lastColumn },
    };
    return Buffer.from(await workbook.xlsx.writeBuffer());
  }

  async deleteSession(trainerId: string, batchId: string, date: string) {
    const batch = await this.findBatch(trainerId, batchId);
    this.assertOngoing(batch);
    const sessionDate = this.parseDate(date);
    this.assertDateRange(batch, sessionDate);
    return this.prisma.$transaction(async (tx) => {
      await this.lockOwnedOngoingBatch(tx, trainerId, batchId);
      await tx.$queryRaw`
        SELECT "session_id"
        FROM "training_session"
        WHERE "batch_id" = ${batchId}::uuid
          AND "session_date" = ${sessionDate}::date
        FOR UPDATE
      `;
      const session = await tx.training_session.findUnique({
        where: {
          batch_id_session_date: {
            batch_id: batchId,
            session_date: sessionDate,
          },
        },
        include: { attendance: true },
      });
      if (!session) {
        throw new NotFoundException('Session not found');
      }
      if (session.attendance.length > 0) {
        throw new ConflictException(
          'A session with attendance rows cannot be deleted',
        );
      }
      await tx.attendance_history.create({
        data: {
          session_id: session.session_id,
          batch_id: batch.id,
          session_date: sessionDate,
          event_type: 'SESSION_DELETED',
          changed_by: trainerId,
        },
      });
      await tx.training_session.delete({
        where: { session_id: session.session_id },
      });
      return { deleted: true };
    });
  }

  async history(trainerId: string, batchId: string, date: string) {
    const batch = await this.findBatch(trainerId, batchId);
    const sessionDate = this.parseDate(date);
    this.assertDateRange(batch, sessionDate);
    return this.prisma.attendance_history.findMany({
      where: { batch_id: batch.id, session_date: sessionDate },
      include: {
        users: {
          select: { first_name: true, middle_name: true, last_name: true },
        },
      },
      orderBy: { changed_at: 'desc' },
    });
  }

  private async findBatch(
    trainerId: string,
    batchId: string,
  ): Promise<TrainerBatch> {
    const batch = await this.prisma.batch.findFirst({
      where: {
        id: batchId,
        trainer: { is: { user_id: trainerId } },
      },
      include: {
        programs: {
          include: { program_schedule: { orderBy: { schedule_name: 'asc' } } },
        },
        trainer: {
          include: {
            users: {
              select: { first_name: true, middle_name: true, last_name: true },
            },
          },
        },
      },
    });
    if (!batch)
      throw new NotFoundException(
        'Batch not found or unavailable for attendance',
      );
    return batch;
  }

  private assertOngoing(batch: TrainerBatch) {
    if (batch.batch_status !== batch_status_enum.ONGOING) {
      throw new ConflictException(
        'Attendance can only be recorded while the batch is ONGOING',
      );
    }
  }

  private async lockOwnedOngoingBatch(
    tx: Prisma.TransactionClient,
    trainerId: string,
    batchId: string,
  ) {
    const locked = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT b."id"
      FROM "batch" AS b
      INNER JOIN "trainer" AS t ON t."id" = b."trainer_id"
      WHERE b."id" = ${batchId}::uuid
        AND t."user_id" = ${trainerId}::uuid
      FOR SHARE OF b
    `);
    if (locked.length === 0) {
      throw new NotFoundException(
        'Batch not found or unavailable for attendance',
      );
    }
    const batch = await tx.batch.findUnique({
      where: { id: batchId },
      select: { batch_status: true },
    });
    if (!batch) {
      throw new NotFoundException('Batch not found');
    }
    if (batch.batch_status !== batch_status_enum.ONGOING) {
      throw new ConflictException(
        'Attendance can only be recorded while the batch is ONGOING',
      );
    }
  }

  private async roster(
    batchId: string,
    sessionId?: string,
    sessionDate?: Date,
  ) {
    return this.prisma.enrollments.findMany({
      where: {
        batch_id: batchId,
        OR: [
          {
            enrollment_status: enrollment_status_enum.ENROLLED,
            ...(sessionDate
              ? { enrolled_at: { lte: this.manilaDayEnd(sessionDate) } }
              : {}),
          },
          ...(sessionId
            ? [{ attendance: { some: { session_id: sessionId } } }]
            : []),
        ],
      },
      include: {
        trainee: {
          include: {
            users: {
              select: { first_name: true, middle_name: true, last_name: true },
            },
          },
        },
      },
      orderBy: { trainee_id: 'asc' },
    });
  }

  private assertDateRange(batch: TrainerBatch, date: Date) {
    if (date < batch.start_date || date > this.today())
      throw new BadRequestException(
        'Session date must be from the batch start date through today',
      );
  }

  private parseDate(value: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw new BadRequestException('Invalid session date');
    }
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== value
    ) {
      throw new BadRequestException('Invalid session date');
    }
    return date;
  }

  private today() {
    const now = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Manila',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    return this.parseDate(now);
  }

  private manilaDayEnd(date: Date) {
    return new Date(
      Date.UTC(
        date.getUTCFullYear(),
        date.getUTCMonth(),
        date.getUTCDate() + 1,
      ) -
        8 * 60 * 60 * 1000 -
        1,
    );
  }

  private dateString(value: Date) {
    return value.toISOString().slice(0, 10);
  }

  private isScheduled(batch: TrainerBatch, date: Date) {
    const day = DAY_NAMES[date.getUTCDay()];
    return batch.programs.program_schedule.some((schedule) =>
      schedule.days.includes(day),
    );
  }

  private defaultHours(batch: TrainerBatch, date: Date) {
    const day = DAY_NAMES[date.getUTCDay()];
    return suggestedSessionHours(
      batch.programs.program_schedule
        .filter((schedule) => schedule.days.includes(day))
        .reduce(
          (hours, schedule) =>
            hours +
            (schedule.end_time.getTime() - schedule.start_time.getTime()) /
              3600000,
          0,
        ),
    );
  }

  private batchSummary(batch: TrainerBatch) {
    return {
      id: batch.id,
      name: batch.batch_name,
      programName: batch.programs.name,
      programHours: batch.programs.total_training_hours
        ? Number(batch.programs.total_training_hours)
        : null,
      startDate: this.dateString(batch.start_date),
      endDate: this.dateString(batch.end_date),
      status: batch.batch_status,
      schedules: batch.programs.program_schedule.map((schedule) => ({
        name: schedule.schedule_name,
        days: schedule.days,
        startTime: schedule.start_time.toISOString().slice(11, 16),
        endTime: schedule.end_time.toISOString().slice(11, 16),
      })),
    };
  }

  private traineeName(
    user: {
      first_name: string;
      middle_name: string | null;
      last_name: string;
    } | null,
  ) {
    if (!user) return 'Unknown trainee';
    return [user.first_name, user.middle_name, user.last_name]
      .filter(Boolean)
      .join(' ');
  }

  private counts(rows: Array<{ status: attendance_status_enum | null }>) {
    return rows.reduce(
      (counts, row) => {
        if (row.status) counts[row.status] += 1;
        return counts;
      },
      { PRESENT: 0, ABSENT: 0, LATE: 0, EXCUSED: 0 },
    );
  }

  private safeExcelText(value: string) {
    return /^[=+\-@]/.test(value) ? `'${value}` : value;
  }

  private statusLetter(status: attendance_status_enum | '') {
    if (status === 'PRESENT') return 'P';
    if (status === 'ABSENT') return 'A';
    if (status === 'LATE') return 'L';
    if (status === 'EXCUSED') return 'E';
    return '';
  }
}
