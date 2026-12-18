import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../entities/user.entity';

export enum AccessAction {
  PROMOTED = 'promoted',
  DEMOTED = 'demoted',
  DEACTIVATED = 'deactivated',
  REACTIVATED = 'reactivated',
}

/** Histórico de mudanças de perfil e situação: o que, em quem, por quem e quando. */
@Entity('user_access_events')
@Index('IDX_user_access_events_user', ['userId', 'createdAt'])
export class UserAccessEvent {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'userId',
    foreignKeyConstraintName: 'FK_user_access_events_user',
  })
  user: User;

  @Column({ type: 'enum', enum: AccessAction })
  action: AccessAction;

  @Column({ type: 'int', nullable: true })
  actorId: number | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({
    name: 'actorId',
    foreignKeyConstraintName: 'FK_user_access_events_actor',
  })
  actor: User | null;

  @CreateDateColumn()
  createdAt: Date;
}
