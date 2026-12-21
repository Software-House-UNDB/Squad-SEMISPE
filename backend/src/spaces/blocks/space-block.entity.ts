import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Space } from '../entities/space.entity';
import { blockDateTimeTransformer } from './block-time';

export enum BlockReason {
  MAINTENANCE = 'maintenance',
  INTERNAL_USE = 'internal_use',
  INSTITUTIONAL_EVENT = 'institutional_event',
  OTHER = 'other',
}

/** Período em que o espaço não recebe reservas (horário de São Luís). */
@Entity('space_blocks')
@Index('IDX_space_blocks_period', ['spaceId', 'startAt', 'endAt'])
export class SpaceBlock {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  spaceId: number;

  @ManyToOne(() => Space, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'spaceId',
    foreignKeyConstraintName: 'FK_space_blocks_space',
  })
  space: Space;

  @Column({ type: 'datetime', transformer: blockDateTimeTransformer })
  startAt: string;

  @Column({ type: 'datetime', transformer: blockDateTimeTransformer })
  endAt: string;

  @Column({ type: 'enum', enum: BlockReason })
  reason: BlockReason;

  @Column({ type: 'varchar', length: 500, nullable: true })
  note: string | null;

  @Column({ type: 'int', nullable: true })
  createdBy: number | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({
    name: 'createdBy',
    foreignKeyConstraintName: 'FK_space_blocks_creator',
  })
  creator: User | null;

  @CreateDateColumn()
  createdAt: Date;
}
