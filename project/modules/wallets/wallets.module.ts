import { Module } from "@nestjs/common";
import { WalletEntity } from "./entities/wallet.entity.js";
import { WalletEntryEntity } from "./entities/wallet-entry.entity.js";
import { TypeOrmModule } from "@nestjs/typeorm";
import { WalletsService } from "./wallets.service.js";
import { WalletsController } from "./wallets.controller.js";

@Module({
  imports: [TypeOrmModule.forFeature([WalletEntity, WalletEntryEntity])],
  providers: [WalletsService],
  exports: [WalletsService],
  controllers: [WalletsController],
})
export class WalletsModule {}
