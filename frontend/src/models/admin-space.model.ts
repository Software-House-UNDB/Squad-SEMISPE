import { z } from 'zod';
import { normalizeLabel, type Space } from './space.model';

/** Reservas do espaço, contadas pelo back-end no horário de São Luís */
export interface SpaceReservationCounts {
  /** Todas, em qualquer situação: com alguma, o espaço não pode ser excluído */
  total: number;
  /** Pendentes ainda não encerradas */
  upcomingPending: number;
  /** Aprovadas ainda não encerradas */
  upcomingApproved: number;
}

/** Formato de `GET /api/spaces/admin` */
export type AdminSpace = Space & { reservations: SpaceReservationCounts };

export type SpaceInput = Pick<
  Space,
  'name' | 'description' | 'location' | 'capacity' | 'photoUrls' | 'equipment' | 'amenities'
>;

export type SpaceAction = 'activate' | 'deactivate' | 'delete';

export function canDelete(space: AdminSpace): boolean {
  return space.reservations.total === 0;
}

const item = (label: string, max: number) =>
  z.string().trim().min(1, `${label} não pode ficar vazio.`).max(max, `${label} deve ter até ${max} caracteres.`);

/** Mesmos limites do CreateSpaceDto */
export const spaceFormSchema = z.object({
  name: z.string().trim().min(1, 'O nome é obrigatório.').max(150, 'O nome deve ter até 150 caracteres.'),
  description: z.string().trim().max(5000, 'A descrição deve ter até 5.000 caracteres.'),
  location: z.string().trim().max(150, 'A localização deve ter até 150 caracteres.'),
  capacity: z
    .number({ error: 'Informe a capacidade.' })
    .int('A capacidade deve ser um número inteiro.')
    .min(1, 'A capacidade deve ser maior que zero.')
    .max(2_147_483_647, 'A capacidade excede o limite permitido.'),
  photoUrls: z.array(
    z
      .string()
      .trim()
      .regex(/^https?:\/\/\S+$/i, 'Cada foto deve ser um link que comece com http:// ou https://.')
  ),
  equipment: z.array(item('O nome do equipamento', 150)),
  amenities: z
    .array(item('A comodidade', 100))
    .max(30, 'Informe no máximo 30 comodidades.')
    .refine(
      (list) => new Set(list.map(normalizeLabel)).size === list.length,
      'As comodidades não podem se repetir.'
    ),
});

export type SpaceFormData = z.infer<typeof spaceFormSchema>;

/** Converte o formulário no corpo da API: textos opcionais vazios viram null */
export function toSpaceInput(form: SpaceFormData): SpaceInput {
  return {
    ...form,
    description: form.description || null,
    location: form.location || null,
  };
}
