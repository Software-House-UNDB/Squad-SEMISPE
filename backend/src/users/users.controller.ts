import {
  Body,
  BadRequestException,
  ClassSerializerInterceptor,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserAccessGuard } from '../auth/guards/user-access.guard';
import { Role } from './entities/user.entity';
import { RegisterUserDto } from './dto/register-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { UsersService } from './users.service';
import { UserAccessService } from './access/user-access.service';
import { ListUsersQueryDto } from './access/dto/list-users-query.dto';
import { ChangeRoleDto } from './access/dto/change-role.dto';
import { ChangeStatusDto } from './access/dto/change-status.dto';

@UseInterceptors(ClassSerializerInterceptor)
@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly access: UserAccessService,
  ) {}

  @Post()
  create(@Body() dto: RegisterUserDto) {
    return this.usersService.create(dto);
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  findAll(@Query() query: ListUsersQueryDto) {
    return this.access.list(query);
  }

  @Get('me')
  @Header('Cache-Control', 'no-store')
  @UseGuards(JwtAuthGuard)
  profile(@Req() request: { user: AuthenticatedUser }) {
    return this.usersService.findOne(request.user.userId);
  }

  @Patch('me')
  @Header('Cache-Control', 'no-store')
  @UseGuards(JwtAuthGuard)
  updateProfile(
    @Req() request: { user: AuthenticatedUser },
    @Body() dto: UpdateProfileDto,
  ) {
    return this.usersService.update(request.user.userId, dto);
  }

  @Get(':id/access')
  @Header('Cache-Control', 'no-store')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  accessDetails(@Param('id', ParseIntPipe) id: number) {
    return this.access.details(id);
  }

  @Patch(':id/role')
  @Header('Cache-Control', 'no-store')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  changeRole(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ChangeRoleDto,
    @Req() request: { user: AuthenticatedUser },
  ) {
    return this.access.changeRole(request.user.userId, id, dto.role);
  }

  @Patch(':id/status')
  @Header('Cache-Control', 'no-store')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  changeStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ChangeStatusDto,
    @Req() request: { user: AuthenticatedUser },
  ) {
    return this.access.changeStatus(request.user.userId, id, dto.active);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @UseGuards(JwtAuthGuard, UserAccessGuard)
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.findOne(id);
  }

  @Patch(':id')
  @Header('Cache-Control', 'no-store')
  @UseGuards(JwtAuthGuard, UserAccessGuard)
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateUserDto) {
    // A rota só aceita o dono da conta (UserAccessGuard).
    if (dto.name !== undefined || dto.cpf !== undefined) {
      throw new BadRequestException(
        'Nome e CPF não podem ser alterados pela própria conta.',
      );
    }
    return this.usersService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, UserAccessGuard)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.remove(id);
  }
}
