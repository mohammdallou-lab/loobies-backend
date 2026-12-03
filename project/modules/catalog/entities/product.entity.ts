import { Column, Entity, JoinColumn, ManyToOne, OneToMany } from "typeorm";

import type { Relation } from "typeorm";

import { ProductStatus } from "../enum/productStatus.enum.js";
import { ProductCondition } from "../enum/ProductCondition.enum.js";
import { DateEntity } from "../../../common/base/base-date-entity.js";
import { UserEntity } from "../../users/entities/user.entity.js";
import { ProductImageEntity } from "./product-image.entity.js";
import { ProductVariantEntity } from "./index.js";

@Entity({ name: "products" })
export class ProductEntity extends DateEntity {
  @Column({ type: "text", nullable: false })
  name!: string;

  @Column({ type: "text", nullable: true })
  description!: string | null;

  @Column({
    type: "enum",
    enum: ProductCondition,
    default: ProductCondition.NEW,
    nullable: false,
  })
  condition!: ProductCondition;

  @Column({
    type: "enum",
    enum: ProductStatus,
    default: ProductStatus.DRAFT,
    nullable: false,
  })
  status!: ProductStatus;

  @ManyToOne(() => UserEntity, {
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn({ name: "seller_id" })
  seller!: Relation<UserEntity>;

  @OneToMany(() => ProductImageEntity, (image) => image.product)
  images!: Relation<ProductImageEntity[]>;

  @OneToMany("ProductVariantEntity", "product")
  variants!: Relation<ProductVariantEntity[]>;
}
