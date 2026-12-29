import { Module } from '@nestjs/common';
import { SupabaseModule } from '../supabase/supabase.module';
import { AuditModule } from '../audit/audit.module';
import { CommissionsModule } from '../commissions/commissions.module';
import { SitePublicController, SiteAdminController } from './site.controller';
import { SiteService } from './site.service';

@Module({
  imports: [SupabaseModule, AuditModule, CommissionsModule],
  controllers: [SitePublicController, SiteAdminController],
  providers: [SiteService],
})
export class SiteModule {}
