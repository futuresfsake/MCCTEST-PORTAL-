import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { SessionsController } from './sessions/sessions.controller';
import { SessionsService } from './sessions/sessions.service';
import { AuthModule } from './auth/auth.module';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';

// * --- MODULES --- *
import { ChatbotModule } from './chatbot/chatbot.module';
import { ProgramsModule } from './users/admin/programs/programs.module';
import { StaffAccountsModule } from './users/admin/staff-accounts/staff-accounts.module';
import { BatchesModule } from './users/registrar/batches/batches.module';
import { RegistrarModule } from './users/registrar/registrar.module';
import { AdminBatchesModule } from './users/admin/batches/batches.module';
import { AdminEnrollmentsModule } from './users/admin/enrollments/enrollments.module';
import { AnnouncementsModule } from './announcements/announcements.module';
import { PaymentsModule } from './payments/payments.module';
import { RequirementsModule } from './requirements/requirements.module';
import { AdminTraineesModule } from './users/admin/trainee-information/trainees.module';
import { InventoryModule } from './inventory/inventory.module';
import { TraineeModule } from './users/trainee/trainee.module';
import { TrainerTraineesModule } from './users/trainer/trainee-information/trainees.module';
import { TrainerClassesModule } from './users/trainer/classes/trainer-classes.module';
import { TrainerCompetenciesModule } from './users/trainer/competencies/trainer-competencies.module';
import { TrainerGradesModule } from './users/trainer/grades/trainer-grades.module';
import { TrainerWithdrawalModule } from './users/trainer/withdrawal/trainer-withdrawal.module';
import { TrainerClearanceModule } from './users/trainer/clearance/trainer-clearance.module';
import { RegistrarWithdrawalModule } from './users/registrar/withdrawal/registrar-withdrawal.module';
import { AdminWithdrawalModule } from './users/admin/withdrawal/admin-withdrawal.module';
import { EncoderTraineesModule } from './users/encoder/trainee-information/trainees.module';
import { TrainerModule } from './users/trainer/trainer.module';
import { DataImportModule } from './users/admin/data-import/data-import.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),

    // Per IP: 120 requests a minute for normal use (staff in one office share
    // an IP). Login has its own stricter limit in AuthController.
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 120,
      },
    ]),

    // Global: provides the single shared PrismaService (one connection pool)
    PrismaModule,
    AuthModule,
    ChatbotModule,
    ProgramsModule,
    StaffAccountsModule,
    BatchesModule,
    RegistrarModule,
    AdminBatchesModule,
    AdminEnrollmentsModule,
    AnnouncementsModule,
    PaymentsModule,
    RequirementsModule,
    AdminTraineesModule,
    InventoryModule,
    TraineeModule,
    TrainerTraineesModule,
    TrainerClassesModule,
    TrainerCompetenciesModule,
    TrainerGradesModule,
    TrainerWithdrawalModule,
    TrainerClearanceModule,
    RegistrarWithdrawalModule,
    AdminWithdrawalModule,
    EncoderTraineesModule,
    TrainerModule,
    DataImportModule,
  ],

  controllers: [SessionsController, AppController],

  providers: [
    AppService,
    SessionsService,

    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
