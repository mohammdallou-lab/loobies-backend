import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { DataSource } from "typeorm";
import { StorageService } from "../../common/services/Storage Service.js";
import { SizesService } from "../sizes/sizes.service.js";
import { PickupLocationsService } from "../pickup-locations/pickup-locations.service.js";
import {
  GeneralSettingsDto,
  MarketSettingsDto,
  PointsSettingsDto,
  SizesSettingsDto,
  PickupSettingsDto,
  validated,
} from "./settings.dto.js";

const defaultPoints = {
  currency: "SYP",
  valuePerPoint: "1",
  minimumTopup: "1",
};
type PointsSettings = typeof defaultPoints & {
  shamCashQrUrl?: string | null;
  shamCashQrStorageKey?: string;
};

function paymentOptions(value: PointsSettings = defaultPoints) {
  return {
    ...defaultPoints,
    minimumTopup: value.minimumTopup ?? defaultPoints.minimumTopup,
    shamCashQrUrl: value.shamCashQrStorageKey
      ? `/media/${value.shamCashQrStorageKey}`
      : (value.shamCashQrUrl ?? null),
  };
}

@Injectable()
export class SettingsService {
  private readonly logger = new Logger(SettingsService.name);
  constructor(
    private readonly db: DataSource,
    private readonly sizes: SizesService,
    private readonly pickups: PickupLocationsService,
    private readonly storage: StorageService,
  ) {}
  async get() {
    const settings: Record<string, unknown> = {
      general: { name: "لوبي", email: "", phone: "", language: "ar" },
      marketplace: { approval: true },
      points: paymentOptions(),
    };
    for (const row of await this.db.query(
      `SELECT section,value FROM system_settings`,
    ))
      settings[row.section] =
        row.section === "points" ? paymentOptions(row.value) : row.value;
    settings.sizes = await this.sizes.list();
    settings.delivery = await this.pickups.list();
    return settings;
  }
  async minimumTopup(): Promise<string> {
    const [r] = await this.db.query(
      `SELECT value FROM system_settings WHERE section='points'`,
    );
    return r?.value.minimumTopup ?? "1";
  }
  async paymentInstructions() {
    const [row] = await this.db.query(
      `SELECT value FROM system_settings WHERE section='points'`,
    );
    return paymentOptions(row?.value);
  }

  private async writePoints(
    actor: string,
    change: (current: PointsSettings) => PointsSettings,
  ) {
    await this.db.transaction(async (manager) => {
      await manager.query(
        `INSERT INTO system_settings(section,value,updated_by) VALUES('points',$1::jsonb,$2) ON CONFLICT(section) DO NOTHING`,
        [JSON.stringify(defaultPoints), actor],
      );
      const [row] = await manager.query(
        `SELECT value FROM system_settings WHERE section='points' FOR UPDATE`,
      );
      const previous = row.value as PointsSettings;
      const next = change(previous);
      await manager.query(
        `UPDATE system_settings SET value=$1::jsonb,updated_by=$2,updated_at=now() WHERE section='points'`,
        [JSON.stringify(next), actor],
      );
      if (
        previous.shamCashQrStorageKey &&
        previous.shamCashQrStorageKey !== next.shamCashQrStorageKey
      ) {
        await manager.query(
          `INSERT INTO storage_cleanup_jobs(storage_key) VALUES($1) ON CONFLICT(storage_key) DO NOTHING`,
          [previous.shamCashQrStorageKey],
        );
      }
    });
  }

  async uploadPaymentImage(actor: string, image?: Express.Multer.File) {
    if (!image) throw new BadRequestException("The image file is required");
    const key = await this.storage.upload(image, "sham-cash");
    try {
      await this.writePoints(actor, (current) => ({
        ...current,
        shamCashQrUrl: null,
        shamCashQrStorageKey: key,
      }));
    } catch (error) {
      await this.db
        .query(
          `INSERT INTO storage_cleanup_jobs(storage_key) VALUES($1) ON CONFLICT(storage_key) DO NOTHING`,
          [key],
        )
        .catch(() =>
          this.logger.error(
            "Could not queue cleanup of an unattached payment QR image",
          ),
        );
      throw error;
    }
    return { shamCashQrUrl: `/media/${key}` };
  }
  async update(section: string, body: unknown, actor: string) {
    let data: object;
    switch (section) {
      case "general":
        data = validated(GeneralSettingsDto, body);
        break;
      case "marketplace":
        data = validated(MarketSettingsDto, body);
        break;
      case "points": {
        const points = validated(PointsSettingsDto, body);
        await this.writePoints(actor, (current) => {
          if (
            points.shamCashQrUrl === undefined ||
            points.shamCashQrUrl === paymentOptions(current).shamCashQrUrl
          )
            return { ...current, minimumTopup: points.minimumTopup };
          if (points.shamCashQrUrl?.startsWith("/media/sham-cash/"))
            throw new BadRequestException(
              "Upload the QR image using the QR upload endpoint",
            );
          return points;
        });
        return this.get();
      }
      case "sizes":
        data = validated(SizesSettingsDto, { rows: body });
        break;
      case "delivery":
      case "pickup":
        data = validated(PickupSettingsDto, { locations: body });
        break;
      default:
        throw new BadRequestException("Unknown settings section");
    }
    await this.db.transaction(async (m) => {
      if (data instanceof SizesSettingsDto)
        await this.sizes.configure(data.rows, m);
      else if (data instanceof PickupSettingsDto)
        await this.pickups.configure(data.locations, m);
      else
        await m.query(
          `INSERT INTO system_settings(section,value,updated_by) VALUES($1,$2::jsonb,$3) ON CONFLICT(section) DO UPDATE SET value=excluded.value,updated_at=now(),updated_by=excluded.updated_by`,
          [section, JSON.stringify(data), actor],
        );
    });
    return this.get();
  }
}
