import { BadRequestException, Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";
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
@Injectable()
export class SettingsService {
  constructor(
    private readonly db: DataSource,
    private readonly sizes: SizesService,
    private readonly pickups: PickupLocationsService,
  ) {}
  async get() {
    const settings: Record<string, unknown> = {
      general: { name: "لوبي", email: "", phone: "", language: "ar" },
      marketplace: { approval: true },
      points: { currency: "SYP", valuePerPoint: "1", minimumTopup: "1" },
    };
    for (const row of await this.db.query(
      `SELECT section,value FROM system_settings`,
    ))
      settings[row.section] = row.value;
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
    const value = (row?.value ?? { minimumTopup: "1" }) as {
      minimumTopup: string;
      shamCashQrUrl?: string;
    };
    return {
      currency: "SYP",
      valuePerPoint: "1",
      minimumTopup: value.minimumTopup,
      shamCashQrUrl: value.shamCashQrUrl ?? null,
    };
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
      case "points":
        data = validated(PointsSettingsDto, body);
        break;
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
