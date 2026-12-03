import { Module } from '@nestjs/common';
import { ClearanceModule } from '../../../clearance/clearance.module';
import { TrainerClearanceController } from './trainer-clearance.controller';

@Module({
  imports: [ClearanceModule],
  controllers: [TrainerClearanceController],
})
export class TrainerClearanceModule {}
