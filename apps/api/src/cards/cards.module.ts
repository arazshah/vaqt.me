import { Module } from '@nestjs/common';
import { CardMessagingController } from './card-messaging.controller';
import { CardMessagingService } from './card-messaging.service';
import { CardAnalyticsService } from './card-analytics.service';
import { CardsController } from './cards.controller';
import { CardsService } from './cards.service';

@Module({
  controllers: [CardsController, CardMessagingController],
  providers: [CardsService, CardAnalyticsService, CardMessagingService],
})
export class CardsModule {}
