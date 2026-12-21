import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import type { AuthenticatedUser } from '../../auth/strategies/jwt.strategy';
import { Role } from '../../users/entities/user.entity';
import { BlockConflictsQueryDto } from './dto/block-conflicts-query.dto';
import { CreateSpaceBlockDto } from './dto/create-space-block.dto';
import { SpaceBlocksService } from './space-blocks.service';

@Controller('spaces/:spaceId/blocks')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class SpaceBlocksController {
  constructor(private readonly blocks: SpaceBlocksService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  findAll(@Param('spaceId', ParseIntPipe) spaceId: number) {
    return this.blocks.findForSpace(spaceId);
  }

  @Get('conflicts')
  @Header('Cache-Control', 'no-store')
  conflicts(
    @Param('spaceId', ParseIntPipe) spaceId: number,
    @Query() query: BlockConflictsQueryDto,
  ) {
    return this.blocks.conflicts(spaceId, query.startAt, query.endAt);
  }

  @Post()
  create(
    @Param('spaceId', ParseIntPipe) spaceId: number,
    @Body() dto: CreateSpaceBlockDto,
    @Req() request: { user: AuthenticatedUser },
  ) {
    return this.blocks.create(spaceId, dto, request.user.userId);
  }

  @Delete(':blockId')
  remove(
    @Param('spaceId', ParseIntPipe) spaceId: number,
    @Param('blockId', ParseIntPipe) blockId: number,
  ) {
    return this.blocks.remove(spaceId, blockId);
  }
}
