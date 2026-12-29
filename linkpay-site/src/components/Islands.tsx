import { useEffect, useState } from 'react';
import { Ic } from './Ic';
import { CardMock, DeskPos, PhonePay, PhoneWallet } from './Mocks';
import { API_URL, formatDate, type Release } from '../lib/site-data';
import { useSiteData } from '../lib/use-site-data';

/* ------------------------------------------------------------------ Thème clair / sombre */
export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => { setDark(document.documentElement.dataset.theme === 'dark'); }, []);
  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? 'dark' : 'light';
    try { localStorage.setItem('slp-theme', next ? 'dark' : 'light'); } catch { /* stockage bloqué */ }
  };
  return (
    <button type="button" onClick={toggle} aria-label={dark ? 'Passer au thème clair' : 'Passer au thème sombre'}
      className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-surface text-ink transition hover:border-brand">
      <Ic name={dark ? 'sun' : 'moon'} size={16} />
    </button>
  );
}

/* ------------------------------------------------------------------ Bandeau d'information (portail Super Admin) */
export function SiteBanner() {
  const { banner } = useSiteData();
  if (!banner?.message) return null;
  const now = Date.now();
  if (banner.start && new Date(banner.start).getTime() > now) return null;
  if (banner.end && new Date(banner.end).getTime() < now) return null;
  return (
    <div role="status" className="bg-brand px-4 py-2 text-center text-xs font-semibold text-white">
      <Ic name="info" size={13} className="mr-1.5 inline -translate-y-px" />{banner.message}
    </div>
  );
}

