import { MigrationInterface, QueryRunner } from 'typeorm';

/** Bloqueios de espaços por período, em horário local de São Luís. */
export class CreateSpaceBlocks1797700000000 implements MigrationInterface {
  name = 'CreateSpaceBlocks1797700000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      "CREATE TABLE `space_blocks` (`id` int NOT NULL AUTO_INCREMENT, `spaceId` int NOT NULL, `startAt` datetime NOT NULL, `endAt` datetime NOT NULL, `reason` enum ('maintenance', 'internal_use', 'institutional_event', 'other') NOT NULL, `note` varchar(500) NULL, `createdBy` int NULL, `createdAt` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX `IDX_space_blocks_period` (`spaceId`, `startAt`, `endAt`), PRIMARY KEY (`id`)) ENGINE=InnoDB",
    );
    await queryRunner.query(
      'ALTER TABLE `space_blocks` ADD CONSTRAINT `FK_space_blocks_space` FOREIGN KEY (`spaceId`) REFERENCES `spaces`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION',
    );
    await queryRunner.query(
      'ALTER TABLE `space_blocks` ADD CONSTRAINT `FK_space_blocks_creator` FOREIGN KEY (`createdBy`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE `space_blocks`');
  }
}
