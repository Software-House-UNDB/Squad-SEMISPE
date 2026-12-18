import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Localização e comodidades dos espaços.
 * Os espaços existentes recebem ar-condicionado e Wi-Fi, presentes em todas
 * as salas do Parque segundo a equipe; o admin pode ajustar pelo painel.
 */
export class AddSpaceLocationAndAmenities1797600000000 implements MigrationInterface {
  name = 'AddSpaceLocationAndAmenities1797600000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE `spaces` ADD COLUMN `location` varchar(150) NULL',
    );
    await queryRunner.query(
      'ALTER TABLE `spaces` ADD COLUMN `amenities` json NULL',
    );
    await queryRunner.query(
      'UPDATE `spaces` SET `amenities` = \'["Ar-condicionado","Wi-Fi gratuito"]\'',
    );
    await queryRunner.query(
      'ALTER TABLE `spaces` MODIFY `amenities` json NOT NULL',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE `spaces` DROP COLUMN `amenities`');
    await queryRunner.query('ALTER TABLE `spaces` DROP COLUMN `location`');
  }
}
