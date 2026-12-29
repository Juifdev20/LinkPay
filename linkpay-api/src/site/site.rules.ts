import { BadRequestException } from '@nestjs/common';

/**
 * Règles de validation du site vitrine (cahier des charges §14.4) : messages clairs en français, textes nettoyés
 * (jamais de balise ni de script), liens en https seulement, dates cohérentes. Fonctions pures, sans base de données.
 */

export const CONTENT_KEYS = ['availability', 'stores', 'banner', 'status', 'texts', 'company'] as const;
export type ContentKey = (typeof CONTENT_KEYS)[number];

export const SERVICE_STATES = ['ok', 'degraded', 'down'] as const;
export const PROFILES = ['Particulier', 'Commerçant', 'Entreprise', 'Installation'] as const;

/** Valeurs de départ tant que rien n'est publié : rien n'est annoncé comme disponible, tout est « opérationnel ». */
export const DEFAULT_CONTENT: Record<ContentKey, any> = {
  availability: { card: false, autoWithdraw: false, exchange: false, physicalCard: false },
  stores: { googlePlay: '', microsoftStore: '' },
  banner: { message: '' },
  status: { payments: 'ok', topups: 'ok', withdrawals: 'ok' },
  texts: { heroText: '', aboutText: '' },
  company: { address: '', hours: '', facebook: '', linkedin: '', x: '', instagram: '', youtube: '' },
};

/** Retire toute balise HTML et les caractères de contrôle, réduit les espaces : un texte saisi ne peut pas injecter de code. */
export function cleanText(input: unknown, max: number, label = 'Le texte'): string {
  if (input === undefined || input === null) return '';
  if (typeof input !== 'string') throw new BadRequestException(`${label} doit être un texte.`);
  const out = input
    .replace(/<[^>]*>/g, '')
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim();
  if (out.length > max) throw new BadRequestException(`${label} est trop long (${max} caractères au plus).`);
  return out;
}

/** Lien https obligatoire (vide = retiré). */
export function cleanHttpsUrl(input: unknown, label: string): string {
  const raw = cleanText(input, 500, label);
  if (!raw) return '';
  let u: URL;
  try { u = new URL(raw); } catch { throw new BadRequestException(`${label} : le lien n'est pas valide.`); }
  if (u.protocol !== 'https:') throw new BadRequestException(`${label} : le lien doit commencer par https://`);
  if (u.username || u.password) throw new BadRequestException(`${label} : le lien ne doit contenir ni identifiant ni mot de passe.`);
  return u.toString();
}

function isoDate(input: unknown, label: string): string | undefined {
  if (input === undefined || input === null || input === '') return undefined;
  const t = new Date(String(input));
  if (Number.isNaN(t.getTime())) throw new BadRequestException(`${label} : la date n'est pas valide.`);
  return t.toISOString();
}

const bool = (v: unknown, label: string): boolean => {
  if (typeof v !== 'boolean') throw new BadRequestException(`${label} doit être activé ou désactivé.`);
  return v;
};

/** Contrôle et nettoie la valeur d'un réglage du site. Lève une erreur claire en français. */
export function cleanContent(key: ContentKey, value: any): any {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new BadRequestException('Réglage invalide.');
  switch (key) {
    case 'availability':
      return {
        card: bool(value.card, 'Paiement par carte bancaire'),
        autoWithdraw: bool(value.autoWithdraw, 'Retraits Mobile Money automatiques'),
        exchange: bool(value.exchange, 'Bureau d’échange'),
        physicalCard: bool(value.physicalCard, 'Carte ScanLinkPay physique'),
      };
    case 'stores':
      return { googlePlay: cleanHttpsUrl(value.googlePlay, 'Lien Google Play'), microsoftStore: cleanHttpsUrl(value.microsoftStore, 'Lien Microsoft Store') };
    case 'banner': {
      const message = cleanText(value.message, 200, 'Le message du bandeau');
      if (!message) return { message: '' };
      const start = isoDate(value.start, 'Début du bandeau');
      const end = isoDate(value.end, 'Fin du bandeau');
      if (start && end && new Date(end) <= new Date(start)) throw new BadRequestException('La fin du bandeau doit être après son début.');
      return { message, ...(start ? { start } : {}), ...(end ? { end } : {}) };
    }
    case 'status': {
      const out: any = {};
      for (const [k, label] of [['payments', 'Paiements'], ['topups', 'Recharges'], ['withdrawals', 'Retraits']] as const) {
        if (!(SERVICE_STATES as readonly string[]).includes(value[k])) throw new BadRequestException(`${label} : état invalide.`);
        out[k] = value[k];
      }
      return out;
    }
    case 'texts':
      return { heroText: cleanText(value.heroText, 400, 'Le texte d’accroche'), aboutText: cleanText(value.aboutText, 600, 'Le texte « À propos »') };
    case 'company':
      return {
        address: cleanText(value.address, 200, 'L’adresse'),
        hours: cleanText(value.hours, 120, 'Les horaires'),
        facebook: cleanHttpsUrl(value.facebook, 'Lien Facebook'),
        linkedin: cleanHttpsUrl(value.linkedin, 'Lien LinkedIn'),
        x: cleanHttpsUrl(value.x, 'Lien X'),
        instagram: cleanHttpsUrl(value.instagram, 'Lien Instagram'),
        youtube: cleanHttpsUrl(value.youtube, 'Lien YouTube'),
      };
  }
}

