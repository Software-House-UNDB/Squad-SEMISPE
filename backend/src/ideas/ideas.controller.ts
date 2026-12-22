import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { Role } from '../users/entities/user.entity';
import { CreateIdeaDto } from './dto/create-idea.dto';
import { UpdateIdeaStatusDto } from './dto/update-idea-status.dto';
import { UpdateIdeaDto } from './dto/update-idea.dto';
import { IdeaCategory, IdeaStatus } from './entities/idea.entity';
import { IdeasService } from './ideas.service';
import { ListAdminIdeasQueryDto } from './dto/list-admin-ideas-query.dto';
import { IDEA_NEIGHBORHOODS } from './idea-neighborhoods';

interface AuthenticatedRequest {
  user: AuthenticatedUser;
}

function enumQuery<T extends Record<string, string>>(
  enumType: T,
  field: string,
) {
  return new ParseEnumPipe(enumType, {
    optional: true,
    exceptionFactory: () =>
      new BadRequestException(
        `O filtro ${field} deve ser um dos seguintes: ${Object.values(enumType).join(', ')}.`,
      ),
  });
}

// Todas as rotas exigem login; as de admin acrescentam o RolesGuard.
@Controller('ideas')
@UseGuards(JwtAuthGuard)
export class IdeasController {
  constructor(private readonly ideasService: IdeasService) {}

  @Post()
  create(@Body() dto: CreateIdeaDto, @Req() req: AuthenticatedRequest) {
    return this.ideasService.create(dto, req.user.userId);
  }

  @Get('neighborhoods')
  neighborhoods() {
    return IDEA_NEIGHBORHOODS;
  }

  // Declarada antes de ':id' para "mine" não ser lido como id.
  @Get('mine')
  @Header('Cache-Control', 'no-store')
  findMine(@Req() req: AuthenticatedRequest) {
    return this.ideasService.findMine(req.user.userId);
  }

  @Get('admin')
  @Header('Cache-Control', 'no-store')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  findAdmin(@Query() query: ListAdminIdeasQueryDto) {
    return this.ideasService.findAdmin(query);
  }

  @Get('admin/:id')
  @Header('Cache-Control', 'no-store')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  adminDetail(@Param('id', ParseIntPipe) id: number) {
    return this.ideasService.adminDetail(id);
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  findAll(
    @Query('category', enumQuery(IdeaCategory, 'category'))
    category?: IdeaCategory,
    @Query('status', enumQuery(IdeaStatus, 'status')) status?: IdeaStatus,
  ) {
    return this.ideasService.findAll({ category, status });
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.ideasService.findOne(id, req.user);
  }

  @Patch(':id/status')
  @Header('Cache-Control', 'no-store')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateIdeaStatusDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.ideasService.updateStatus(id, dto, req.user.userId);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateIdeaDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.ideasService.update(id, dto, req.user);
  }

  @Delete(':id')
  remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.ideasService.remove(id, req.user);
  }
}
