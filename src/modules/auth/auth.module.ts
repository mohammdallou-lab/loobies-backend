import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SessionEntity } from './entities/session.entity.js';
import { OtpChallengeEntity } from './entities/otp-challenge.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([SessionEntity, OtpChallengeEntity])],
})
export class AuthModule {}
