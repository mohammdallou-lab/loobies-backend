import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { DataSource } from "typeorm";
import { StorageService } from "../../common/services/Storage Service.js";

const imageTargets = {
  "rental-models": "garment_models",
  "sale-bundles": "sale_bundles",
} as const;

export type OfferImageCollection = keyof typeof imageTargets;

@Injectable()
export class OfferImagesService {
  private readonly logger = new Logger(OfferImagesService.name);

  constructor(
    private readonly db: DataSource,
    private readonly storage: StorageService,
  ) {}

  async replace(
    collection: OfferImageCollection,
    id: string,
    file?: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException("The image file is required");
    const table = imageTargets[collection];
    const storageKey = await this.storage.upload(file, collection);
    try {
      await this.db.transaction(async (manager) => {
        const [current] = await manager.query(
          `SELECT image_storage_key FROM ${table} WHERE id=$1 FOR UPDATE`,
          [id],
        );
        if (!current) throw new NotFoundException("Offer not found");
        await manager.query(
          `UPDATE ${table} SET image_storage_key=$2 WHERE id=$1`,
          [id, storageKey],
        );
        if (current.image_storage_key) {
          await manager.query(
            "INSERT INTO storage_cleanup_jobs(storage_key) VALUES($1) ON CONFLICT(storage_key) DO NOTHING",
            [current.image_storage_key],
          );
        }
      });
    } catch (error) {
      // Queue cleanup so a transient storage failure can be retried. The worker checks references.
      await this.db
        .query(
          "INSERT INTO storage_cleanup_jobs(storage_key) VALUES($1) ON CONFLICT(storage_key) DO NOTHING",
          [storageKey],
        )
        .catch(() =>
          this.logger.error(
            "Could not queue cleanup of an unattached offer image",
          ),
        );
      throw error;
    }
    return { imageUrl: `/media/${storageKey}` };
  }

  async read(collection: OfferImageCollection, id: string) {
    const [row] = await this.db.query(
      `SELECT image_storage_key FROM ${imageTargets[collection]} WHERE id=$1`,
      [id],
    );
    if (!row?.image_storage_key) throw new NotFoundException("Image not found");
    return this.storage.read(row.image_storage_key);
  }
}
