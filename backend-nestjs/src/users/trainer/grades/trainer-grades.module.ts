import { Module } from '@nestjs/common';
import { PrismaModule } from '../../../prisma/prisma.module';
import { TrainerGradesController } from './trainer-grades.controller';
import { TrainerGradesService } from './trainer-grades.service';

@Module({
  imports: [PrismaModule],
  controllers: [TrainerGradesController],
  providers: [TrainerGradesService],
})
export class TrainerGradesModule {}
