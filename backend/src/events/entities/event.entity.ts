import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum EventCategory {
  HACKATHON = 'hackathon',
  WORKSHOP = 'workshop',
  COURSE = 'course',
  TRAINING = 'training',
  FORUM = 'forum',
  LAUNCH = 'launch',
  GAME_JAM = 'game_jam',
}
export enum EventStatus {
  DRAFT = 'draft',
  PUBLISHED = 'published',
}
export interface EventProgramItem {
  time: string;
  title: string;
  description?: string;
}
export interface EventSpeaker {
  name: string;
  role: string;
}

@Entity('events')
@Index('UQ_events_slug', ['slug'], { unique: true })
@Index('IDX_events_publication', ['status', 'endsOn', 'startsOn'])
export class Event {
  @PrimaryGeneratedColumn() id: number;
  @Column({ length: 200 }) title: string;
  @Column({ length: 200 }) slug: string;
  @Column({ type: 'enum', enum: EventCategory }) category: EventCategory;
  @Column({ type: 'date' }) startsOn: string;
  @Column({ type: 'date' }) endsOn: string;
  @Column({ length: 300 }) location: string;
  @Column({ type: 'mediumtext' }) description: string;
  @Column({ type: 'json' }) program: EventProgramItem[];
  @Column({ type: 'json' }) speakers: EventSpeaker[];
  @Column({ type: 'varchar', length: 2048, nullable: true }) imageUrl:
    string | null = null;
  @Column({ type: 'varchar', length: 300, nullable: true }) imageAlt:
    string | null = null;
  @Column({ type: 'enum', enum: EventStatus, default: EventStatus.DRAFT })
  status: EventStatus;
  @Column({ type: 'datetime', precision: 6, nullable: true })
  publishedAt: Date | null;
  @CreateDateColumn() createdAt: Date;
  @UpdateDateColumn() updatedAt: Date;
}
