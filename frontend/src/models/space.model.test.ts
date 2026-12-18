import { describe, expect, it } from 'vitest';
import { DEFAULT_SPACE_AMENITIES, filterSpacesByAmenities, findDefaultAmenity, type Space } from './space.model';
import { canDelete, spaceFormSchema, type AdminSpace } from './admin-space.model';

const adminSpace = (total: number): AdminSpace => ({
  id: 1,
  name: 'Sala',
  description: null,
  location: null,
  capacity: 10,
  photoUrls: [],
  equipment: [],
  amenities: [],
  state: 'active',
  reservations: { total, upcomingPending: 0, upcomingApproved: 0 },
});

const validForm = {
  name: 'Sala',
  description: '',
  location: '',
  capacity: 10,
  photoUrls: [],
  equipment: [],
  amenities: [],
};

describe('comodidades padrão', () => {
  it('mantém as cinco comodidades padrão com os rótulos atuais', () => {
    expect(DEFAULT_SPACE_AMENITIES.map((amenity) => amenity.label)).toEqual([
      'Ar-condicionado',
      'Wi-Fi gratuito',
      'Lousa interativa',
      'Caixa de som',
      'Microfones sem fio',
    ]);
  });

  it('reconhece a comodidade padrão ignorando acentos, maiúsculas e espaços', () => {
    expect(findDefaultAmenity('  wi-fi GRATUITO ')).toBe('wifi');
    expect(findDefaultAmenity('ar condicionado')).toBe('ar-condicionado');
    expect(findDefaultAmenity('Copa')).toBeUndefined();
  });
});

describe('canDelete', () => {
  it('permite excluir apenas espaços sem nenhuma reserva', () => {
    expect(canDelete(adminSpace(0))).toBe(true);
    expect(canDelete(adminSpace(1))).toBe(false);
  });
});

describe('spaceFormSchema', () => {
  it('aceita um cadastro válido', () => {
    expect(spaceFormSchema.safeParse(validForm).success).toBe(true);
  });

  it('rejeita comodidades repetidas mesmo com maiúsculas diferentes', () => {
    const result = spaceFormSchema.safeParse({ ...validForm, amenities: ['Copa', 'copa'] });
    expect(result.success).toBe(false);
  });

  it.each([
    ['nome vazio', { name: '   ' }],
    ['nome longo', { name: 'a'.repeat(151) }],
    ['capacidade zero', { capacity: 0 }],
    ['capacidade fracionada', { capacity: 1.5 }],
    ['localização longa', { location: 'a'.repeat(151) }],
    ['foto sem http', { photoUrls: ['ftp://example.com/a.jpg'] }],
    ['comodidade longa', { amenities: ['a'.repeat(101)] }],
    ['mais de 30 comodidades', { amenities: Array.from({ length: 31 }, (_, i) => `C${i}`) }],
  ])('rejeita %s', (_, override) => {
    expect(spaceFormSchema.safeParse({ ...validForm, ...override }).success).toBe(false);
  });
});

describe('filterSpacesByAmenities', () => {
  const make = (id: number, amenities: string[]): Space => ({
    id,
    name: `Espaço ${id}`,
    description: null,
    location: null,
    capacity: 10,
    photoUrls: [],
    equipment: [],
    amenities,
    state: 'active',
  });
  const a = make(1, ['Ar-condicionado', 'caixa de som']);
  const b = make(2, ['Ar-condicionado']);

  it('mostra só os espaços que têm todas as comodidades selecionadas', () => {
    expect(filterSpacesByAmenities([a, b], ['ar-condicionado', 'som'])).toEqual([a]);
  });

  it('mostra todos quando nada está selecionado', () => {
    expect(filterSpacesByAmenities([a, b], [])).toEqual([a, b]);
  });

  it('devolve lista vazia quando nenhum espaço atende', () => {
    expect(filterSpacesByAmenities([a, b], ['lousa'])).toEqual([]);
  });
});
