import 'reflect-metadata';

jest.mock('../../../auth/guards/jwt-auth.guard', () => ({
  JwtAuthGuard: class JwtAuthGuard {},
}));

jest.mock('../../../auth/guards/roles.guard', () => ({
  RolesGuard: class RolesGuard {},
}));

jest.mock('./roster-pdf.service', () => ({
  RosterPdfService: class RosterPdfService {},
}));

import { ConflictException } from '@nestjs/common';
import { Role } from '../../../common/enums/role.enum';
import { roster_export_scope_enum } from '../../../generated/prisma/enums';
import { RecordsController } from './records.controller';
import { RecordsService } from './records.service';
import { RosterPdfService } from './roster-pdf.service';

const TRAINER_ID = '11111111-1111-4111-8111-111111111111';
const BATCH_ID = '22222222-2222-4222-8222-222222222222';
const PROGRAM_ID = '33333333-3333-4333-8333-333333333333';

describe('RecordsController', () => {
  let controller: RecordsController;
  let recordsService: {
    getPrograms: jest.Mock;
    getBatchRoster: jest.Mock;
    getBatchExportData: jest.Mock;
    getProgramExportData: jest.Mock;
    logExport: jest.Mock;
  };
  let rosterPdfService: {
    streamBatch: jest.Mock;
    streamProgram: jest.Mock;
  };

  beforeEach(() => {
    recordsService = {
      getPrograms: jest.fn(),
      getBatchRoster: jest.fn(),
      getBatchExportData: jest.fn(),
      getProgramExportData: jest.fn(),
      logExport: jest.fn().mockResolvedValue(undefined),
    };

    rosterPdfService = {
      streamBatch: jest.fn(),
      streamProgram: jest.fn(),
    };

    controller = new RecordsController(
      recordsService as unknown as RecordsService,
      rosterPdfService as unknown as RosterPdfService,
    );
  });

  it('protects the controller with the trainer role', () => {
    expect(Reflect.getMetadata('path', RecordsController)).toBe(
      'trainer/records',
    );
    expect(Reflect.getMetadata('roles', RecordsController)).toEqual([
      Role.TRAINER,
    ]);
  });

  it('uses the authenticated user ID when retrieving programs', async () => {
    recordsService.getPrograms.mockResolvedValue([]);

    await controller.getPrograms({ user: { id: TRAINER_ID } as never });

    expect(recordsService.getPrograms).toHaveBeenCalledWith(TRAINER_ID);
  });

  it('uses the authenticated user ID when retrieving a batch roster', async () => {
    recordsService.getBatchRoster.mockResolvedValue({ data: [] });

    const query = { page: 1 };

    await controller.getBatchRoster(BATCH_ID, query, {
      user: { id: TRAINER_ID } as never,
    });

    expect(recordsService.getBatchRoster).toHaveBeenCalledWith(
      TRAINER_ID,
      BATCH_ID,
      query,
    );
  });

  it('does not log or stream an empty batch export', async () => {
    recordsService.getBatchExportData.mockResolvedValue({
      traineeCount: 0,
      program: { name: 'Test Program' },
      batchName: 'Test Batch',
    });

    const response = { setHeader: jest.fn() };

    await expect(
      controller.exportBatchRoster(
        { user: { id: TRAINER_ID } as never },
        BATCH_ID,
        { includeInactive: false },
        response as never,
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(recordsService.logExport).not.toHaveBeenCalled();
    expect(rosterPdfService.streamBatch).not.toHaveBeenCalled();
  });

  it('logs and streams a non-empty batch export', async () => {
    const data = {
      traineeCount: 2,
      program: { name: 'Test Program' },
      batchName: 'Test Batch',
    };

    recordsService.getBatchExportData.mockResolvedValue(data);

    const response = { setHeader: jest.fn() };

    await controller.exportBatchRoster(
      { user: { id: TRAINER_ID } as never },
      BATCH_ID,
      { includeInactive: true },
      response as never,
    );

    expect(recordsService.logExport).toHaveBeenCalledWith(
      TRAINER_ID,
      roster_export_scope_enum.BATCH,
      2,
      true,
      BATCH_ID,
    );

    expect(rosterPdfService.streamBatch).toHaveBeenCalledWith(
      response,
      data,
      expect.stringMatching(
        /^mcctest-test-program-test-batch-\d{4}-\d{2}-\d{2}\.pdf$/,
      ),
    );
  });

  it('does not log or stream an empty program export', async () => {
    recordsService.getProgramExportData.mockResolvedValue({
      traineeCount: 0,
      program: { name: 'Test Program' },
      batches: [],
    });

    const response = { setHeader: jest.fn() };

    await expect(
      controller.exportProgramRoster(
        { user: { id: TRAINER_ID } as never },
        PROGRAM_ID,
        { includeInactive: false },
        response as never,
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(recordsService.logExport).not.toHaveBeenCalled();
    expect(rosterPdfService.streamProgram).not.toHaveBeenCalled();
  });

  it('logs and streams a non-empty program export', async () => {
    const data = {
      traineeCount: 3,
      program: { id: PROGRAM_ID, name: 'Test Program' },
      batches: [{ batchId: BATCH_ID }],
    };

    recordsService.getProgramExportData.mockResolvedValue(data);

    const response = { setHeader: jest.fn() };

    await controller.exportProgramRoster(
      { user: { id: TRAINER_ID } as never },
      PROGRAM_ID,
      { includeInactive: false },
      response as never,
    );

    expect(recordsService.logExport).toHaveBeenCalledWith(
      TRAINER_ID,
      roster_export_scope_enum.PROGRAM,
      3,
      false,
      undefined,
      PROGRAM_ID,
    );

    expect(rosterPdfService.streamProgram).toHaveBeenCalledWith(
      response,
      data.program,
      data.batches,
      expect.stringMatching(
        /^mcctest-test-program-all-batches-\d{4}-\d{2}-\d{2}\.pdf$/,
      ),
    );
  });
});
