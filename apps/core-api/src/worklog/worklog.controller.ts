import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { WorklogService } from './worklog.service';
import { CreateWorklogDto } from './dto/create-worklog.dto';
import { UpdateWorklogDto } from './dto/update-worklog.dto';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { AuthenticatedRequest } from '../common/types/authenticated-request';

@ApiTags('Worklog')
@ApiBearerAuth()
@Controller('worklog')
@UseGuards(JwtAuthGuard, RolesGuard)
export class WorklogController {
  constructor(private readonly worklogService: WorklogService) {}

  @Post()
  create(@Body() dto: CreateWorklogDto, @Req() req: AuthenticatedRequest) {
    return this.worklogService.create(
      req.user.id,
      req.user.organizationId,
      dto,
    );
  }

  @Get()
  findAll(
    @Query('date') date: string | undefined,
    @Query('employeeId') employeeId: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.worklogService.findAll(
      req.user.id,
      req.user.organizationId,
      req.user.role,
      date,
      employeeId,
    );
  }

  @Patch(':id/start')
  start(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.worklogService.start(id, req.user.organizationId);
  }

  @Patch(':id/complete')
  complete(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.worklogService.complete(id, req.user.organizationId);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateWorklogDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.worklogService.update(
      id,
      req.user.id,
      req.user.organizationId,
      dto,
    );
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.worklogService.remove(id, req.user.organizationId);
  }
}
