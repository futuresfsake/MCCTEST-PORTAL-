import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  batch_status_enum,
  enrollment_status_enum,
  roster_export_scope_enum,
} from '../../../generated/prisma/enums';
import { PrismaService } from '../../../prisma/prisma.service';
import { completedAttendanceHours } from '../../../common/attendance/attendance-hours';
import { ROSTER_PAGE_SIZE, RosterQueryDto } from './dto/roster-query.dto';

const MAX_PROGRAM_EXPORT_BATCHES = 50;

@Injectable()
export class RecordsService {
  constructor(private readonly prisma: PrismaService) {}

  async getPrograms(trainerId: string) {
    const batches = await this.prisma.batch.findMany({
      where: {
        trainer: {
          is: { user_id: trainerId },
        },
        batch_status: {
          in: [
            batch_status_enum.OPEN,
            batch_status_enum.ONGOING,
            batch_status_enum.CLOSED,
          ],
        },
      },
      select: {
        id: true,
        batch_name: true,
        start_date: true,
        end_date: true,
        batch_status: true,
        programs: {
          select: {
            id: true,
            name: true,
            program_code: true,
          },
        },
      },
      orderBy: [{ programs: { name: 'asc' } }, { start_date: 'desc' }],
    });

    const enrollmentCounts = await this.prisma.enrollments.groupBy({
      by: ['batch_id', 'enrollment_status'],
      where: {
        batch_id: {
          in: batches.map((batch) => batch.id),
        },
        enrollment_status: {
          in: [
            enrollment_status_enum.ENROLLED,
            enrollment_status_enum.COMPLETED,
            enrollment_status_enum.WITHDRAWN,
            enrollment_status_enum.DROPPED,
          ],
        },
      },
      _count: {
        _all: true,
      },
    });

    const enrollmentCountMap = new Map<
      string,
      { eligible: number; inactive: number }
    >();

    for (const item of enrollmentCounts) {
      const counts = enrollmentCountMap.get(item.batch_id) ?? {
        eligible: 0,
        inactive: 0,
      };

      if (
        item.enrollment_status === enrollment_status_enum.ENROLLED ||
        item.enrollment_status === enrollment_status_enum.COMPLETED
      ) {
        counts.eligible += item._count._all;
      } else {
        counts.inactive += item._count._all;
      }

      enrollmentCountMap.set(item.batch_id, counts);
    }

    const programMap = new Map<
      string,
      {
        programId: string;
        programName: string;
        programCode: string;
        eligibleTraineeCount: number;
        inactiveTraineeCount: number;
        batches: Array<{
          batchId: string;
          batchName: string;
          startDate: Date;
          endDate: Date | null;
          status: batch_status_enum;
          eligibleTraineeCount: number;
          inactiveTraineeCount: number;
        }>;
      }
    >();

    for (const batch of batches) {
      const programId = batch.programs.id;
      const counts = enrollmentCountMap.get(batch.id) ?? {
        eligible: 0,
        inactive: 0,
      };

      const eligibleCount = counts.eligible;
      const inactiveCount = counts.inactive;

      if (!programMap.has(programId)) {
        programMap.set(programId, {
          programId,
          programName: batch.programs.name,
          programCode: batch.programs.program_code,
          eligibleTraineeCount: 0,
          inactiveTraineeCount: 0,
          batches: [],
        });
      }

      const program = programMap.get(programId)!;

      program.batches.push({
        batchId: batch.id,
        batchName: batch.batch_name,
        startDate: batch.start_date,
        endDate: batch.end_date,
        status: batch.batch_status,
        eligibleTraineeCount: eligibleCount,
        inactiveTraineeCount: inactiveCount,
      });

      program.eligibleTraineeCount += eligibleCount;
      program.inactiveTraineeCount += inactiveCount;
    }

    return Array.from(programMap.values());
  }

