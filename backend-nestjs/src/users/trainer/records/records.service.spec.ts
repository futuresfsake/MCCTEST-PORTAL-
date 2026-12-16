import 'reflect-metadata';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import {
  batch_status_enum,
  enrollment_status_enum,
  roster_export_scope_enum,
} from '../../../generated/prisma/enums';
import { PrismaService } from '../../../prisma/prisma.service';
import { RecordsService } from './records.service';

const TRAINER_ID = '11111111-1111-4111-8111-111111111111';
const BATCH_ID = '22222222-2222-4222-8222-222222222222';
const PROGRAM_ID = '33333333-3333-4333-8333-333333333333';

describe('RecordsService', () => {
  let service: RecordsService;

  let prisma: {
    batch: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
    };
    enrollments: {
      groupBy: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
    };
    roster_export_log: {
      create: jest.Mock;
    };
  };

  beforeEach(() => {
    prisma = {
      batch: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
      },
      enrollments: {
        groupBy: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
      },
      roster_export_log: {
        create: jest.fn(),
      },
    };

    service = new RecordsService(prisma as unknown as PrismaService);
  });

  describe('getPrograms', () => {
    it('returns only batches assigned to the trainer and excludes cancelled batches', async () => {
      prisma.batch.findMany.mockResolvedValue([
        {
          id: BATCH_ID,
          batch_name: 'Batch 1',
          start_date: new Date('2026-01-01'),
          end_date: null,
          batch_status: batch_status_enum.ONGOING,
          programs: {
            id: PROGRAM_ID,
            name: 'Test Program',
            program_code: 'TP-01',
          },
        },
      ]);

      prisma.enrollments.groupBy.mockResolvedValue([]);

      const result = await service.getPrograms(TRAINER_ID);

      expect(prisma.batch.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            trainer: {
              is: { user_id: TRAINER_ID },
            },
            batch_status: {
              in: [
                batch_status_enum.OPEN,
                batch_status_enum.ONGOING,
                batch_status_enum.CLOSED,
              ],
            },
          }),
        }),
      );

      expect(result).toHaveLength(1);
      expect(result[0].programName).toBe('Test Program');
      expect(result[0].batches).toHaveLength(1);
    });

    it('aggregates eligible and inactive enrollment counts', async () => {
      prisma.batch.findMany.mockResolvedValue([
        {
          id: BATCH_ID,
          batch_name: 'Batch 1',
          start_date: new Date('2026-01-01'),
          end_date: null,
          batch_status: batch_status_enum.ONGOING,
          programs: {
            id: PROGRAM_ID,
            name: 'Test Program',
            program_code: 'TP-01',
          },
        },
      ]);

      prisma.enrollments.groupBy.mockResolvedValue([
        {
          batch_id: BATCH_ID,
          enrollment_status: enrollment_status_enum.ENROLLED,
          _count: { _all: 4 },
        },
        {
          batch_id: BATCH_ID,
          enrollment_status: enrollment_status_enum.COMPLETED,
          _count: { _all: 2 },
        },
        {
          batch_id: BATCH_ID,
          enrollment_status: enrollment_status_enum.WITHDRAWN,
          _count: { _all: 1 },
        },
        {
          batch_id: BATCH_ID,
          enrollment_status: enrollment_status_enum.DROPPED,
          _count: { _all: 1 },
        },
      ]);

      const result = await service.getPrograms(TRAINER_ID);

      expect(result[0].eligibleTraineeCount).toBe(6);
      expect(result[0].inactiveTraineeCount).toBe(2);
      expect(result[0].batches[0].eligibleTraineeCount).toBe(6);
      expect(result[0].batches[0].inactiveTraineeCount).toBe(2);
    });
  });

  describe('getBatchRoster', () => {
    it('rejects batches not assigned to the trainer or unavailable batches', async () => {
      prisma.batch.findFirst.mockResolvedValue(null);

      await expect(
        service.getBatchRoster(TRAINER_ID, BATCH_ID, { page: 1 }),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(prisma.enrollments.findMany).not.toHaveBeenCalled();
      expect(prisma.enrollments.count).not.toHaveBeenCalled();
    });

    it('filters multiword names and system IDs independently', async () => {
      prisma.batch.findFirst.mockResolvedValue({ id: BATCH_ID });
      prisma.enrollments.findMany.mockResolvedValue([]);
      prisma.enrollments.count.mockResolvedValue(0);

      await service.getBatchRoster(TRAINER_ID, BATCH_ID, {
        page: 1,
        search: 'Juan Cruz',
      });

      const query = prisma.enrollments.findMany.mock.calls[0][0];

      expect(query.where.OR).toHaveLength(2);
      expect(query.where.OR[0].AND).toHaveLength(2);
      expect(query.where.OR[1].trainee.is.users.is.system_id).toEqual({
        contains: 'Juan Cruz',
        mode: 'insensitive',
      });
    });

    it('applies status filtering, pagination, and returns trainee IDs', async () => {
      prisma.batch.findFirst.mockResolvedValue({ id: BATCH_ID });

      prisma.enrollments.findMany.mockResolvedValue([
        {
          id: 'enrollment-1',
          enrollment_status: enrollment_status_enum.ENROLLED,
          trainee: {
            id: 'trainee-1',
            contact_number: '09123456789',
            users: {
              first_name: 'Juan',
              middle_name: 'Santos',
              last_name: 'Cruz',
              system_id: 'MCCTP-26-001',
            },
          },
          attendance: [],
        },
      ]);

      prisma.enrollments.count.mockResolvedValue(21);

      const result = await service.getBatchRoster(TRAINER_ID, BATCH_ID, {
        page: 2,
        status: enrollment_status_enum.ENROLLED,
      });

      const query = prisma.enrollments.findMany.mock.calls[0][0];

      expect(query.where).toEqual({
        batch_id: BATCH_ID,
        enrollment_status: enrollment_status_enum.ENROLLED,
      });
      expect(query.skip).toBe(20);
      expect(query.take).toBe(20);

      expect(result.data[0]).toMatchObject({
        rowNumber: 21,
        enrollmentId: 'enrollment-1',
        traineeId: 'trainee-1',
        name: 'Cruz, Juan, Santos',
        systemId: 'MCCTP-26-001',
        enrollmentStatus: enrollment_status_enum.ENROLLED,
        contactNumber: '09123456789',
        hoursCompleted: null,
      });

      expect(result.total).toBe(21);
      expect(result.page).toBe(2);
      expect(result.limit).toBe(20);
      expect(result.totalPages).toBe(2);
    });
  });

  describe('getBatchExportData', () => {
    it('includes only enrolled and completed trainees by default', async () => {
      prisma.batch.findFirst.mockResolvedValue({
        id: BATCH_ID,
        batch_name: 'Batch 1',
        start_date: new Date('2026-01-01'),
        end_date: null,
        batch_status: batch_status_enum.ONGOING,
        programs: {
          id: PROGRAM_ID,
          name: 'Test Program',
          program_code: 'TP-01',
        },
        trainer: {
          users: {
            first_name: 'Test',
            middle_name: null,
            last_name: 'Trainer',
          },
        },
        enrollments: [],
      });

      const result = await service.getBatchExportData(
        TRAINER_ID,
        BATCH_ID,
        false,
      );

      const query = prisma.batch.findFirst.mock.calls[0][0];

      expect(query.where.trainer.is.user_id).toBe(TRAINER_ID);
      expect(query.where.batch_status.in).toEqual([
        batch_status_enum.OPEN,
        batch_status_enum.ONGOING,
        batch_status_enum.CLOSED,
      ]);
      expect(query.select.enrollments.where.enrollment_status.in).toEqual([
        enrollment_status_enum.ENROLLED,
        enrollment_status_enum.COMPLETED,
      ]);

      expect(result.traineeCount).toBe(0);
      expect(result.trainerName).toBe('Test Trainer');
    });

    it('includes withdrawn and dropped trainees when requested', async () => {
      prisma.batch.findFirst.mockResolvedValue({
        id: BATCH_ID,
        batch_name: 'Batch 1',
        start_date: new Date('2026-01-01'),
        end_date: null,
        batch_status: batch_status_enum.ONGOING,
        programs: {
          id: PROGRAM_ID,
          name: 'Test Program',
          program_code: 'TP-01',
        },
        trainer: { users: {} },
        enrollments: [],
      });

      await service.getBatchExportData(TRAINER_ID, BATCH_ID, true);

      const query = prisma.batch.findFirst.mock.calls[0][0];

      expect(query.select.enrollments.where.enrollment_status.in).toEqual([
        enrollment_status_enum.ENROLLED,
        enrollment_status_enum.COMPLETED,
        enrollment_status_enum.WITHDRAWN,
        enrollment_status_enum.DROPPED,
      ]);
    });

    it('rejects unavailable or unauthorized batches', async () => {
      prisma.batch.findFirst.mockResolvedValue(null);

      await expect(
        service.getBatchExportData(TRAINER_ID, BATCH_ID, false),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('getProgramExportData', () => {
    it('rejects programs with more than 50 assigned batches', async () => {
      prisma.batch.findMany.mockResolvedValue(
        Array.from({ length: 51 }, () => ({})),
      );

      await expect(
        service.getProgramExportData(TRAINER_ID, PROGRAM_ID, false),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(prisma.batch.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 51,
          where: expect.objectContaining({
            program_id: PROGRAM_ID,
            trainer: {
              is: { user_id: TRAINER_ID },
            },
          }),
        }),
      );
    });

    it('rejects programs without accessible batches', async () => {
      prisma.batch.findMany.mockResolvedValue([]);

      await expect(
        service.getProgramExportData(TRAINER_ID, PROGRAM_ID, false),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('logExport', () => {
    it('creates an export log with the correct batch details', async () => {
      prisma.roster_export_log.create.mockResolvedValue({ id: 'log-1' });

      await service.logExport(
        TRAINER_ID,
        roster_export_scope_enum.BATCH,
        5,
        true,
        BATCH_ID,
      );

      expect(prisma.roster_export_log.create).toHaveBeenCalledWith({
        data: {
          exported_by: TRAINER_ID,
          scope: roster_export_scope_enum.BATCH,
          trainee_count: 5,
          included_inactive: true,
          batch_id: BATCH_ID,
          program_id: null,
        },
      });
    });

    it('creates an export log with the correct program details', async () => {
      prisma.roster_export_log.create.mockResolvedValue({ id: 'log-2' });

      await service.logExport(
        TRAINER_ID,
        roster_export_scope_enum.PROGRAM,
        10,
        false,
        undefined,
        PROGRAM_ID,
      );

      expect(prisma.roster_export_log.create).toHaveBeenCalledWith({
        data: {
          exported_by: TRAINER_ID,
          scope: roster_export_scope_enum.PROGRAM,
          trainee_count: 10,
          included_inactive: false,
          batch_id: null,
          program_id: PROGRAM_ID,
        },
      });
    });
  });
});
