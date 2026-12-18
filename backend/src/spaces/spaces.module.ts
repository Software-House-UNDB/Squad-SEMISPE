import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { Space } from './entities/space.entity';
import { SpaceBlock } from './blocks/space-block.entity';
import { SpaceBlocksController } from './blocks/space-blocks.controller';
import { SpaceBlocksService } from './blocks/space-blocks.service';
import { SpacesController } from './spaces.controller';
import { SpacesService } from './spaces.service';

@Module({
  imports: [TypeOrmModule.forFeature([Space, SpaceBlock]), AuthModule],
  controllers: [SpacesController, SpaceBlocksController],
  providers: [SpacesService, SpaceBlocksService],
  exports: [SpacesService, SpaceBlocksService],
})
export class SpacesModule {}
