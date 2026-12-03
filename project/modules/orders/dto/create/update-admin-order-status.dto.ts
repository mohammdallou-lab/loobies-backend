import { IsEnum } from "class-validator";
import { OrderStatus } from "../../enums/OrderStatus.enum.js";
import {ApiProperty} from '@nestjs/swagger';

export class UpdateAdminOrderStatusDto {
  @IsEnum(OrderStatus)
  @ApiProperty({enum:[OrderStatus.CONFIRMED,OrderStatus.PROCESSING,OrderStatus.READY_FOR_PICKUP,OrderStatus.PICKED_UP,OrderStatus.COMPLETED],description:'Follow the confirmation → processing → ready → pickup flow. COMPLETED is a legacy alias for PICKED_UP. Cancellation is not enabled.'})
  status!: OrderStatus;
}
