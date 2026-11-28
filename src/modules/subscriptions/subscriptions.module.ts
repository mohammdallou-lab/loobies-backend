import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PlanSizeEntity } from './entities/plan-size.entity.js';
import { PlanEntity } from './entities/plan.entity.js';
import { SubscriptionCycleEntity } from './entities/subscription-cycle.entity.js';
import { SubscriptionEntity } from './entities/subscription.entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PlanSizeEntity,
      SubscriptionEntity,
      SubscriptionCycleEntity,
      PlanEntity,
    ]),
  ],
})
export class SubscriptionsModule {}
