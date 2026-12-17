import { MigrationInterface, QueryRunner } from 'typeorm';

/** Dados iniciais do catálogo já usado pelo projeto; nunca substitui cadastros. */
export class SeedSpacesCatalog1797520000000 implements MigrationInterface {
  name = 'SeedSpacesCatalog1797520000000';

  async up(runner: QueryRunner): Promise<void> {
    const normalize = (name: string) =>
      name
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim()
        .replace(/^miniauditorio$/, 'mini auditorio');
    const existing = (await runner.query('SELECT `name` FROM `spaces`')) as {
      name: string;
    }[];
    const names = existing.map(({ name }) => normalize(name));
    const catalog = [
      ['Sala de Reunião 1', 8],
      ['Sala de Reunião 2', 12],
      ['Sala de Reunião Master', 20],
      ['Espaço Multiuso', 200],
      ['Mini Auditório', 30],
    ] as const;

    for (const [name, capacity] of catalog) {
      const normalized = normalize(name);
      if (
        names.some(
          (existingName) =>
            existingName === normalized ||
            (name.endsWith('Master') && existingName.startsWith(normalized)),
        )
      ) {
        continue;
      }
      await runner.query(
        'INSERT INTO `spaces` (`name`, `capacity`, `photoUrls`, `equipment`, `state`) VALUES (?, ?, ?, ?, ?)',
        [name, capacity, '[]', '[]', 'active'],
      );
    }
  }

  async down(): Promise<void> {
    // Preserva salas que podem ter recebido reservas ou edições após a carga.
    // Não é possível distinguir com segurança um cadastro inicial de um manual.
  }
}
