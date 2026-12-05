import { PageResponseDto } from "../../common/dto/page-response.dto.js";
export class RentalViewDto {
  id!: string;
  userId!: string;
  productId!: string;
  productName!: string;
  customer!: string;
  childId!: string;
  sizeId!: string;
  priceOptionId!: string | null;
  months!: number | null;
  amount!: string;
  conversionPricePoints!: string | null;
  status!: string;
  createdAt!: Date;
  pickedUpAt!: Date | null;
  dueAt!: Date | null;
  inspectionAt!: Date | null;
  returnedAt!: Date | null;
  purchasedAt!: Date | null;
  pickupLocationId!: string | null;
  pickupAddressSnapshot!: string;
}
export class RentalListDto extends PageResponseDto {
  rows!: RentalViewDto[];
}
export class RentalOptionViewDto {
  id!: string;
  months!: number;
  pricePoints!: string;
  conversionPricePoints!: string | null;
}
export class RentalCatalogItemDto {
  id!: string;
  name!: string;
  imageUrl!: string | null;
  sizeId!: string;
  sizeLabel!: string;
  availableStock!: number;
  options!: RentalOptionViewDto[];
}
