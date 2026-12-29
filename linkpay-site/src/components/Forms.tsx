import { useEffect, useMemo, useState } from 'react';
import { Ic } from './Ic';
import { Faq } from './Islands';
import { API_URL, FALLBACK, type ServiceState } from '../lib/site-data';
import { useSiteData } from '../lib/use-site-data';
import { FAQ_BY_PROFILE } from '../lib/content';

const money = (cents: number, cur: 'USD' | 'CDF') =>
  cur === 'USD'
    ? `${(cents / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`
    : `${Math.round(cents / 100).toLocaleString('fr-FR')} FC`;

/* ------------------------------------------------------------------ Formules de la page Tarifs */
export function PricingPlans() {
  const { pricing } = useSiteData();
  const price = `${pricing.enterpriseMonthly.toLocaleString('fr-FR')} ${pricing.enterpriseCurrency === 'USD' ? '$' : 'FC'}`;
  const pct = String(pricing.merchantPercent).replace('.', ',') + ' %';
  const li = (t: string) => <li key={t} className="flex items-start gap-2 text-[13px]"><Ic name="check" size={15} className="mt-0.5 shrink-0 text-emerald-500" />{t}</li>;
  return (
    <div className="mx-auto grid max-w-5xl gap-5 lg:grid-cols-3">
      <div className="card flex flex-col !p-7">
        <div className="text-sm font-bold">Particulier</div><div className="text-xs text-muted">Pour votre argent de tous les jours</div>
        <div className="mt-5 text-5xl font-extrabold">Gratuit</div>
        <ul className="mt-6 space-y-2.5 text-muted">{['Compte en CDF et en USD', 'Recharger par Mobile Money', 'Envoyer, recevoir, payer par QR', 'Frais affichés avant chaque retrait'].map(li)}</ul>
        <a href={`${FALLBACK.appUrl}/register`} className="btn btn-outline mt-auto w-full" style={{ marginTop: '2rem' }}>Créer un compte</a>
      </div>
      <div className="relative flex flex-col rounded-2xl bg-brand-gradient p-7 text-white shadow-pop lg:-my-3">
        <span className="absolute -top-3 left-6 rounded-full bg-sky px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-navy">Le plus choisi</span>
        <div className="text-sm font-bold">Commerçant</div><div className="text-xs text-white/70">Encaissez par QR et par lien</div>
        <div className="mt-5 text-5xl font-extrabold">{pct}<span className="ml-1.5 text-xs font-medium text-white/70">par encaissement</span></div>
        <ul className="mt-6 space-y-2.5 text-white/85">
          {[...(pricing.merchantMin > 0 || pricing.merchantMax > 0 ? [`${pricing.merchantMin > 0 ? `Minimum ${String(pricing.merchantMin).replace('.', ',')} $` : ''}${pricing.merchantMin > 0 && pricing.merchantMax > 0 ? ' · ' : ''}${pricing.merchantMax > 0 ? `maximum ${pricing.merchantMax} $` : ''}`] : []), 'Commission payée par vous, par le client ou partagée', 'Règlements et remboursements', 'Équipe de caissiers invités'].map((t) => <li key={t} className="flex items-start gap-2 text-[13px]"><Ic name="check" size={15} className="mt-0.5 shrink-0 text-sky" />{t}</li>)}
        </ul>
        <a href={`${FALLBACK.appUrl}/register`} className="btn btn-white mt-8 w-full">Ouvrir un compte commerçant</a>
      </div>
      <div className="card flex flex-col !p-7">
        <div className="text-sm font-bold">Entreprise</div><div className="text-xs text-muted">Caisse, stock, équipe, rapports</div>
        <div className="mt-5 text-5xl font-extrabold">{price}<span className="ml-1 text-xs font-medium text-muted">/ mois</span></div>
        <ul className="mt-6 space-y-2.5 text-muted">{['Un seul abonnement, tout inclus', 'Plusieurs stations et rôles', `Essai gratuit de ${pricing.trialDays} jours`, 'Payé depuis le portefeuille'].map(li)}</ul>
        <a href="/contact?sujet=demo" className="btn btn-primary mt-auto w-full" style={{ marginTop: '2rem' }}>Demander une démonstration</a>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Simulateur de frais (CDC §8, §15.4) */
type Who = 'merchant' | 'customer' | 'shared';
interface Quote { fee: number; payer: number; merchant: number; label: string; estimate: boolean }

export function FeesSimulator() {
  const { pricing } = useSiteData();
  const [amount, setAmount] = useState('100');
  const [cur, setCur] = useState<'USD' | 'CDF'>('USD');
  const [who, setWho] = useState<Who>('merchant');
  const [remote, setRemote] = useState<{ fee: number; payer: number; merchant: number } | null>(null);

  const cents = Math.round((Number(amount.replace(',', '.')) || 0) * 100);

  // Le calcul vient du serveur (règles de commission actives). Sans réponse : estimation à partir des valeurs de secours.
  useEffect(() => {
    setRemote(null);
    if (!API_URL || cents < 100) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const model = who === 'merchant' ? 'MERCHANT_PAID' : who === 'customer' ? 'CUSTOMER_PAID' : 'SHARED';
        const q = new URLSearchParams({ amount_cents: String(cents), currency: cur, commission_model: model });
        const res = await fetch(`${API_URL}/site/fees-preview?${q}`, { signal: ctrl.signal });
        if (!res.ok) return;
        const j = await res.json();
        const fee = Number(j?.fee_cents), payer = Number(j?.total_cents), merchant = Number(j?.net_cents);
        if ([fee, payer, merchant].every(Number.isFinite) && j?.rule_found !== false) setRemote({ fee, payer, merchant });
      } catch { /* pas de réseau : estimation */ }
    }, 350);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [cents, cur, who]);

  const quote: Quote | null = useMemo(() => {
    if (cents < 100) return null;
    if (remote) return { fee: remote.fee, payer: remote.payer, merchant: remote.merchant, estimate: false, label: `${String(pricing.merchantPercent).replace('.', ',')} %` };
    let fee = Math.round((cents * pricing.merchantPercent) / 100);
    const estimate = true;
    if (cur === 'USD') {
      if (pricing.merchantMin > 0) fee = Math.max(fee, Math.round(pricing.merchantMin * 100));
      if (pricing.merchantMax > 0) fee = Math.min(fee, Math.round(pricing.merchantMax * 100));
    }
    const merchantFee = who === 'merchant' ? fee : who === 'shared' ? Math.floor(fee / 2) : 0;
    const customerFee = fee - merchantFee;
    return { fee, payer: cents + customerFee, merchant: cents - merchantFee, estimate, label: `${String(pricing.merchantPercent).replace('.', ',')} %` };
  }, [cents, cur, who, remote, pricing]);

  const seg = (on: boolean) => `min-h-[42px] flex-1 rounded-xl px-3 text-xs font-bold transition ${on ? 'bg-surface text-ink shadow' : 'text-muted'}`;
  return (
    <div className="mx-auto grid max-w-4xl overflow-hidden rounded-3xl border border-line bg-surface shadow-card md:grid-cols-2">
      <div className="p-6 md:p-8">
        <h2 className="text-lg font-extrabold">Simulateur de frais</h2>
        <p className="mt-1 text-xs text-muted">Calculez les frais et ce que le commerçant reçoit.</p>
        <label className="mt-5 block text-[11px] font-bold text-muted" htmlFor="sim-amount">Montant</label>
        <div className="mt-1 flex items-center rounded-xl border border-line bg-soft px-4">
          <input id="sim-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ''))} className="min-h-[46px] w-full bg-transparent text-sm font-semibold outline-none" />
          <span className="text-xs font-bold text-muted">{cur}</span>
        </div>
        <div className="mt-4 text-[11px] font-bold text-muted">Devise</div>
        <div className="mt-1 flex rounded-2xl bg-soft p-1">{(['USD', 'CDF'] as const).map((c) => <button key={c} type="button" onClick={() => setCur(c)} className={seg(cur === c)}>{c}</button>)}</div>
        <div className="mt-4 text-[11px] font-bold text-muted">Qui paie la commission ?</div>
        <div className="mt-1 flex rounded-2xl bg-soft p-1">{([['merchant', 'Commerçant'], ['customer', 'Client'], ['shared', 'Partagée']] as const).map(([k, l]) => <button key={k} type="button" onClick={() => setWho(k)} className={seg(who === k)}>{l}</button>)}</div>
      </div>
      <div className="bg-brand-gradient p-6 text-white md:p-8" aria-live="polite">
        <div className="text-[11px] text-white/70">Résultat</div>
        {quote ? (<>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between border-b border-white/15 pb-3"><dt className="text-white/80">Montant de la vente</dt><dd className="font-bold">{money(cents, cur)}</dd></div>
            <div className="flex justify-between border-b border-white/15 pb-3"><dt className="text-white/80">Commission ScanLinkPay</dt><dd className="font-bold">{money(quote.fee, cur)}</dd></div>
            {who !== 'merchant' && <div className="flex justify-between border-b border-white/15 pb-3"><dt className="text-white/80">Le client paie</dt><dd className="font-bold">{money(quote.payer, cur)}</dd></div>}
            <div className="flex items-end justify-between pt-1"><dt className="text-base font-extrabold">Le commerçant reçoit</dt><dd className="text-2xl font-extrabold">{money(quote.merchant, cur)}</dd></div>
          </dl>
          <p className="mt-5 text-[11px] text-white/65">{quote.estimate ? 'Estimation indicative : le montant exact est calculé par le serveur à partir des règles de commission actives et affiché avant chaque paiement.' : 'Calcul fait par le serveur à partir des règles de commission actives.'}</p>
        </>) : <p className="mt-6 text-sm text-white/80">Saisissez un montant d'au moins 1 pour voir le détail.</p>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ État des services (CDC §4, §8) */
const STATE: Record<ServiceState, [string, string, string]> = {
  ok: ['Opérationnel', 'bg-emerald-100 text-emerald-700', 'check'],
  degraded: ['Ralenti', 'bg-amber-100 text-amber-800', 'warning'],
  down: ['Panne', 'bg-red-100 text-red-700', 'warning'],
};

export function ServiceStatus() {
  const { services, banner } = useSiteData();
  const rows: [string, string, ServiceState, string][] = [
    ['Paiements', 'qr', services.payments, 'Paiements par QR, par numéro et par lien.'],
    ['Recharges', 'smartphone', services.topups, 'Recharge du portefeuille par Mobile Money.'],
    ['Retraits', 'out', services.withdrawals, 'Retraits vers Mobile Money et vers les banques.'],
  ];
  return (
    <div className="mx-auto max-w-2xl">
      {banner?.message && <div className="mb-5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"><b>Information :</b> {banner.message}</div>}
      <ul className="space-y-3">
        {rows.map(([name, icon, st, d]) => {
          const [label, cls, ic] = STATE[st];
          return (
            <li key={name} className="card flex items-center gap-4 !p-4">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-soft text-brand dark:text-sky"><Ic name={icon} size={18} /></span>
              <div className="flex-1"><div className="text-sm font-bold">{name}</div><div className="text-xs text-muted">{d}</div></div>
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${cls}`}><Ic name={ic} size={12} />{label}</span>
            </li>
          );
        })}
      </ul>
      <p className="mt-5 text-center text-xs text-muted">Cette page se met à jour automatiquement. En cas de doute, contactez-nous.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ Aide : FAQ par profil avec recherche */
export function HelpCenter() {
  const [q, setQ] = useState('');
  const [profile, setProfile] = useState('Tous');
  const [remoteFaq, setRemoteFaq] = useState<typeof FAQ_BY_PROFILE | null>(null);
  useEffect(() => {
    if (!API_URL) return;
    fetch(`${API_URL}/site/faq`).then((r) => (r.ok ? r.json() : null)).then((j) => { if (Array.isArray(j) && j.length) setRemoteFaq(j); }).catch(() => {});
  }, []);
  const source = remoteFaq ?? FAQ_BY_PROFILE;
  const profiles = ['Tous', ...(remoteFaq ?? FAQ_BY_PROFILE).map((p) => p.profile)];
  const items = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return source.filter((p) => profile === 'Tous' || p.profile === profile).flatMap((p) => p.items.map((i) => ({ ...i, q: i.q }))).filter((i) => !needle || (i.q + ' ' + i.a).toLowerCase().includes(needle));
  }, [q, profile, source]);
  return (
    <div>
      <div className="mx-auto max-w-xl">
        <label htmlFor="help-q" className="sr-only">Rechercher dans l'aide</label>
        <input id="help-q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher une question…" className="min-h-[48px] w-full rounded-full border border-line bg-surface px-5 text-sm outline-none focus:border-brand" />
      </div>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {profiles.map((p) => <button key={p} type="button" onClick={() => setProfile(p)} className={`min-h-[38px] rounded-full px-4 text-xs font-bold transition ${profile === p ? 'bg-brand text-white' : 'bg-soft text-muted hover:text-ink'}`}>{p}</button>)}
      </div>
      {items.length ? <Faq key={q + profile} items={items} openFirst={false} /> : <p className="mt-10 text-center text-sm text-muted">Aucune question ne correspond. Écrivez-nous depuis la page Contact.</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ Contact et demande de démonstration */
const QUEUE_KEY = 'slp-contact-queue';
interface Msg { kind: 'contact' | 'demo'; name: string; reach: string; sector?: string; stations?: string; message: string; website?: string }

async function sendMsg(m: Msg): Promise<boolean> {
  if (!API_URL) return false;
  try {
    const res = await fetch(`${API_URL}/site/contact`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(m) });
    return res.ok;
  } catch { return false; }
}

export function ContactForm({ initialKind = 'contact' }: { initialKind?: 'contact' | 'demo' }) {
  const { contacts } = useSiteData();
  const [kind, setKind] = useState<'contact' | 'demo'>(initialKind);
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'queued' | 'error'>('idle');
  const [err, setErr] = useState('');

  useEffect(() => {
    const q = new URLSearchParams(location.search).get('sujet');
    if (q === 'demo') setKind('demo');
    // Message gardé sur l'appareil faute de réseau : renvoyé dès que la connexion revient.
    const flush = async () => {
      try {
        const list: Msg[] = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
        if (!list.length) return;
        const rest: Msg[] = [];
        for (const m of list) if (!(await sendMsg(m))) rest.push(m);
        localStorage.setItem(QUEUE_KEY, JSON.stringify(rest));
      } catch { /* sans importance */ }
    };
    flush();
    window.addEventListener('online', flush);
    return () => window.removeEventListener('online', flush);
  }, []);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const m: Msg = { kind, name: String(f.get('name') || '').trim(), reach: String(f.get('reach') || '').trim(), sector: String(f.get('sector') || ''), stations: String(f.get('stations') || ''), message: String(f.get('message') || '').trim(), website: String(f.get('website') || '') };
    if (m.website) return; // piège à robots : champ invisible rempli
    if (m.name.length < 2) return setErr('Indiquez votre nom.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.reach) && m.reach.replace(/\D/g, '').length < 8) return setErr('Indiquez un e-mail ou un numéro de téléphone valide.');
    if (m.message.length < 5) return setErr('Écrivez votre message.');
    setErr(''); setState('sending');
    if (await sendMsg(m)) { setState('sent'); (e.target as HTMLFormElement).reset(); return; }
    try {
      const list = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]'); list.push(m); localStorage.setItem(QUEUE_KEY, JSON.stringify(list));
      setState(API_URL ? 'queued' : 'error');
    } catch { setState('error'); }
  };

  const field = 'mt-1 min-h-[46px] w-full rounded-xl border border-line bg-soft px-4 text-sm outline-none focus:border-brand';
  return (
    <div className="mx-auto grid max-w-5xl gap-8 lg:grid-cols-[1.4fr_1fr]">
      <form onSubmit={submit} className="card !p-6 md:!p-8" noValidate>
        <div role="tablist" className="inline-flex rounded-full bg-soft p-1">
          {([['contact', 'Nous contacter'], ['demo', 'Demander une démonstration']] as const).map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={kind === k} onClick={() => setKind(k)} className={`min-h-[38px] rounded-full px-4 text-xs font-bold ${kind === k ? 'bg-brand text-white' : 'text-muted'}`}>{l}</button>)}
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div><label className="text-[11px] font-bold text-muted" htmlFor="c-name">Nom</label><input id="c-name" name="name" autoComplete="name" className={field} /></div>
          <div><label className="text-[11px] font-bold text-muted" htmlFor="c-reach">E-mail ou téléphone</label><input id="c-reach" name="reach" autoComplete="email" className={field} /></div>
        </div>
        {kind === 'demo' && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div><label className="text-[11px] font-bold text-muted" htmlFor="c-sector">Secteur</label><select id="c-sector" name="sector" className={field}><option>Supermarché et alimentation</option><option>Électronique</option><option>Autre</option></select></div>
            <div><label className="text-[11px] font-bold text-muted" htmlFor="c-st">Nombre de stations</label><input id="c-st" name="stations" inputMode="numeric" className={field} /></div>
          </div>
        )}
        <label className="mt-4 block text-[11px] font-bold text-muted" htmlFor="c-msg">Message</label>
        <textarea id="c-msg" name="message" rows={5} className={`${field} py-3`} />
        <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />
        {err && <p role="alert" className="mt-3 text-xs font-semibold text-red-600 dark:text-red-400">{err}</p>}
        <button type="submit" disabled={state === 'sending'} className="btn btn-primary mt-5 w-full sm:w-auto">{state === 'sending' ? 'Envoi…' : 'Envoyer'}</button>
        {state === 'sent' && <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">Merci, votre message est envoyé. Nous répondons sous 24 h ouvrées.</p>}
        {state === 'queued' && <p role="status" className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Pas de réseau : votre message est gardé sur cet appareil et partira dès que la connexion revient.</p>}
        {state === 'error' && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">Le formulaire n’est pas encore connecté. {contacts.email ? <>Écrivez-nous à <a className="underline" href={`mailto:${contacts.email}`}>{contacts.email}</a>.</> : 'Merci de réessayer bientôt.'}</p>}
      </form>
      <aside className="space-y-4">
        <div className="card !p-5"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-soft text-brand dark:text-sky"><Ic name="phone" size={17} /></span><div><div className="text-xs font-bold">Service client</div><div className="text-xs text-muted">{contacts.phone || 'Numéro communiqué très bientôt'}</div></div></div></div>
        <div className="card !p-5"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-soft text-brand dark:text-sky"><Ic name="mail" size={17} /></span><div><div className="text-xs font-bold">E-mail</div><div className="text-xs text-muted">{contacts.email || 'Adresse communiquée très bientôt'}</div></div></div></div>
        {contacts.whatsapp && <div className="card !p-5 text-xs"><b>WhatsApp</b><div className="text-muted">{contacts.whatsapp}</div></div>}
        <p className="px-1 text-xs text-muted">Réponse sous 24 h ouvrées.</p>
      </aside>
    </div>
  );
}
