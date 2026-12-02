import { IsInt, IsUUID, Min } from "class-validator";

export class CreateAdminOrderItemDto {
  @IsUUID()
  productId!: string;

  @IsInt()
  @Min(1)
  quantity!: number;
}
