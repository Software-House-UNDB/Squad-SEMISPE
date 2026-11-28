import { MigrationInterface, QueryRunner } from 'typeorm';
export class CreateEvents1795900000000 implements MigrationInterface {
  name = 'CreateEvents1795900000000';
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE \`events\` (
      \`id\` int NOT NULL AUTO_INCREMENT,
      \`title\` varchar(200) NOT NULL,
      \`slug\` varchar(200) NOT NULL,
      \`category\` enum('hackathon','workshop','course','training','forum','launch','game_jam') NOT NULL,
      \`startsOn\` date NOT NULL,
      \`endsOn\` date NOT NULL,
      \`location\` varchar(300) NOT NULL,
      \`description\` mediumtext NOT NULL,
      \`program\` json NOT NULL,
      \`speakers\` json NOT NULL,
      \`imageUrl\` varchar(2048) NULL,
      \`imageAlt\` varchar(300) NULL,
      \`status\` enum('draft','published') NOT NULL DEFAULT 'draft',
      \`publishedAt\` datetime(6) NULL,
      \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
      \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
      PRIMARY KEY (\`id\`), UNIQUE INDEX \`UQ_events_slug\` (\`slug\`),
      INDEX \`IDX_events_publication\` (\`status\`, \`endsOn\`, \`startsOn\`)
    ) ENGINE=InnoDB`);
  }
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE `events`');
  }
}
