import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddIdeaResidenceNeighborhood1798000000000 implements MigrationInterface {
  name = 'AddIdeaResidenceNeighborhood1798000000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(
      'ALTER TABLE `ideas` ADD `residenceNeighborhood` varchar(120) NULL',
    );
    await runner.query(
      'CREATE INDEX `IDX_ideas_residenceNeighborhood` ON `ideas` (`residenceNeighborhood`)',
    );
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(
      'DROP INDEX `IDX_ideas_residenceNeighborhood` ON `ideas`',
    );
    await runner.query(
      'ALTER TABLE `ideas` DROP COLUMN `residenceNeighborhood`',
    );
  }
}
