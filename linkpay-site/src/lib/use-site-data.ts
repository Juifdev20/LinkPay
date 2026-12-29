import { useEffect, useState } from 'react';
import { FALLBACK, fetchSiteData, readCachedSiteData, type SiteData } from './site-data';

/** Dernière version connue d'abord (aucune page vide), puis mise à jour depuis l'API publique. */
export function useSiteData(): SiteData {
  const [data, setData] = useState<SiteData>(FALLBACK);
  useEffect(() => {
    setData(readCachedSiteData());
    const ctrl = new AbortController();
    fetchSiteData(ctrl.signal).then((d) => { if (d) setData(d); });
    return () => ctrl.abort();
  }, []);
  return data;
}
