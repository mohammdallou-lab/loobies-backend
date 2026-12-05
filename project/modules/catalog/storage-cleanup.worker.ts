import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { DataSource } from "typeorm";
import { StorageService } from "../../common/services/Storage Service.js";

@Injectable()
export class StorageCleanupWorker
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(StorageCleanupWorker.name);
  private timer?: NodeJS.Timeout;
  private busy = false;
  private running?: Promise<void>;
  constructor(
    private readonly db: DataSource,
    private readonly storage: StorageService,
  ) {}

  onApplicationBootstrap() {
    this.timer = setInterval(() => {
      if (!this.running) {
        this.running = this.poll().finally(() => {
          this.running = undefined;
        });
      }
    }, 15000);
    this.timer.unref();
  }
  async onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    await this.running;
  }

  async poll(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const token = randomUUID();
      const [job] = await this.db.query(
        `WITH exhausted AS (
          UPDATE storage_cleanup_jobs SET status='failed', lease_until=NULL,
            lease_token=NULL, updated_at=now()
          WHERE id IN (
            SELECT id FROM storage_cleanup_jobs WHERE status='processing'
              AND lease_until<=now() AND attempts>=8
            ORDER BY lease_until LIMIT 10 FOR UPDATE SKIP LOCKED
          )
        ), claimed AS (UPDATE storage_cleanup_jobs SET status='processing', lease_token=$1,
        lease_until=now()+interval '2 minutes', attempts=attempts+1, updated_at=now()
        WHERE id=(SELECT id FROM storage_cleanup_jobs WHERE attempts<8 AND (
          (status='pending' AND available_at<=now()) OR (status='processing' AND lease_until<=now()))
          ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED)
        RETURNING id, storage_key AS "storageKey", attempts) SELECT * FROM claimed`,
        [token],
      );
      if (!job) return;
      try {
        const [reference] = await this.db.query(
          `SELECT 1 FROM product_images WHERE storage_key=$1
           UNION ALL SELECT 1 FROM garment_models WHERE image_storage_key=$1
           UNION ALL SELECT 1 FROM sale_bundles WHERE image_storage_key=$1
           UNION ALL SELECT 1 FROM system_settings WHERE section='points' AND value->>'shamCashQrStorageKey'=$1 LIMIT 1`,
          [job.storageKey],
        );
        if (reference) throw new Error("Image still referenced");
        await this.storage.delete(job.storageKey);
        await this.db.query(
          "UPDATE storage_cleanup_jobs SET status='completed',lease_until=NULL,lease_token=NULL,updated_at=now() WHERE id=$1 AND lease_token=$2",
          [job.id, token],
        );
      } catch {
        await this.db.query(
          `UPDATE storage_cleanup_jobs SET status=CASE WHEN attempts>=8 THEN 'failed' ELSE 'pending' END,
          available_at=now()+LEAST(attempts*interval '1 minute',interval '30 minutes'),
          lease_until=NULL,lease_token=NULL,updated_at=now() WHERE id=$1 AND lease_token=$2`,
          [job.id, token],
        );
        this.logger.warn(
          "Storage cleanup failed; job recorded for retry or review",
        );
      }
    } catch {
      this.logger.error("Storage cleanup worker could not access the database");
    } finally {
      this.busy = false;
    }
  }
}