  async getBatchRoster(
    trainerId: string,
    batchId: string,
    query: RosterQueryDto,
  ) {
    // Verify that this batch belongs to the logged-in trainer.
    const batch = await this.prisma.batch.findFirst({
      where: {
        id: batchId,
        trainer: {
          is: { user_id: trainerId },
        },
        batch_status: {
          in: [
            batch_status_enum.OPEN,
            batch_status_enum.ONGOING,
            batch_status_enum.CLOSED,
          ],
        },
      },
      select: { id: true },
    });

    if (!batch) {
      throw new NotFoundException('Batch not found.');
    }

    const searchTerms = query.search?.trim().split(/\s+/).filter(Boolean);

    const searchFilter = searchTerms?.length
      ? {
          OR: [
            {
              AND: searchTerms.map((term) => ({
                trainee: {
                  is: {
                    users: {
                      is: {
                        OR: [
                          {
                            first_name: {
                              contains: term,
                              mode: 'insensitive' as const,
                            },
                          },
                          {
                            last_name: {
                              contains: term,
                              mode: 'insensitive' as const,
                            },
                          },
                          {
                            middle_name: {
                              contains: term,
                              mode: 'insensitive' as const,
                            },
                          },
                        ],
                      },
                    },
                  },
                },
              })),
            },
            {
              trainee: {
                is: {
                  users: {
                    is: {
                      system_id: {
                        contains: query.search?.trim(),
                        mode: 'insensitive' as const,
                      },
                    },
                  },
                },
              },
            },
          ],
        }
      : {};

    const where = {
      batch_id: batchId,
      ...(query.status ? { enrollment_status: query.status } : {}),
      ...searchFilter,
    };

    const [enrollments, total] = await Promise.all([
      this.prisma.enrollments.findMany({
        where,
        select: {
          id: true,
          enrollment_status: true,
          trainee: {
            select: {
              id: true,
              contact_number: true,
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
          attendance: {
            select: {
              status: true,
              training_session: {
                select: { hours: true },
              },
            },
          },
        },
        orderBy: [
          { trainee: { users: { last_name: 'asc' } } },
          { trainee: { users: { first_name: 'asc' } } },
          { id: 'asc' },
        ],
        skip: (query.page - 1) * ROSTER_PAGE_SIZE,
        take: ROSTER_PAGE_SIZE,
      }),
      this.prisma.enrollments.count({ where }),
    ]);

    return {
      data: enrollments.map((enrollment, index) => {
        const user = enrollment.trainee.users;
        const attendance = enrollment.attendance;

        const hoursCompleted = attendance.length
          ? completedAttendanceHours(
              attendance.map((record) => ({
                status: record.status,
                hours: Number(record.training_session.hours),
              })),
            )
          : null;

        return {
          rowNumber: (query.page - 1) * ROSTER_PAGE_SIZE + index + 1,
          enrollmentId: enrollment.id,
          traineeId: enrollment.trainee.id,
          name: [user?.last_name, user?.first_name, user?.middle_name]
            .filter(Boolean)
            .join(', '),
          systemId: user?.system_id ?? null,
          enrollmentStatus: enrollment.enrollment_status,
          contactNumber: enrollment.trainee.contact_number,
          hoursCompleted,
        };
      }),
      total,
      page: query.page,
      limit: ROSTER_PAGE_SIZE,
      totalPages: Math.ceil(total / ROSTER_PAGE_SIZE),
    };
  }

  async getBatchExportData(
    trainerId: string,
    batchId: string,
    includeInactive: boolean,
  ) {
    const allowedStatuses = [
      enrollment_status_enum.ENROLLED,
      enrollment_status_enum.COMPLETED,
      ...(includeInactive
        ? [enrollment_status_enum.WITHDRAWN, enrollment_status_enum.DROPPED]
        : []),
    ];

    const batch = await this.prisma.batch.findFirst({
      where: {
        id: batchId,
        trainer: {
          is: { user_id: trainerId },
        },
        batch_status: {
          in: [
            batch_status_enum.OPEN,
            batch_status_enum.ONGOING,
            batch_status_enum.CLOSED,
          ],
        },
      },
      select: {
        id: true,
        batch_name: true,
        start_date: true,
        end_date: true,
        batch_status: true,
        programs: {
          select: {
            id: true,
            name: true,
            program_code: true,
          },
        },
        trainer: {
          select: {
            users: {
              select: {
                first_name: true,
                middle_name: true,
                last_name: true,
              },
            },
          },
        },
        enrollments: {
          where: {
            enrollment_status: {
              in: allowedStatuses,
            },
          },
          select: {
            enrollment_status: true,
            trainee: {
              select: {
                contact_number: true,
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
            attendance: {
              select: {
                status: true,
                training_session: {
                  select: { hours: true },
                },
              },
            },
          },
          orderBy: [
            { trainee: { users: { last_name: 'asc' } } },
            { trainee: { users: { first_name: 'asc' } } },
            { id: 'asc' },
          ],
        },
      },
    });

    if (!batch) {
      throw new NotFoundException('Batch not found.');
    }

    return {
      batchId: batch.id,
      batchName: batch.batch_name,
      startDate: batch.start_date,
      endDate: batch.end_date,
      batchStatus: batch.batch_status,
      program: batch.programs,
      trainerName: [
        batch.trainer.users?.first_name,
        batch.trainer.users?.middle_name,
        batch.trainer.users?.last_name,
      ]
        .filter(Boolean)
        .join(' '),
      traineeCount: batch.enrollments.length,
      trainees: batch.enrollments.map((enrollment, index) => {
        const user = enrollment.trainee.users;
        const attendance = enrollment.attendance;

        return {
          rowNumber: index + 1,
          name: [user?.last_name, user?.first_name, user?.middle_name]
            .filter(Boolean)
            .join(', '),
          systemId: user?.system_id ?? '',
          enrollmentStatus: enrollment.enrollment_status,
          contactNumber: enrollment.trainee.contact_number ?? '',
          hoursCompleted: attendance.length
            ? completedAttendanceHours(
                attendance.map((record) => ({
                  status: record.status,
                  hours: Number(record.training_session.hours),
                })),
              )
            : null,
        };
      }),
    };
  }

  async getProgramExportData(
    trainerId: string,
    programId: string,
    includeInactive: boolean,
  ) {
    const allowedStatuses = [
      enrollment_status_enum.ENROLLED,
      enrollment_status_enum.COMPLETED,
      ...(includeInactive
        ? [enrollment_status_enum.WITHDRAWN, enrollment_status_enum.DROPPED]
        : []),
    ];

    const batches = await this.prisma.batch.findMany({
      where: {
        program_id: programId,
        trainer: {
          is: { user_id: trainerId },
        },
        batch_status: {
          in: [
            batch_status_enum.OPEN,
            batch_status_enum.ONGOING,
            batch_status_enum.CLOSED,
          ],
        },
      },
      take: MAX_PROGRAM_EXPORT_BATCHES + 1,
      orderBy: [{ start_date: 'asc' }, { batch_name: 'asc' }],
      select: {
        id: true,
        batch_name: true,
        start_date: true,
        end_date: true,
        batch_status: true,
        programs: {
          select: {
            id: true,
            name: true,
            program_code: true,
          },
        },
        trainer: {
          select: {
            users: {
              select: {
                first_name: true,
                middle_name: true,
                last_name: true,
              },
            },
          },
        },
        enrollments: {
          where: {
            enrollment_status: {
              in: allowedStatuses,
            },
          },
          select: {
            enrollment_status: true,
            trainee: {
              select: {
                contact_number: true,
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
            attendance: {
              select: {
                status: true,
                training_session: {
                  select: { hours: true },
                },
              },
            },
          },
          orderBy: [
            { trainee: { users: { last_name: 'asc' } } },
            { trainee: { users: { first_name: 'asc' } } },
            { id: 'asc' },
          ],
        },
      },
    });

    if (batches.length > MAX_PROGRAM_EXPORT_BATCHES) {
      throw new BadRequestException(
        'This program has more than 50 batches assigned to you. Please export individual batches.',
      );
    }

    if (batches.length === 0) {
      throw new NotFoundException('Program records not found.');
    }

    return {
      program: batches[0].programs,
      batches: batches.map((batch) => ({
        batchId: batch.id,
        batchName: batch.batch_name,
        startDate: batch.start_date,
        endDate: batch.end_date,
        batchStatus: batch.batch_status,
        trainerName: [
          batch.trainer.users?.first_name,
          batch.trainer.users?.middle_name,
          batch.trainer.users?.last_name,
        ]
          .filter(Boolean)
          .join(' '),
        traineeCount: batch.enrollments.length,
        trainees: batch.enrollments.map((enrollment, index) => {
          const user = enrollment.trainee.users;
          const attendance = enrollment.attendance;

          return {
            rowNumber: index + 1,
            name: [user?.last_name, user?.first_name, user?.middle_name]
              .filter(Boolean)
              .join(', '),
            systemId: user?.system_id ?? '',
            enrollmentStatus: enrollment.enrollment_status,
            contactNumber: enrollment.trainee.contact_number ?? '',
            hoursCompleted: attendance.length
              ? completedAttendanceHours(
                  attendance.map((record) => ({
                    status: record.status,
                    hours: Number(record.training_session.hours),
                  })),
                )
              : null,
          };
        }),
      })),
      traineeCount: batches.reduce(
        (total, batch) => total + batch.enrollments.length,
        0,
      ),
    };
  }

  async logExport(
    trainerId: string,
    scope: roster_export_scope_enum,
    traineeCount: number,
    includeInactive: boolean,
    batchId?: string,
    programId?: string,
  ) {
    return this.prisma.roster_export_log.create({
      data: {
        exported_by: trainerId,
        scope,
        trainee_count: traineeCount,
        included_inactive: includeInactive,
        batch_id: batchId ?? null,
        program_id: programId ?? null,
      },
    });
  }
}
