import {
  ConflictException,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../../auth/guards/roles.guard';
import { Roles } from '../../../common/decorators/roles.decorator';
import { Role } from '../../../common/enums/role.enum';
import type { AuthenticatedUser } from '../../../common/types/authenticated-user.type';
import { roster_export_scope_enum } from '../../../generated/prisma/enums';
import { RecordsService } from './records.service';
import { RosterQueryDto } from './dto/roster-query.dto';
import { RosterExportQueryDto } from './dto/roster-export-query.dto';
import { RosterPdfService } from './roster-pdf.service';

@Controller('trainer/records')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.TRAINER)
@Throttle({ default: { limit: 120, ttl: 60000 } })
export class RecordsController {
  constructor(
    private readonly recordsService: RecordsService,
    private readonly rosterPdfService: RosterPdfService,
  ) {}

  @Get('programs')
  getPrograms(@Req() req: { user: AuthenticatedUser }) {
    return this.recordsService.getPrograms(req.user.id);
  }

  @Get('batches/:batchId/roster')
  getBatchRoster(
    @Param('batchId', ParseUUIDPipe) batchId: string,
    @Query() query: RosterQueryDto,
    @Req() req: { user: AuthenticatedUser },
  ) {
    return this.recordsService.getBatchRoster(req.user.id, batchId, query);
  }

  @Get('batches/:batchId/roster.pdf')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  async exportBatchRoster(
    @Req() req: { user: AuthenticatedUser },
    @Param('batchId', ParseUUIDPipe) batchId: string,
    @Query() query: RosterExportQueryDto,
    @Res() response: Response,
  ) {
    const includeInactive = query.includeInactive ?? false;

    const data = await this.recordsService.getBatchExportData(
      req.user.id,
      batchId,
      includeInactive,
    );

    if (data.traineeCount === 0) {
      throw new ConflictException(
        'Cannot export a roster with no eligible trainees.',
      );
    }

    await this.recordsService.logExport(
      req.user.id,
      roster_export_scope_enum.BATCH,
      data.traineeCount,
      includeInactive,
      batchId,
    );

    const filename = this.createPdfFilename(data.program.name, data.batchName);

    this.rosterPdfService.streamBatch(response, data, filename);
  }

  @Get('programs/:programId/roster.pdf')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  async exportProgramRoster(
    @Req() req: { user: AuthenticatedUser },
    @Param('programId', ParseUUIDPipe) programId: string,
    @Query() query: RosterExportQueryDto,
    @Res() response: Response,
  ) {
    const includeInactive = query.includeInactive ?? false;

    const data = await this.recordsService.getProgramExportData(
      req.user.id,
      programId,
      includeInactive,
    );

    if (data.traineeCount === 0) {
      throw new ConflictException(
        'Cannot export a roster with no eligible trainees.',
      );
    }

    await this.recordsService.logExport(
      req.user.id,
      roster_export_scope_enum.PROGRAM,
      data.traineeCount,
      includeInactive,
      undefined,
      programId,
    );

    const filename = this.createPdfFilename(data.program.name, 'all-batches');

    this.rosterPdfService.streamProgram(
      response,
      data.program,
      data.batches,
      filename,
    );
  }

  private createPdfFilename(programName: string, batchName: string): string {
    const safeName = (value: string, fallback: string) =>
      value
        .normalize('NFKD')
        .replace(/[^a-zA-Z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .toLowerCase() || fallback;

    const date = new Date().toISOString().slice(0, 10);

    return `mcctest-${safeName(programName, 'program')}-${safeName(batchName, 'batch')}-${date}.pdf`;
  }
}
