/** Situação do espaço no backend: só os ativos ficam disponíveis para reserva */
export type SpaceState = 'active' | 'inactive';

/** Espaço físico do Parque, no mesmo formato de `GET /api/spaces` */
export interface Space {
  id: number;
  name: string;
  description: string | null;
  /** Lotação máxima cadastrada na API, em pessoas. */
  capacity: number;
  photoUrls: string[];
  /** Equipamentos que podem ser solicitados na reserva deste espaço */
  equipment: string[];
  /** Onde o espaço fica dentro do Parque (ex.: "Bloco A, 2º andar") */
  location: string | null;
  /** Comodidades informativas; não são solicitadas na reserva */
  amenities: string[];
  state: SpaceState;
}

export type DefaultAmenityId = 'ar-condicionado' | 'wifi' | 'lousa' | 'som' | 'microfones';

/** Comodidade padrão, com ícone próprio na página pública */
export interface SpaceAmenity {
  id: DefaultAmenityId;
  label: string;
}

/** Atalhos do painel; o admin também pode cadastrar comodidades livres */
export const DEFAULT_SPACE_AMENITIES: readonly SpaceAmenity[] = [
  { id: 'ar-condicionado', label: 'Ar-condicionado' },
  { id: 'wifi', label: 'Wi-Fi gratuito' },
  { id: 'lousa', label: 'Lousa interativa' },
  { id: 'som', label: 'Caixa de som' },
  { id: 'microfones', label: 'Microfones sem fio' },
];

/** Texto comparável: sem acentos, minúsculo, só letras e números separados por espaço */
export function normalizeLabel(label: string): string {
  return label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Id da comodidade padrão com esse rótulo, se for uma delas */
export function findDefaultAmenity(label: string): DefaultAmenityId | undefined {
  const normalized = normalizeLabel(label);
  return DEFAULT_SPACE_AMENITIES.find((amenity) => normalizeLabel(amenity.label) === normalized)?.id;
}

/** Espaços que têm todas as comodidades padrão selecionadas (sem seleção, todos) */
export function filterSpacesByAmenities(spaces: readonly Space[], selected: readonly DefaultAmenityId[]): Space[] {
  return spaces.filter((space) => {
    const ids = new Set(space.amenities.map(findDefaultAmenity));
    return selected.every((id) => ids.has(id));
  });
}
