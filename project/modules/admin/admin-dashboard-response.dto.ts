export class AdminTaskDto {
  id!: string;
  title!: string;
  reference!: string;
  type!: string;
  completed!: boolean;
  timestamp!: Date;
  href!: string;
  description!: string;
}
export class AdminNotificationDto extends AdminTaskDto {
  read!: boolean;
}
export class AdminNotificationsDto {
  rows!: AdminNotificationDto[];
  unreadCount!: number;
}
