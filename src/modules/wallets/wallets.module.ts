import { Module } from '@nestjs/common';
import { WalletEntity } from './entities/wallet.entity.js';
import { WalletEntryEntity } from './entities/wallet-entry.entity.js';
import { TypeOrmModule } from '@nestjs/typeorm';

@Module({
  imports: [TypeOrmModule.forFeature([WalletEntity, WalletEntryEntity])],
})
export class WalletsModule {}