export interface ReleaseInput { platform: 'android' | 'windows'; version: string; release_date: string; url: string; size_label: string | null; notes: string | null; sha256: string | null }

export function cleanRelease(i: any): ReleaseInput {
  if (!['android', 'windows'].includes(i?.platform)) throw new BadRequestException('Choisissez Android ou Windows.');
  const version = cleanText(i.version, 30, 'La version');
  if (!/^\d+(\.\d+){0,3}([-+][\w.]+)?$/.test(version)) throw new BadRequestException('La version doit ressembler à 1.0.0.');
  const url = cleanHttpsUrl(i.url, 'Lien du fichier');
  if (!url) throw new BadRequestException('Indiquez le lien du fichier (https).');
  const date = isoDate(i.release_date, 'Date de la version') ?? new Date().toISOString();
  const sha = i.sha256 ? String(i.sha256).trim().toLowerCase() : null;
  if (sha && !/^[a-f0-9]{64}$/.test(sha)) throw new BadRequestException('L’empreinte SHA-256 doit faire 64 caractères hexadécimaux.');
  return {
    platform: i.platform, version, url, release_date: date.slice(0, 10),
    size_label: cleanText(i.size_label, 20, 'La taille') || null,
    notes: cleanText(i.notes, 600, 'Les notes de mise à jour') || null,
    sha256: sha,
  };
}

export function cleanFaq(i: any) {
  const profile = cleanText(i?.profile, 30, 'Le profil');
  if (!profile) throw new BadRequestException('Choisissez un profil.');
  const question = cleanText(i?.question, 200, 'La question');
  const answer = cleanText(i?.answer, 1200, 'La réponse');
  if (!question) throw new BadRequestException('Écrivez la question.');
  if (!answer) throw new BadRequestException('Écrivez la réponse.');
  const position = Number.isInteger(i?.position) ? Math.max(0, Math.min(9999, i.position)) : 0;
  return { profile, question, answer, position, published: i?.published !== false };
}

export interface MessageInput { kind: 'contact' | 'demo' | 'newsletter'; name: string; reach: string; sector: string | null; stations: string | null; message: string | null }

/** Un visiteur : e-mail ou téléphone valide, nom et message bornés. */
export function cleanMessage(i: any): MessageInput {
  const kind = ['contact', 'demo', 'newsletter'].includes(i?.kind) ? i.kind : 'contact';
  const name = cleanText(i?.name, 80, 'Le nom');
  if (name.length < 2) throw new BadRequestException('Indiquez votre nom.');
  const reach = cleanText(i?.reach, 120, 'Le contact');
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reach);
  if (!email && reach.replace(/\D/g, '').length < 8) throw new BadRequestException('Indiquez un e-mail ou un numéro de téléphone valide.');
  const message = cleanText(i?.message, 2000, 'Le message');
  if (kind !== 'newsletter' && message.length < 5) throw new BadRequestException('Écrivez votre message.');
  return { kind, name, reach, sector: cleanText(i?.sector, 60, 'Le secteur') || null, stations: cleanText(i?.stations, 10, 'Le nombre de stations') || null, message: message || null };
}

/** Adresses internes interdites pour le calcul de l'empreinte d'un fichier (pas de requête vers le réseau privé du serveur). */
export function isPrivateAddress(ip: string): boolean {
  if (ip === '::1' || ip === '::' || ip.toLowerCase().startsWith('fe80') || ip.toLowerCase().startsWith('fc') || ip.toLowerCase().startsWith('fd')) return true;
  const v4 = ip.replace(/^::ffff:/, '').split('.').map(Number);
  if (v4.length !== 4 || v4.some((n) => !Number.isInteger(n))) return false;
  const [a, b] = v4;
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224;
}

export const sizeLabel = (bytes: number): string => {
  const mo = bytes / (1024 * 1024);
  return mo >= 100 ? `${Math.round(mo)} Mo` : `${(Math.round(mo * 10) / 10).toString().replace('.', ',')} Mo`;
};
