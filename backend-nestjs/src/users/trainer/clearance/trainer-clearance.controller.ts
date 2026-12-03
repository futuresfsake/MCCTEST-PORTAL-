import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../../auth/guards/roles.guard';
import { ClearanceService } from '../../../clearance/clearance.service';
import { TrainerClearanceDecisionDto } from '../../../clearance/dto/trainer-clearance-decision.dto';
import { TrainerClearanceQueryDto } from '../../../clearance/dto/trainer-clearance-query.dto';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import { Role } from '../../../common/enums/role.enum';
import type { AuthenticatedUser } from '../../../common/types/authenticated-user.type';

/**
 * Trainer side of the clearance pipeline: the first validation (MP-61). Thin
 * on purpose. The trainer always comes from the login, a request is only
 * reachable when it is from one of the trainer's batches, and the rules live
 * in ClearanceService.
 */
@Controller('trainer/clearance-requests')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.TRAINER)
export class TrainerClearanceController {
  constructor(private readonly clearanceService: ClearanceService) {}

  /** GET /api/trainer/clearance-requests */
  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: TrainerClearanceQueryDto,
  ) {
    return this.clearanceService.listForTrainer(user.id, query);
  }

  /** GET /api/trainer/clearance-requests/filter-options */
  @Get('filter-options')
  filterOptions(@CurrentUser() user: AuthenticatedUser) {
    return this.clearanceService.getTrainerFilterOptions(user.id);
  }

  /** GET /api/trainer/clearance-requests/:id */
  @Get(':id')
  getOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.clearanceService.getForTrainer(user.id, id);
  }

  /** PATCH /api/trainer/clearance-requests/:id/validate */
  @Patch(':id/validate')
  decide(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TrainerClearanceDecisionDto,
  ) {
    return this.clearanceService.decideByTrainer(user.id, id, dto);
  }
}
