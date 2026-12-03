import { PageResponseDto } from "../../common/dto/page-response.dto.js";
export class TopupOptionsDto {
  currency!: "SYP";
  valuePerPoint!: "1";
  minimumTopup!: string;
  shamCashQrUrl!: string | null;
}
export class TopupCreatedDto {
  id!: string;
  status!: string;
  amountSyp!: string;
  createdAt!: Date;
}
export class TopupApprovedDto {
  id!: string;
  status!: string;
  creditedPoints!: string;
}
export class TopupRejectedDto {
  id!: string;
  status!: string;
}
export class TopupViewDto extends TopupCreatedDto {
  userId!: string;
  reference!: string;
  creditedPoints!: string | null;
  reviewedAt!: Date | null;
  rejectionReason!: string | null;
  hasProof!: boolean;
}
export class TopupListDto extends PageResponseDto {
  rows!: TopupViewDto[];
}
