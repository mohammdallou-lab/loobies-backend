import {
  Entity,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Check,
  Index,
} from "typeorm";
import type { Relation } from "typeorm";
import { IdEntity } from "../../../common/base/base-id-entity.js";
import type { SizeEntity } from "../../sizes/entities/size.entity.js";
@Entity("sale_bundles")
@Check("sale_bundles_name_check", "length(trim(name))>0")
@Check("sale_bundles_price_check", "price>0")
@Check("sale_bundles_discount_check", "discount BETWEEN 1 AND 99")
@Check("sale_bundles_height_check", "height>0")
@Check("sale_bundles_audience_check", `audience IN ('girls','boys','unisex')`)
@Check("sale_bundles_check", "ends_at>starts_at")
@Index("bundles_ends", ["endsAt"], { where: "active" })
export class SaleBundleEntity extends IdEntity {
  @Column({ type: "text" }) name!: string;
  @Column({ type: "numeric" }) price!: string;
  @Column({ type: "integer" }) discount!: number;
  @Column({ type: "integer" }) height!: number;
  @ManyToOne("SizeEntity", { nullable: false })
  @JoinColumn({ name: "size_id" })
  size!: Relation<SizeEntity>;
  @Column({ type: "text" }) audience!: string;
  @Column({ type: "text", nullable: true }) image!: string | null;
  @Column({ name: "image_storage_key", type: "text", nullable: true, unique: true })
  imageStorageKey!: string | null;
  @Column({ name: "starts_at", type: "timestamptz", default: () => "now()" })
  startsAt!: Date;
  @Column({ name: "ends_at", type: "timestamptz" }) endsAt!: Date;
  @Column({ type: "boolean", default: true }) active!: boolean;
  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}
