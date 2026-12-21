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
import { Idea, IdeaStatus } from './idea.entity';

/** Registro administrativo. Observações internas nunca integram a consulta do autor. */
@Entity('idea_reviews')
@Index('IDX_idea_reviews_idea_created', ['ideaId', 'createdAt'])
export class IdeaReview {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  ideaId: number;

  @ManyToOne(() => Idea, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'ideaId',
    foreignKeyConstraintName: 'FK_idea_reviews_idea',
  })
  idea: Idea;

  @Column({ type: 'enum', enum: IdeaStatus })
  fromStatus: IdeaStatus;

  @Column({ type: 'enum', enum: IdeaStatus })
  toStatus: IdeaStatus;

  @Column({ type: 'varchar', length: 2000, nullable: true })
  note: string | null;

  @Column({ type: 'int', nullable: true })
  reviewerId: number | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({
    name: 'reviewerId',
    foreignKeyConstraintName: 'FK_idea_reviews_reviewer',
  })
  reviewer: User | null;

  // Preserva a identificação na data da análise, mesmo que a conta seja removida.
  @Column({ length: 150 })
  reviewerName: string;

  @CreateDateColumn()
  createdAt: Date;
}
