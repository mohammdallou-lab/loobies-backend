import { ApiProperty } from "@nestjs/swagger";
import { IsIn } from "class-validator";
import { PRODUCT_ACTIONS, type ProductAction } from "../../product-status.js";

export class ProductActionDto {
  @ApiProperty({
    enum: PRODUCT_ACTIONS,
    example: "approve",
  })
  @IsIn(PRODUCT_ACTIONS)
  action!: ProductAction;
}
