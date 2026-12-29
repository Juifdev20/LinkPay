/**
 * Réglages du site (CDC §14) : AUCUNE valeur qui change dans le temps n'est décidée ici.
 * Le site affiche d'abord la dernière version connue (cache du navigateur), sinon la COPIE DE SECOURS ci-dessous
 * (textes essentiels seulement), puis se met à jour depuis l'API publique du portail Super Admin. Jamais une page vide.
 */
export type ServiceState = 'ok' | 'degraded' | 'down';

export interface Release {
  version: string;
  date: string; // ISO ou jj/mm/aaaa
  size: string;
  url: string; // vide = pas encore publié
  sha256?: string;
  notes?: string;
}

export interface SiteData {
  appUrl: string;
  downloads: { android: Release | null; windows: Release | null };
  stores: { googlePlay: string; microsoftStore: string }; // lien vide = badge « Bientôt disponible »
  availability: { card: boolean; autoWithdraw: boolean; exchange: boolean; physicalCard: boolean };
  contacts: { phone: string; whatsapp: string; email: string };
  pricing: { enterpriseMonthly: number; enterpriseCurrency: 'USD' | 'CDF'; trialDays: number; merchantPercent: number; merchantMin: number; merchantMax: number };
  banner: { message: string; start?: string; end?: string } | null;
  services: { payments: ServiceState; topups: ServiceState; withdrawals: ServiceState };
  texts: { heroText: string; aboutText: string };
  company: { address: string; hours: string; facebook: string; linkedin: string; x: string; instagram: string; youtube: string };
}

export const APP_URL: string = (import.meta.env.PUBLIC_APP_URL as string) || 'https://app.scanlinkpay.com';
export const API_URL: string = ((import.meta.env.PUBLIC_API_URL as string) || '').replace(/\/$/, '');

/** Copie de secours : valeurs de départ du CDC. Les vraies valeurs viennent du portail Super Admin. */
export const FALLBACK: SiteData = {
  appUrl: APP_URL,
  downloads: {
    android: { version: '1.0.0', date: '2026-12-26', size: '38 Mo', url: '' },
    windows: { version: '1.0.0', date: '2026-12-26', size: '92 Mo', url: '' },
  },
  stores: { googlePlay: '', microsoftStore: '' },
  availability: { card: false, autoWithdraw: false, exchange: false, physicalCard: true },
  contacts: { phone: '', whatsapp: '', email: '' },
  pricing: { enterpriseMonthly: 25, enterpriseCurrency: 'USD', trialDays: 30, merchantPercent: 2.5, merchantMin: 0.05, merchantMax: 100 },
  banner: null,
  services: { payments: 'ok', topups: 'ok', withdrawals: 'ok' },
  texts: { heroText: '', aboutText: '' },
  company: { address: '', hours: '', facebook: '', linkedin: '', x: '', instagram: '', youtube: '' },
};

const CACHE_KEY = 'slp-site-data-v1';

/** Fusion récursive : l'API ne remplace que ce qu'elle fournit. */
function merge<T>(base: T, extra: any): T {
  if (extra == null || typeof extra !== 'object' || Array.isArray(extra)) return (extra ?? base) as T;
  const out: any = Array.isArray(base) ? [...(base as any)] : { ...(base as any) };
  for (const k of Object.keys(extra)) {
    const v = extra[k];
    if (v === undefined) continue;
    out[k] = v && typeof v === 'object' && !Array.isArray(v) && (base as any)?.[k] && typeof (base as any)[k] === 'object' ? merge((base as any)[k], v) : v;
  }
  return out;
}

export function readCachedSiteData(): SiteData {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) return merge(FALLBACK, JSON.parse(raw));
  } catch { /* navigation privée ou stockage bloqué : on garde la copie de secours */ }
  return FALLBACK;
}

/** Lit l'API publique (lecture seule). Échec réseau = on garde ce que l'on a déjà. */
export async function fetchSiteData(signal?: AbortSignal): Promise<SiteData | null> {
  if (!API_URL) return null;
  try {
    const res = await fetch(`${API_URL}/site/public`, { signal, headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const json = await res.json();
    const data = merge(FALLBACK, json?.data ?? json);
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(json?.data ?? json)); } catch { /* sans importance */ }
    return data;
  } catch {
    return null;
  }
}

export const formatDate = (d: string): string => {
  if (!d) return '';
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(d)) return d;
  const t = new Date(d);
  return Number.isNaN(t.getTime()) ? d : t.toLocaleDateString('fr-FR', { timeZone: 'Africa/Lubumbashi' });
};
