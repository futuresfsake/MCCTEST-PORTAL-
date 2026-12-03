import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../../auth/guards/roles.guard';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import { Role } from '../../../common/enums/role.enum';
import type { AuthenticatedUser } from '../../../common/types/authenticated-user.type';
import {
  CreateCompetencyDto,
  CreateOutcomeDto,
  HistoryQueryDto,
  ReorderDto,
  UpdateCompetencyDto,
  UpdateOutcomeDto,
} from './dto/competency-setup.dto';
import { TrainerCompetenciesService } from './trainer-competencies.service';

type User = AuthenticatedUser;

/** Competency setup. Only for programs the logged-in trainer teaches. */
@Controller('trainer/competencies')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.TRAINER)
export class TrainerCompetenciesController {
  constructor(private readonly setup: TrainerCompetenciesService) {}

  @Get('programs')
  programs(@CurrentUser() user: User) {
    return this.setup.programs(user.id);
  }

  @Get('programs/:programId')
  structure(
    @CurrentUser() user: User,
    @Param('programId', ParseUUIDPipe) programId: string,
  ) {
    return this.setup.structure(user.id, programId);
  }

  @Get('programs/:programId/impact')
  impact(
    @CurrentUser() user: User,
    @Param('programId', ParseUUIDPipe) programId: string,
  ) {
    return this.setup.impact(user.id, programId);
  }

  @Get('programs/:programId/history')
  history(
    @CurrentUser() user: User,
    @Param('programId', ParseUUIDPipe) programId: string,
    @Query() query: HistoryQueryDto,
  ) {
    return this.setup.history(user.id, programId, query.page);
  }

  @Put('programs/:programId/order')
  reorder(
    @CurrentUser() user: User,
    @Param('programId', ParseUUIDPipe) programId: string,
    @Body() dto: ReorderDto,
  ) {
    return this.setup.reorder(user.id, programId, dto);
  }

  @Post('programs/:programId/competencies')
  createCompetency(
    @CurrentUser() user: User,
    @Param('programId', ParseUUIDPipe) programId: string,
    @Body() dto: CreateCompetencyDto,
  ) {
    return this.setup.createCompetency(user.id, programId, dto);
  }

  @Patch('competencies/:competencyId')
  updateCompetency(
    @CurrentUser() user: User,
    @Param('competencyId', ParseUUIDPipe) competencyId: string,
    @Body() dto: UpdateCompetencyDto,
  ) {
    return this.setup.updateCompetency(user.id, competencyId, dto);
  }

  @Post('competencies/:competencyId/retire')
  retireCompetency(
    @CurrentUser() user: User,
    @Param('competencyId', ParseUUIDPipe) competencyId: string,
  ) {
    return this.setup.setCompetencyActive(user.id, competencyId, false);
  }

  @Post('competencies/:competencyId/reactivate')
  reactivateCompetency(
    @CurrentUser() user: User,
    @Param('competencyId', ParseUUIDPipe) competencyId: string,
  ) {
    return this.setup.setCompetencyActive(user.id, competencyId, true);
  }

  @Delete('competencies/:competencyId')
  deleteCompetency(
    @CurrentUser() user: User,
    @Param('competencyId', ParseUUIDPipe) competencyId: string,
  ) {
    return this.setup.deleteCompetency(user.id, competencyId);
  }

  @Post('competencies/:competencyId/outcomes')
  createOutcome(
    @CurrentUser() user: User,
    @Param('competencyId', ParseUUIDPipe) competencyId: string,
    @Body() dto: CreateOutcomeDto,
  ) {
    return this.setup.createOutcome(user.id, competencyId, dto);
  }

  @Patch('outcomes/:outcomeId')
  updateOutcome(
    @CurrentUser() user: User,
    @Param('outcomeId', ParseUUIDPipe) outcomeId: string,
    @Body() dto: UpdateOutcomeDto,
  ) {
    return this.setup.updateOutcome(user.id, outcomeId, dto);
  }

  @Post('outcomes/:outcomeId/retire')
  retireOutcome(
    @CurrentUser() user: User,
    @Param('outcomeId', ParseUUIDPipe) outcomeId: string,
  ) {
    return this.setup.setOutcomeActive(user.id, outcomeId, false);
  }

  @Post('outcomes/:outcomeId/reactivate')
  reactivateOutcome(
    @CurrentUser() user: User,
    @Param('outcomeId', ParseUUIDPipe) outcomeId: string,
  ) {
    return this.setup.setOutcomeActive(user.id, outcomeId, true);
  }

  @Delete('outcomes/:outcomeId')
  deleteOutcome(
    @CurrentUser() user: User,
    @Param('outcomeId', ParseUUIDPipe) outcomeId: string,
  ) {
    return this.setup.deleteOutcome(user.id, outcomeId);
  }
}