/* ------------------------------------------------------------------ Badges des boutiques : jamais de lien mort */
function StoreBadge({ store, url }: { store: 'play' | 'ms'; url: string }) {
  const [note, setNote] = useState(false);
  const name = store === 'play' ? 'Google Play' : 'Microsoft Store';
  const small = store === 'play' ? 'Disponible sur' : 'Télécharger dans';
  const inner = (
    <>
      {store === 'play' ? (
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="#00d3ff" d="M3.6 2.3 13.4 12 3.6 21.7c-.4-.2-.6-.6-.6-1.1V3.4c0-.5.2-.9.6-1.1Z" /><path fill="#00f076" d="m16.7 8.7-3.3 3.3L3.6 2.3c.3-.2.8-.2 1.2.1l11.9 6.3Z" /><path fill="#ff3a44" d="M16.7 15.3 4.8 21.6c-.4.2-.9.3-1.2.1l9.8-9.7 3.3 3.3Z" /><path fill="#ffd500" d="m20.4 10.9-3.7-2.2L13.4 12l3.3 3.3 3.7-2.2c1-.6 1-1.6 0-2.2Z" /></svg>
      ) : (
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="#f25022" d="M2 2h9.5v9.5H2z" /><path fill="#7fba00" d="M12.5 2H22v9.5h-9.5z" /><path fill="#00a4ef" d="M2 12.5h9.5V22H2z" /><path fill="#ffb900" d="M12.5 12.5H22V22h-9.5z" /></svg>
      )}
      <span className="text-left leading-tight"><span className="block text-[9px] opacity-80">{small}</span><span className="block text-[15px] font-bold">{name}</span></span>
      {!url && <span className="soon ml-1">Bientôt</span>}
    </>
  );
  const cls = 'inline-flex min-h-[48px] items-center gap-2.5 rounded-xl border border-white/20 bg-black px-4 py-2 text-white transition hover:border-white/50';
  if (url) return <a href={url} className={cls} rel="noopener">{inner}</a>;
  return (
    <span className="relative inline-block">
      <button type="button" className={cls} onClick={() => setNote(true)} aria-describedby={note ? `soon-${store}` : undefined}>{inner}</button>
      {note && <span id={`soon-${store}`} role="status" className="absolute left-0 top-full z-20 mt-2 w-60 rounded-lg bg-white p-2.5 text-xs font-medium text-navy shadow-pop">Bientôt disponible sur {name}. Pour l'instant, utilisez le téléchargement direct ou la version web.</span>}
    </span>
  );
}

export function StoreBadges({ className = '' }: { className?: string }) {
  const { stores } = useSiteData();
  return (
    <div className={`flex flex-wrap gap-3 ${className}`}>
      <StoreBadge store="play" url={stores.googlePlay} />
      <StoreBadge store="ms" url={stores.microsoftStore} />
    </div>
  );
}

/** Compte un téléchargement (statistiques du portail) sans retarder le téléchargement lui-même. */
function countDownload(platform: string, version?: string) {
  if (!API_URL) return;
  try { navigator.sendBeacon?.(`${API_URL}/site/download`, new Blob([JSON.stringify({ platform, version })], { type: 'application/json' })); } catch { /* sans importance */ }
}

/** Texte réglé depuis le portail ; tant qu'il n'est pas publié (ou sans réseau), le texte de départ s'affiche. */
export function DynText({ field, fallback }: { field: 'heroText' | 'aboutText'; fallback: string }) {
  const { texts } = useSiteData();
  return <>{texts?.[field] || fallback}</>;
}

/* ------------------------------------------------------------------ Boutons de téléchargement direct (APK, .exe) */
export function DirectDownload({ kind, light = false }: { kind: 'android' | 'windows'; light?: boolean }) {
  const { downloads } = useSiteData();
  const rel = downloads[kind];
  const [note, setNote] = useState(false);
  const label = kind === 'android' ? 'Android (APK)' : 'Windows (.exe)';
  const cls = `inline-flex min-h-[44px] items-center gap-2.5 rounded-xl border px-3.5 py-2 text-left transition ${light ? 'border-white/25 bg-white/10 text-white hover:bg-white/20' : 'border-line bg-soft text-ink hover:border-brand'}`;
  const inner = (
    <>
      <Ic name={kind === 'android' ? 'smartphone' : 'monitor'} size={16} />
      <span className="leading-tight"><span className="block text-[12px] font-bold">{label}</span><span className="block text-[9px] opacity-70">Téléchargement direct</span></span>
      <Ic name="download" size={14} className="ml-2 opacity-70" />
    </>
  );
  return (
    <span className="relative inline-block">
      {rel?.url ? <a href={rel.url} className={cls} download rel="noopener" onClick={() => countDownload(kind, rel.version)}>{inner}</a> : <button type="button" className={cls} onClick={() => setNote(true)}>{inner}</button>}
      {note && <span role="status" className="absolute left-0 top-full z-20 mt-2 w-60 rounded-lg bg-white p-2.5 text-xs font-medium text-navy shadow-pop">Le fichier sera disponible très bientôt. Vous pouvez déjà utiliser la version web.</span>}
    </span>
  );
}

/* ------------------------------------------------------------------ Onglets de téléchargement (accueil et page Télécharger) */
type Tab = 'mobile' | 'desktop' | 'web';

function ReleaseFacts({ rel }: { rel: Release | null }) {
  if (!rel) return null;
  return (
    <div className="mt-4 grid max-w-md grid-cols-3 gap-2">
      {[['Version', rel.version + (rel.url ? '' : ' (exemple)')], ['Date', formatDate(rel.date)], ['Taille', rel.size]].map(([k, v]) => (
        <div key={k} className="rounded-xl bg-soft px-3 py-2"><div className="text-[9px] text-muted">{k}</div><div className="text-[12px] font-bold text-ink">{v}</div></div>
      ))}
    </div>
  );
}

function Steps({ items }: { items: [string, string][] }) {
  return (
    <ol className="mt-4 space-y-2">
      {items.map(([b, t], i) => (
        <li key={i} className="flex items-start gap-2.5 text-[13px] text-muted">
          <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand text-[10px] font-bold text-white">{i + 1}</span>
          <span><b className="text-ink">{b}</b> {t}</span>
        </li>
      ))}
    </ol>
  );
}

export function DownloadTabs({ initial = 'mobile', page = false }: { initial?: Tab; page?: boolean }) {
  const [tab, setTab] = useState<Tab>(initial);
  const data = useSiteData();
  const H = (page ? 'h2' : 'h3') as 'h2' | 'h3';
  const tabs: [Tab, string, string][] = [['mobile', 'Mobile', 'smartphone'], ['desktop', 'Ordinateur', 'monitor'], ['web', 'Web', 'globe']];
  useEffect(() => {
    // Détection de l'appareil : le bon onglet s'ouvre tout seul sur la page Télécharger.
    if (!page) return;
    const ua = navigator.userAgent;
    if (/Android/i.test(ua)) setTab('mobile');
    else if (/Windows/i.test(ua)) setTab('desktop');
  }, [page]);
  return (
    <div className="rounded-3xl border border-line bg-surface p-4 shadow-card md:p-8">
      <div role="tablist" aria-label="Plateformes" className="inline-flex rounded-full bg-soft p-1">
        {tabs.map(([k, l, i]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-xs font-bold transition ${tab === k ? 'bg-brand text-white shadow' : 'text-muted hover:text-ink'}`}>
            <Ic name={i} size={13} />{l}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="mt-6 grid items-center gap-8 md:grid-cols-2">
        {tab === 'mobile' && (<>
          <div>
            <H className="text-2xl font-extrabold text-ink">ScanLinkPay sur votre téléphone</H>
            <p className="mt-2 text-sm text-muted">Payez, encaissez et ouvrez votre caisse de n'importe où. L'application Android est légère et fonctionne même quand le réseau est lent.</p>
            <StoreBadges className="mt-4" />
            <div className="mt-4 text-[10px] font-bold uppercase tracking-wider text-muted">Ou en téléchargement direct</div>
            <div className="mt-2"><DirectDownload kind="android" /></div>
            <ReleaseFacts rel={data.downloads.android} />
            <Steps items={[['Téléchargez', 'le fichier APK depuis ce site.'], ['Ouvrez-le et autorisez', "l'installation depuis cette source si Android le demande."], ['Lancez ScanLinkPay', 'et connectez-vous.']]} />
          </div>
          <div className="rounded-3xl bg-soft p-6"><PhoneWallet className="!w-[230px]" /></div>
        </>)}
        {tab === 'desktop' && (<>
          <div>
            <H className="text-2xl font-extrabold text-ink">ScanLinkPay sur Windows</H>
            <p className="mt-2 text-sm text-muted">L'application de bureau pour la caisse : impression directe sur les imprimantes de tickets, lecteur de codes-barres USB et ventes en espèces sans réseau.</p>
            <StoreBadges className="mt-4" />
            <div className="mt-4 text-[10px] font-bold uppercase tracking-wider text-muted">Ou en téléchargement direct</div>
            <div className="mt-2"><DirectDownload kind="windows" /></div>
            <ReleaseFacts rel={data.downloads.windows} />
            <Steps items={[["Téléchargez", "l'installateur (.exe)."], ['Double-cliquez dessus ;', 'si Windows avertit, « Informations complémentaires » puis « Exécuter quand même ».'], ['Ouvrez ScanLinkPay', 'depuis le menu Démarrer.']]} />
          </div>
          <div className="rounded-3xl bg-soft p-4 md:p-6"><DeskPos compact /></div>
        </>)}
        {tab === 'web' && (<>
          <div>
            <H className="text-2xl font-extrabold text-ink">ScanLinkPay dans votre navigateur</H>
            <p className="mt-2 text-sm text-muted">Rien à télécharger : ouvrez l'application web, connectez-vous, et installez-la comme une application sur n'importe quel appareil, y compris iPhone et Mac.</p>
            <a href={data.appUrl} className="btn btn-primary mt-5" rel="noopener">Ouvrir l'application web <Ic name="arrow" size={15} /></a>
            <Steps items={[['iPhone (Safari) :', 'touchez « Partager », puis « Sur l\'écran d\'accueil ».'], ['Android (Chrome) :', 'menu ⋮, puis « Installer l\'application ».'], ['Ordinateur :', "cliquez sur l'icône « Installer » dans la barre d'adresse."]]} />
          </div>
          <div className="rounded-3xl bg-soft p-6"><PhonePay className="!w-[230px]" /></div>
        </>)}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Pour qui : onglets par profil */
const WHO = {
  particulier: { label: 'Particulier', icon: 'wallet', title: 'Votre argent dans la poche', text: "En francs congolais et en dollars, avec votre numéro ScanLinkPay personnel.", items: ['Rechargez par Mobile Money (M-Pesa, Orange, Airtel, Africell).', 'Envoyez à un autre utilisateur, recevez avec un QR ou un numéro.', 'Payez en scannant un QR, par numéro ou par lien de facture.', 'Retirez vers votre Mobile Money.', 'Suivez vos dépenses dans un carnet, export PDF en mode Pro.'], mock: 'pay' },
  commercant: { label: 'Commerçant', icon: 'store', title: 'Encaissez simplement', text: 'Un QR, un lien, et vos clients paient. Vous suivez tout depuis votre téléphone.', items: ['QR de paiement statique et dynamique, demandes de paiement par lien.', 'Encaissement par carte ScanLinkPay, confirmé par le PIN du client.', 'Commission payée par vous, par le client ou partagée.', 'Règlements, remboursements et tableau de bord.', 'Caissiers invités pour votre équipe.'], mock: 'wallet' },
  entreprise: { label: 'Entreprise', icon: 'building', title: 'Gérez toutes vos stations', text: 'Caisse, stock, personnel et rapports, sur une ou plusieurs stations.', items: ['Caisse POS avec tickets, TVA et paiement mixte.', 'Stock, codes-barres, inventaire par rayon, alertes.', 'Caisse de station : clôture du jour, livre de caisse, classeurs annuels.', 'Rôles : patron, gérant, magasinier, comptable, vendeur.', 'Rapports par jour, semaine, mois, année et par vendeur.'], mock: 'pos' },
  equipe: { label: 'Équipe', icon: 'users', title: 'Chacun voit ce qui le concerne', text: "Des écrans simples, adaptés à chaque rôle, même sans réseau.", items: ['Vendeur : encaisse, suit « Mes ventes ».', 'Gérant : valide les dépenses, suit la station.', 'Magasinier : stock, inventaire, demandes d\'achat.', 'Comptable : historique, statistiques, journal.', 'Portefeuille personnel pour recevoir son salaire.'], mock: 'pos' },
} as const;

export function ForWho() {
  const keys = Object.keys(WHO) as (keyof typeof WHO)[];
  const [k, setK] = useState<keyof typeof WHO>('particulier');
  const w = WHO[k];
  return (
    <div>
      <div role="tablist" className="mx-auto mt-8 flex max-w-full justify-start gap-1 overflow-x-auto rounded-full bg-surface p-1 shadow-card md:justify-center md:w-fit">
        {keys.map((key) => (
          <button key={key} role="tab" aria-selected={k === key} onClick={() => setK(key)}
            className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full px-4 text-xs font-bold transition ${k === key ? 'bg-brand text-white' : 'text-muted hover:text-ink'}`}>
            <Ic name={WHO[key].icon} size={13} />{WHO[key].label}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="mt-10 grid items-center gap-10 md:grid-cols-2">
        <div>
          <h3 className="text-2xl font-extrabold text-ink md:text-3xl">{w.title}</h3>
          <p className="mt-2 text-sm text-muted">{w.text}</p>
          <ul className="check mt-5 space-y-2.5">{w.items.map((t) => <li key={t}>{t}</li>)}</ul>
        </div>
        <div className="rounded-[2rem] bg-gradient-to-br from-[#e7ecff] to-[#f4f6ff] p-6 dark:from-[#101a63] dark:to-[#0b1250] md:p-8">
          {w.mock === 'pay' && <PhonePay />}
          {w.mock === 'wallet' && <PhoneWallet />}
          {w.mock === 'pos' && <DeskPos compact />}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Questions fréquentes */
export interface QA { q: string; a: string }

export function Faq({ items, openFirst = true }: { items: QA[]; openFirst?: boolean }) {
  const [open, setOpen] = useState<number | null>(openFirst ? 0 : null);
  return (
    <div className="mx-auto mt-8 max-w-3xl space-y-2.5">
      {items.map((it, i) => {
        const on = open === i;
        return (
          <div key={it.q} className={`rounded-2xl border bg-surface transition ${on ? 'border-brand shadow-card' : 'border-line'}`}>
            <button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : i)} className="flex min-h-[52px] w-full items-center justify-between gap-4 px-5 py-3 text-left text-sm font-bold text-ink">
              {it.q}<Ic name={on ? 'minus' : 'plus'} size={16} className="shrink-0 text-muted" />
            </button>
            {on && <p className="px-5 pb-4 text-sm text-muted">{it.a}</p>}
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ Carte ScanLinkPay (illustration) */
export function CardShowcase() { return <CardMock />; }

/* ------------------------------------------------------------------ Pied de page : réseaux et contacts réglés dans le portail */
export function FooterLinks() {
  const { company, contacts } = useSiteData();
  const nets: [string, string][] = [['Facebook', company?.facebook], ['LinkedIn', company?.linkedin], ['X', company?.x], ['Instagram', company?.instagram], ['YouTube', company?.youtube]].filter(([, u]) => !!u) as [string, string][];
  if (!nets.length && !contacts.email && !contacts.phone && !company?.address) return null;
  return (
    <div className="mt-5 space-y-2 text-xs text-white/60">
      {contacts.phone && <div>{contacts.phone}</div>}
      {contacts.email && <div><a href={`mailto:${contacts.email}`} className="hover:text-white">{contacts.email}</a></div>}
      {company?.address && <div>{company.address}</div>}
      {nets.length > 0 && <ul className="flex flex-wrap gap-3 pt-1">{nets.map(([n, u]) => <li key={n}><a href={u} rel="noopener" className="font-semibold text-white/80 hover:text-white">{n}</a></li>)}</ul>}
    </div>
  );
}
