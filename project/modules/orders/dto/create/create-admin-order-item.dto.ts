import { IsInt, IsUUID, Min, Max, IsOptional } from "class-validator";

export class CreateAdminOrderItemDto {
  @IsUUID()
  productId!: string;
  @IsOptional() @IsUUID() variantId?: string;

  @IsInt()
  @Min(1)
  @Max(1000)
  quantity!: number;
}
