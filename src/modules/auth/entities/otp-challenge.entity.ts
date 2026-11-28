import { Column, CreateDateColumn, Entity } from 'typeorm';
import { IdEntity } from '../../../common/base/base-id-entity.js';
import { TimesTamptz } from '../../../common/Const/base-date-const.js';

@Entity({ name: 'otp_challenges' })
export class OtpChallengeEntity extends IdEntity {
  @Column({ name: 'phone_e164', type: 'text', nullable: false })
  phoneE164!: string;

  @Column({ name: 'code_digest', type: 'text', nullable: false })
  codeDigest!: string;

  @Column({ name: 'expires_at', type: TimesTamptz, nullable: false })
  expiresAt!: Date;

  @Column({ name: 'attempt_count', type: 'integer', nullable: false })
  attemptCount!: number;

  @Column({ name: 'consumed_at', type: TimesTamptz, nullable: true })
  consumedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: TimesTamptz })
  createdAt!: Date;

  // Intentionally has no User relation: challenge remains independent until verification succeeds.
}
