import { PageResponseDto } from "../../common/dto/page-response.dto.js";
export class SaleBundleViewDto {
  id!: string;
  name!: string;
  price!: string;
  discount!: number;
  height!: number;
  ageId!: string;
  audience!: "girls" | "boys" | "unisex";
  image!: string | null;
  imageUrl!: string | null;
  endsAt!: Date;
  active!: boolean;
  finalPrice!: string;
  available!: boolean;
  variantIds!: string[];
  productIds!: string[];
}
export class SaleBundleListDto extends PageResponseDto {
  rows!: SaleBundleViewDto[];
}
