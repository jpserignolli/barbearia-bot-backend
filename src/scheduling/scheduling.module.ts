import { Module } from '@nestjs/common'
import { AvailabilityService } from './availability.service'
import { AppointmentsService } from './appointments.service'
import { PrismaModule } from '../prisma/prisma.module'

@Module({
  imports: [PrismaModule],
  providers: [AvailabilityService, AppointmentsService],
  exports: [AvailabilityService, AppointmentsService],
})
export class SchedulingModule {}