import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Role } from '../users/entities/user.entity';
import { CreateEventDto } from './dto/create-event.dto';
import { QueryAdminEventsDto, QueryEventsDto } from './dto/query-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { EVENT_CATEGORIES, EventsService } from './events.service';

@Controller('events')
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Get('summary')
  summary() {
    return this.events.summary();
  }

  @Get('categories')
  categories() {
    return EVENT_CATEGORIES;
  }

  @Get('admin')
  @Header('Cache-Control', 'no-store')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  findAdmin(@Query() query: QueryAdminEventsDto) {
    return this.events.findAdmin(query);
  }

  @Get('admin/:id')
  @Header('Cache-Control', 'no-store')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  findAdminById(@Param('id', ParseIntPipe) id: number) {
    return this.events.findAdminById(id);
  }

  @Get()
  findPublic(@Query() query: QueryEventsDto) {
    return this.events.findPublic(query);
  }

  @Get('slug/:slug')
  findPublicBySlug(@Param('slug') slug: string) {
    return this.events.findPublicBySlug(slug);
  }

  @Get(':id')
  findPublicById(@Param('id', ParseIntPipe) id: number) {
    return this.events.findPublicById(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  create(@Body() dto: CreateEventDto) {
    return this.events.create(dto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateEventDto) {
    return this.events.update(id, dto);
  }

  @Post(':id/publish')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  publish(@Param('id', ParseIntPipe) id: number) {
    return this.events.setPublication(id, true);
  }

  @Post(':id/unpublish')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  unpublish(@Param('id', ParseIntPipe) id: number) {
    return this.events.setPublication(id, false);
  }

  @Delete(':id')
  @HttpCode(204)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.events.remove(id);
  }
}
