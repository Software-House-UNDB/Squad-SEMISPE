import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { UserAccessEvent } from './access/user-access-event.entity';
import { UserAccessService } from './access/user-access.service';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [TypeOrmModule.forFeature([User, UserAccessEvent])],
  controllers: [UsersController],
  providers: [UsersService, UserAccessService],
  exports: [UsersService],
})
export class UsersModule {}
