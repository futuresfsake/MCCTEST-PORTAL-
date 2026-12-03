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
import { RegistrarClearanceDecisionDto } from '../../../clearance/dto/registrar-clearance-decision.dto';
import {
  RegistrarClearanceHistoryQueryDto,
  RegistrarClearanceQueryDto,
} from '../../../clearance/dto/registrar-clearance-query.dto';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import { Role } from '../../../common/enums/role.enum';
import type { AuthenticatedUser } from '../../../common/types/authenticated-user.type';

@Controller('registrar/clearance-requests')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.REGISTRAR)
export class RegistrarClearanceController {
  constructor(private readonly clearanceService: ClearanceService) {}

  @Get()
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: RegistrarClearanceQueryDto,
  ) {
    return this.clearanceService.listForRegistrar(user.id, query);
  }

  @Get('filter-options')
  filterOptions() {
    return this.clearanceService.getRegistrarClearanceFilterOptions();
  }

  @Get('history')
  history(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: RegistrarClearanceHistoryQueryDto,
  ) {
    return this.clearanceService.listRegistrarHistory(user.id, query);
  }

  @Get(':id')
  getOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.clearanceService.getForRegistrar(id);
  }

  @Patch(':id/validate')
  decide(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RegistrarClearanceDecisionDto,
  ) {
    return this.clearanceService.registrarDecide(user.id, id, dto);
  }
}
