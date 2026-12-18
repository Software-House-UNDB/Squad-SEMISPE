import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum SpaceState {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
}

/**
 * Em desenvolvimento, o synchronize cria colunas JSON NOT NULL com o valor
 * null nas linhas existentes; a API sempre devolve uma lista.
 */
export const jsonListTransformer = {
  from: (value: string[] | null): string[] => value ?? [],
  to: (value: string[]): string[] => value,
};

@Entity('spaces')
export class Space {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 150 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null = null;

  @Column({ type: 'int' })
  capacity: number;

  @Column({ type: 'json' })
  photoUrls: string[] = [];

  @Column({ type: 'json' })
  equipment: string[] = [];

  // Onde o espaço fica dentro do Parque (ex.: "Bloco A, 2º andar").
  @Column({ type: 'varchar', length: 150, nullable: true })
  location: string | null = null;

  // Comodidades informativas; diferente de equipment, não são pedidas na reserva.
  @Column({ type: 'json', transformer: jsonListTransformer })
  amenities: string[] = [];

  @Column({ type: 'enum', enum: SpaceState, default: SpaceState.ACTIVE })
  state: SpaceState = SpaceState.ACTIVE;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
