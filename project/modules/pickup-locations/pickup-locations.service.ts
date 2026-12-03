import { updateReturning } from "../../common/update-returning.js";
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DataSource } from "typeorm";
import type { EntityManager } from "typeorm";
import type { PickupSettingsItemDto } from "./dto/pickup-settings.dto.js";
@Injectable()
export class PickupLocationsService {
  constructor(private readonly db: DataSource) {}
  active() {
    return this.db.query(
      `SELECT id,name,address FROM pickup_locations WHERE is_active ORDER BY name,id LIMIT 100`,
    );
  }
  list(m: EntityManager = this.db.manager) {
    return m.query(
      `SELECT id,name,address,is_active AS enabled FROM pickup_locations ORDER BY name,id`,
    );
  }
  async requireActive(m: EntityManager, id?: string) {
    const rows = await m.query(
      `SELECT id,name,address FROM pickup_locations WHERE is_active AND ($1::uuid IS NULL OR id=$1) ORDER BY id LIMIT 2 FOR SHARE`,
      [id ?? null],
    );
    if (rows.length !== 1)
      throw new BadRequestException("Choose an active Loobies pickup location");
    return rows[0] as { id: string; name: string; address: string };
  }
  async fulfilment(
    m: EntityManager,
    pickupId?: string,
    deliveryAddress?: string,
  ) {
    if (deliveryAddress) {
      if (pickupId)
        throw new BadRequestException("Choose delivery or one pickup point");
      return { id: null, address: deliveryAddress };
    }
    return this.requireActive(m, pickupId);
  }
  async configure(rows: PickupSettingsItemDto[], m: EntityManager) {
    const names = new Set<string>(),
      ids = new Set<string>();
    await m.query(
      `SELECT pg_advisory_xact_lock(hashtextextended('pickup-settings',0))`,
    );
    for (const row of rows) {
      const name = row.name.trim();
      if (
        !name ||
        !row.address.trim() ||
        names.has(name.toLowerCase()) ||
        (row.id && ids.has(row.id))
      )
        throw new BadRequestException("Invalid or duplicate pickup location");
      names.add(name.toLowerCase());
      if (row.id) ids.add(row.id);
      if (row.id) {
        const changed = await updateReturning(
          m,
          `UPDATE pickup_locations SET name=$2,address=$3,is_active=$4 WHERE id=$1 RETURNING id`,
          [row.id, name, row.address.trim(), row.enabled],
        );
        if (!changed.length)
          throw new NotFoundException("Pickup location not found");
      } else
        await m.query(
          `INSERT INTO pickup_locations(name,address,is_active) VALUES($1,$2,$3)`,
          [name, row.address.trim(), row.enabled],
        );
    }
    return this.list(m);
  }
}
