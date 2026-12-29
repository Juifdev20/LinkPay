import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { OtpStepUpGuard, RequireOtp } from '../security/otp-step-up.guard';
import { SiteService } from './site.service';

/** Lecture publique du site vitrine : en lecture seule, limitée en débit, sans donnée personnelle ni secret. */
@ApiTags('Site vitrine (public)')
@Controller('site')
export class SitePublicController {
  constructor(private site: SiteService) {}

  @Public()
  @Throttle({ default: { limit: 60, ttl: 60000 } })
  @Get('public')
  @ApiOperation({ summary: 'Tout ce que le site public affiche (liens, versions, disponibilités, bandeau, état, prix) — lecture seule' })
  async data() { return { data: await this.site.publicData() }; }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @Get('releases')
  @ApiOperation({ summary: 'Versions téléchargeables publiées (la plus récente en premier)' })
  releases() { return this.site.publicReleases(); }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @Get('faq')
  @ApiOperation({ summary: 'Questions fréquentes publiées, par profil' })
  faq() { return this.site.publicFaq(); }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  @Get('fees-preview')
  @ApiOperation({ summary: 'Simulateur de frais du site : règles de commission actives, rien n’est créé' })
  fees(@Query('amount_cents') amount: string, @Query('currency') currency = 'USD', @Query('commission_model') model = 'MERCHANT_PAID') {
    return this.site.feesPreview(Number(amount), currency, model);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 3600000 } })
  @Post('contact')
  @ApiOperation({ summary: 'Message du formulaire de contact, demande de démonstration ou inscription à la lettre d’information' })
  contact(@Body() body: Record<string, any>) { return this.site.recordMessage(body); }

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @Post('download')
  @ApiOperation({ summary: 'Compte un téléchargement (statistiques)' })
  download(@Body() body: Record<string, any>) { return this.site.recordDownload(String(body?.platform), body?.version); }
}

/** Section « Site web » du portail Super Admin. */
@ApiTags('Site vitrine (super admin)')
@ApiBearerAuth()
@Controller('admin/site')
@Roles('super_admin')
@UseGuards(RolesGuard)
export class SiteAdminController {
  constructor(private site: SiteService) {}

  @Get()
  @ApiOperation({ summary: 'Tous les réglages du site : publié, brouillon, versions, FAQ, messages, journal, statistiques' })
  overview() { return this.site.adminOverview(); }

  @Get('preview')
  @ApiOperation({ summary: 'Aperçu : le site avec tous les brouillons' })
  preview() { return this.site.preview(); }

  @Put('content/:key')
  @UseGuards(OtpStepUpGuard) @RequireOtp()
  @ApiOperation({ summary: 'Enregistrer un brouillon' })
  draft(@Param('key') key: string, @Body() body: Record<string, any>, @CurrentUser('id') id: string) { return this.site.saveDraft(key, body?.value, id); }

  @Post('content/:key/publish')
  @UseGuards(OtpStepUpGuard) @RequireOtp()
  @ApiOperation({ summary: 'Publier le brouillon' })
  publish(@Param('key') key: string, @CurrentUser('id') id: string) { return this.site.publish(key, id); }

  @Post('content/:key/rollback')
  @UseGuards(OtpStepUpGuard) @RequireOtp()
  @ApiOperation({ summary: 'Revenir à la version précédente' })
  rollback(@Param('key') key: string, @CurrentUser('id') id: string) { return this.site.rollback(key, id); }

  @Post('releases')
  @UseGuards(OtpStepUpGuard) @RequireOtp()
  @ApiOperation({ summary: 'Ajouter ou mettre à jour une version téléchargeable (empreinte SHA-256 calculée automatiquement)' })
  release(@Body() body: Record<string, any>, @CurrentUser('id') id: string) { return this.site.createRelease(body, id); }

  @Patch('releases/:id')
  @UseGuards(OtpStepUpGuard) @RequireOtp()
  @ApiOperation({ summary: 'Publier ou retirer une version' })
  releasePublished(@Param('id', ParseUUIDPipe) rid: string, @Body() body: Record<string, any>, @CurrentUser('id') id: string) { return this.site.setReleasePublished(rid, body?.published === true, id); }

  @Post('faq')
  @UseGuards(OtpStepUpGuard) @RequireOtp()
  createFaq(@Body() body: Record<string, any>, @CurrentUser('id') id: string) { return this.site.saveFaq(null, body, id); }

  @Put('faq/:id')
  @UseGuards(OtpStepUpGuard) @RequireOtp()
  updateFaq(@Param('id', ParseUUIDPipe) fid: string, @Body() body: Record<string, any>, @CurrentUser('id') id: string) { return this.site.saveFaq(fid, body, id); }

  @Delete('faq/:id')
  @UseGuards(OtpStepUpGuard) @RequireOtp()
  deleteFaq(@Param('id', ParseUUIDPipe) fid: string, @CurrentUser('id') id: string) { return this.site.deleteFaq(fid, id); }

  @Patch('messages/:id')
  @ApiOperation({ summary: 'Marquer un message traité, ajouter une note' })
  message(@Param('id', ParseUUIDPipe) mid: string, @Body() body: Record<string, any>, @CurrentUser('id') id: string) { return this.site.updateMessage(mid, body, id); }
}
