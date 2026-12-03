import { Module } from '@nestjs/common';
import { PrismaModule } from '../../../prisma/prisma.module';
import { TrainerCompetenciesController } from './trainer-competencies.controller';
import { TrainerCompetenciesService } from './trainer-competencies.service';

@Module({
  imports: [PrismaModule],
  controllers: [TrainerCompetenciesController],
  providers: [TrainerCompetenciesService],
})
export class TrainerCompetenciesModule {}
