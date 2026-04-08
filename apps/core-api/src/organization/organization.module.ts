import { Module } from '@nestjs/common';
import { InternalSecretGuard } from '../common/guards/internal-secret.guard';
import { OrganizationController } from './organization.controller';
import { OrganizationService } from './organization.service';
import { OrganizationsController } from './organizations.controller';

@Module({
  controllers: [OrganizationController, OrganizationsController],
  providers: [OrganizationService, InternalSecretGuard],
})
export class OrganizationModule {}
