import { Module } from "@nestjs/common";
import { StorageService } from "./services/Storage Service.js";
import { ConfigModule } from "@nestjs/config";
import { storageConfig } from "./storage.config.js";

@Module({
  imports: [ConfigModule.forFeature(storageConfig)],
  providers: [StorageService],
  exports: [StorageService],
})
export class CommonModule {}
