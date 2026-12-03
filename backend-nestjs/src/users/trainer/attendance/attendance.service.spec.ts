import 'reflect-metadata';
jest.mock('../../../auth/guards/jwt-auth.guard', () => ({
  JwtAuthGuard: class JwtAuthGuard {},
}));
jest.mock('../../../auth/guards/roles.guard', () => ({
  RolesGuard: class RolesGuard {},
}));

import { ConflictException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { attendance_status_enum } from '../../../generated/prisma/client';
import {
  attendanceCountsTowardHours,
  completedAttendancePercentage,
} from '../../../common/attendance/attendance-hours';
import {
  MAX_SESSION_HOURS,
  MIN_SESSION_HOURS,
  SESSION_HOURS_STEP,
  suggestedSessionHours,
} from './attendance.constants';
import { AttendanceController } from './attendance.controller';
import { AttendanceService } from './attendance.service';
import { SaveAttendanceDto } from './dto/save-attendance.dto';

const TRAINER_USER_ID = '11111111-1111-4111-8111-111111111111';
const ENROLLMENT_ID = '22222222-2222-4222-8222-222222222222';
const BATCH_ID = '33333333-3333-4333-8333-333333333333';
const SESSION_ID = '44444444-4444-4444-8444-444444444444';

describe('trainer attendance', () => {
  it('caps hours-completed percentages and handles unset program hours', () => {
    expect(completedAttendancePercentage(32, 300)).toBe(10.67);
    expect(completedAttendancePercentage(400, 300)).toBe(100);
    expect(completedAttendancePercentage(12, null)).toBeNull();
    expect(completedAttendancePercentage(12, 0)).toBeNull();
  });

  it('suggests session hours that the save accepts', () => {
    // 08:00 to 11:50 is 3.83 hours: suggested as 3.75, on the 0.25 step.
    expect(suggestedSessionHours(230 / 60)).toBe(3.75);
    expect(suggestedSessionHours(4)).toBe(4);
    expect(suggestedSessionHours(4 + 8 / 60)).toBe(4.25);
    // A very short class still suggests one step, never 0.
    expect(suggestedSessionHours(5 / 60)).toBe(0.25);
    // No scheduled time: 0, so the trainer enters the hours.
    expect(suggestedSessionHours(0)).toBe(0);
    expect(suggestedSessionHours(30)).toBe(24);
    for (let minutes = 1; minutes <= 24 * 60; minutes++) {
      const hours = suggestedSessionHours(minutes / 60);
      expect((hours / SESSION_HOURS_STEP) % 1).toBe(0);
      expect(hours).toBeGreaterThanOrEqual(MIN_SESSION_HOURS);
      expect(hours).toBeLessThanOrEqual(MAX_SESSION_HOURS);
    }
  });

  it('resolves batch ownership through the trainer user relation', async () => {
    const prisma = {
      batch: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const service = new AttendanceService(prisma as never);

    await service.listBatches(TRAINER_USER_ID);

    expect(prisma.batch.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          trainer: { is: { user_id: TRAINER_USER_ID } },
        }),
      }),
    );
  });

  it('rejects a stale attendance version without writing attendance', async () => {
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Manila',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    const staleSession = {
      session_id: SESSION_ID,
      updated_at: new Date(Date.now() - 60_000),
      hours: 4,
      topics_covered: null,
      attendance: [
        {
          id: '55555555-5555-4555-8555-555555555555',
          enrollment_id: ENROLLMENT_ID,
          status: attendance_status_enum.PRESENT,
          remarks: null,
        },
      ],
    };
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ session_id: SESSION_ID }]),
      batch: {
        findUnique: jest.fn().mockResolvedValue({ batch_status: 'ONGOING' }),
      },
      training_session: {
        findUnique: jest.fn().mockResolvedValue(staleSession),
      },
      attendance: { update: jest.fn(), create: jest.fn() },
    };
    const prisma = {
      batch: {
        findFirst: jest.fn().mockResolvedValue({
          batch_status: 'ONGOING',
          start_date: new Date('2020-01-01T00:00:00.000Z'),
        }),
      },
      training_session: {
        findUnique: jest.fn().mockResolvedValue({ session_id: SESSION_ID }),
      },
      enrollments: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: ENROLLMENT_ID,
            enrollment_status: 'ENROLLED',
            trainee: {
              users: {
                first_name: 'Test',
                middle_name: null,
                last_name: 'Trainee',
              },
            },
          },
        ]),
      },
      $transaction: jest.fn((callback: (client: typeof tx) => unknown) =>
        callback(tx),
      ),
    };
    const service = new AttendanceService(prisma as never);

    await expect(
      service.save(TRAINER_USER_ID, BATCH_ID, {
        sessionDate: today,
        hours: 4,
        expectedUpdatedAt: '2000-01-01T00:00:00.000Z',
        entries: [
          { enrollmentId: ENROLLMENT_ID, status: attendance_status_enum.LATE },
        ],
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.attendance.update).not.toHaveBeenCalled();
    expect(tx.attendance.create).not.toHaveBeenCalled();
  });

  it('rejects non-whitelisted request fields and invalid attendance values', async () => {
    const invalid = plainToInstance(SaveAttendanceDto, {
      sessionDate: '2026-11-30',
      hours: 24.5,
      entries: [{ enrollmentId: ENROLLMENT_ID, status: 'UNKNOWN' }],
      trainerId: TRAINER_USER_ID,
    });

    const errors = await validate(invalid, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

    expect(errors.map((error) => error.property)).toEqual(
      expect.arrayContaining(['trainerId', 'hours', 'entries']),
    );
  });

  it('keeps the shared hours policy consistent for all attendance statuses', () => {
    expect(attendanceCountsTowardHours(attendance_status_enum.PRESENT)).toBe(
      true,
    );
    expect(attendanceCountsTowardHours(attendance_status_enum.LATE)).toBe(true);
    expect(attendanceCountsTowardHours(attendance_status_enum.ABSENT)).toBe(
      false,
    );
    expect(attendanceCountsTowardHours(attendance_status_enum.EXCUSED)).toBe(
      false,
    );
  });

  it('protects the controller with the trainer role', () => {
    expect(Reflect.getMetadata('path', AttendanceController)).toBe(
      'trainer/attendance',
    );
    expect(Reflect.getMetadata('roles', AttendanceController)).toEqual([
      'TRAINER',
    ]);
  });
});
