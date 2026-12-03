import { Module } from '@nestjs/common';
import { ClearanceModule } from '../../../clearance/clearance.module';
import { RegistrarClearanceController } from './registrar-clearance.controller';

@Module({
  imports: [ClearanceModule],
  controllers: [RegistrarClearanceController],
})
export class RegistrarClearanceModule {}
