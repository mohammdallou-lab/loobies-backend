import { IsUUID } from "class-validator";
import { IsPoints } from "../../../common/decimal.js";
export class ReceiveSaleRequestDto {
  @IsPoints() finalPoints!: string;
}
export class PublishSaleRequestDto {
  @IsPoints() pricePoints!: string;
  @IsUUID() sizeId!: string;
}
