import { Module } from "@nestjs/common";
import { StorageService } from "./services/Storage Service.js";

@Module({
  imports: [],
  providers: [StorageService],
  exports: [StorageService],
})
export class CommonModule {}
