import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { JwtAuthGuard } from '../../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../../auth/guards/roles.guard';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import { Role } from '../../../common/enums/role.enum';
import type { AuthenticatedUser } from '../../../common/types/authenticated-user.type';
import { SaveResultsDto } from './dto/grades.dto';
import { TrainerGradesService } from './trainer-grades.service';

/** Grading. Every route acts only on the logged-in trainer's batches. */
@Controller('trainer/grades')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.TRAINER)
export class TrainerGradesController {
  constructor(private readonly grades: TrainerGradesService) {}

  @Get('batches')
  batches(@CurrentUser() user: AuthenticatedUser) {
    return this.grades.batches(user.id);
  }

  @Get('batches/:batchId/matrix')
  matrix(
    @CurrentUser() user: AuthenticatedUser,
    @Param('batchId', ParseUUIDPipe) batchId: string,
  ) {
    return this.grades.matrix(user.id, batchId);
  }

  /** The grade sheet as a CSV download. */
  @Get('batches/:batchId/export')
  async export(
    @CurrentUser() user: AuthenticatedUser,
    @Param('batchId', ParseUUIDPipe) batchId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const file = await this.grades.exportCsv(user.id, batchId);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${file.fileName}"`,
    );
    res.setHeader('Cache-Control', 'no-store');
    return file.content;
  }

  @Get('batches/:batchId/summary')
  summary(
    @CurrentUser() user: AuthenticatedUser,
    @Param('batchId', ParseUUIDPipe) batchId: string,
  ) {
    return this.grades.summary(user.id, batchId);
  }

  @Get('batches/:batchId/trainees/:enrollmentId')
  trainee(
    @CurrentUser() user: AuthenticatedUser,
    @Param('batchId', ParseUUIDPipe) batchId: string,
    @Param('enrollmentId', ParseUUIDPipe) enrollmentId: string,
  ) {
    return this.grades.trainee(user.id, batchId, enrollmentId);
  }

  @Put('batches/:batchId/results')
  save(
    @CurrentUser() user: AuthenticatedUser,
    @Param('batchId', ParseUUIDPipe) batchId: string,
    @Body() dto: SaveResultsDto,
  ) {
    return this.grades.save(user.id, batchId, dto);
  }
}
