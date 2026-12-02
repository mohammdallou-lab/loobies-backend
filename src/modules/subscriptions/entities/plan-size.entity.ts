import { Entity, JoinColumn, ManyToOne, PrimaryColumn } from "typeorm";
import type { Relation } from "typeorm";
import { PlanEntity } from "./plan.entity.js";
import { SizeEntity } from "../../sizes/entities/size.entity.js";

@Entity({ name: "plan_sizes" })
export class PlanSizeEntity {
  @PrimaryColumn({ name: "plan_id", type: "uuid" })
  planId!: string;

  @PrimaryColumn({ name: "size_id", type: "uuid" })
  sizeId!: string;

  @ManyToOne("PlanEntity", { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "plan_id" })
  plan!: Relation<PlanEntity>;

  @ManyToOne("SizeEntity", { nullable: false, onDelete: "RESTRICT" })
  @JoinColumn({ name: "size_id" })
  size!: Relation<SizeEntity>;

  // Composite PK is preserved; no synthetic id.
}
