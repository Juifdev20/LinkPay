import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Download, Eye, Loader2, Plus, RotateCcw, Save, Trash2, Upload } from 'lucide-react';
import api from '@/lib/api';
import { useOnline } from '@/lib/network';
import { PageHeader } from '@/components/PageHeader';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';

/**
 * Section « Site web » du portail Super Admin (cahier des charges du site, §14 et maquette §15.5).
 * Tout ce que le site public affiche se règle ici, sans développeur : brouillon → aperçu → publication, retour à la
 * version précédente, journal. Aucun mot de passe, jeton ou clé secrète ne se règle dans cet écran.
 * Lecture depuis le cache (hors ligne) ; enregistrer et publier exigent le réseau.
 */

type Key = 'availability' | 'stores' | 'banner' | 'status' | 'texts' | 'company';
interface Slot { published: any; draft: any | null; version: number; published_at: string | null }
interface Overview {
  content: Record<Key, Slot>;
  releases: any[];
  faq: any[];
  messages: any[];
  history: { id: number; key: string; version: number; action: string; created_at: string }[];
  stats: { downloads_30d: Record<string, number>; new_messages: number };
}

const TABS = [['downloads', 'Téléchargements'], ['availability', 'Disponibilité'], ['texts', 'Textes et FAQ'], ['banner', 'Bandeau et état'], ['inbox', 'Boîte de réception'], ['journal', 'Journal']] as const;
type Tab = (typeof TABS)[number][0];

const KEY_LABEL: Record<string, string> = { availability: 'Disponibilité des fonctions', stores: 'Boutiques', banner: 'Bandeau d’information', status: 'État des services', texts: 'Textes du site', company: 'Réseaux et informations' };
const PROFILES = ['Particulier', 'Commerçant', 'Entreprise', 'Installation'];

const errorOf = (e: any, fallback = 'Une erreur est survenue.') => {
  const m = e?.response?.data?.message;
  if (Array.isArray(m)) return m.join(', ');
  if (m) return m;
  if (!e?.response) return "Le serveur n'a pas répondu. Vérifiez la connexion Internet puis réessayez.";
  return fallback;
};
const when = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('fr-FR', { timeZone: 'Africa/Lubumbashi', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
const localInput = (iso?: string) => (iso ? new Date(iso).toLocaleString('sv-SE', { timeZone: 'Africa/Lubumbashi' }).replace(' ', 'T').slice(0, 16) : '');
const fromLocal = (v: string) => (v ? new Date(`${v}:00+02:00`).toISOString() : undefined); // Lubumbashi = UTC+2

export default function SiteWebPage() {
  const qc = useQueryClient();
  const online = useOnline();
  const [tab, setTab] = useState<Tab>('downloads');
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [preview, setPreview] = useState<any>(null);

  const { data, isLoading, isError } = useQuery<Overview>({ queryKey: ['admin-site'], queryFn: async () => (await api.get('/admin/site')).data });
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-site'] });
  const ok = (text: string) => setNotice({ ok: true, text });
  const ko = (e: any) => setNotice({ ok: false, text: errorOf(e) });

  const openPreview = async () => { try { setPreview((await api.get('/admin/site/preview')).data); } catch (e) { ko(e); } };

  if (isLoading) return <div className="p-6"><Loader2 className="h-5 w-5 animate-spin" /></div>;
  if (isError || !data) return <div className="space-y-4"><PageHeader title="Site web" /><Card><CardContent className="p-5 text-sm text-muted-foreground">Impossible de charger les réglages du site. Vérifiez la connexion, puis réessayez.</CardContent></Card></div>;

  return (
    <div className="space-y-5 pb-10">
      <PageHeader title="Site web" />
      <p className="text-sm text-muted-foreground">Tout ce que le site public affiche se règle ici. Aucun changement de code nécessaire.</p>

      {!online && <div className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-400"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />Hors ligne : vous pouvez consulter les réglages, mais enregistrer et publier demandent une connexion.</div>}
      {notice && <div role="status" className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${notice.ok ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'border-destructive/40 bg-destructive/10 text-destructive'}`}>{notice.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}{notice.text}</div>}

      <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-border">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setNotice(null); }}
            className={`shrink-0 border-b-2 px-3 py-2 text-sm font-semibold transition ${tab === k ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}>
            {label}{k === 'inbox' && data.stats.new_messages > 0 && <Badge variant="error" className="ml-1.5">{data.stats.new_messages}</Badge>}
          </button>
        ))}
      </div>

      {tab === 'downloads' && <DownloadsTab data={data} online={online} onDone={() => { refresh(); ok('Enregistré.'); }} onError={ko} onPreview={openPreview} />}
      {tab === 'availability' && <ContentCard k="availability" slot={data.content.availability} online={online} onDone={(t) => { refresh(); ok(t); }} onError={ko} onPreview={openPreview} render={AvailabilityForm} />}
      {tab === 'texts' && (<>
        <ContentCard k="texts" slot={data.content.texts} online={online} onDone={(t) => { refresh(); ok(t); }} onError={ko} onPreview={openPreview} render={TextsForm} />
        <ContentCard k="company" slot={data.content.company} online={online} onDone={(t) => { refresh(); ok(t); }} onError={ko} onPreview={openPreview} render={CompanyForm} />
        <FaqTab faq={data.faq} online={online} onDone={() => { refresh(); ok('Enregistré.'); }} onError={ko} />
      </>)}
      {tab === 'banner' && (<>
        <ContentCard k="banner" slot={data.content.banner} online={online} onDone={(t) => { refresh(); ok(t); }} onError={ko} onPreview={openPreview} render={BannerForm} />
        <ContentCard k="status" slot={data.content.status} online={online} onDone={(t) => { refresh(); ok(t); }} onError={ko} onPreview={openPreview} render={StatusForm} />
      </>)}
      {tab === 'inbox' && <InboxTab messages={data.messages} stats={data.stats} onDone={refresh} onError={ko} />}
      {tab === 'journal' && <JournalTab history={data.history} />}

      {preview && (
        <Card><CardHeader><CardTitle className="flex items-center justify-between text-base">Aperçu : le site avec vos brouillons<Button size="sm" variant="ghost" onClick={() => setPreview(null)}>Fermer</Button></CardTitle></CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            <p>Google Play : <b>{preview.stores?.googlePlay ? 'lien actif' : 'badge « Bientôt disponible »'}</b> · Microsoft Store : <b>{preview.stores?.microsoftStore ? 'lien actif' : 'badge « Bientôt disponible »'}</b></p>
            <p>Carte bancaire : <b>{preview.availability?.card ? 'Disponible' : 'Bientôt'}</b> · Retraits automatiques : <b>{preview.availability?.autoWithdraw ? 'Disponible' : 'Bientôt'}</b> · Bureau d’échange : <b>{preview.availability?.exchange ? 'Disponible' : 'Bientôt'}</b> · Carte physique : <b>{preview.availability?.physicalCard ? 'Disponible' : 'Bientôt'}</b></p>
            <p>Bandeau : <b>{preview.banner?.message || 'aucun'}</b></p>
            <p>Services : paiements <b>{preview.services?.payments}</b>, recharges <b>{preview.services?.topups}</b>, retraits <b>{preview.services?.withdrawals}</b></p>
            <p>Android : <b>{preview.downloads?.android ? `version ${preview.downloads.android.version}` : 'aucune version publiée'}</b> · Windows : <b>{preview.downloads?.windows ? `version ${preview.downloads.windows.version}` : 'aucune version publiée'}</b></p>
          </CardContent></Card>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ un réglage : brouillon, aperçu, publication, retour arrière */
interface FormProps { value: any; set: (v: any) => void }

function ContentCard({ k, slot, online, onDone, onError, onPreview, render: Form }: {
  k: Key; slot: Slot; online: boolean; onDone: (t: string) => void; onError: (e: any) => void; onPreview: () => void; render: (p: FormProps) => JSX.Element;
}) {
  const initial = slot.draft ?? slot.published;
  const [value, setValue] = useState<any>(initial);
  const [confirmBack, setConfirmBack] = useState(false);
  useEffect(() => { setValue(slot.draft ?? slot.published); }, [slot]);
  const dirty = useMemo(() => JSON.stringify(value) !== JSON.stringify(slot.draft ?? slot.published), [value, slot]);

  const save = useMutation({ mutationFn: async () => (await api.put(`/admin/site/content/${k}`, { value })).data, onSuccess: () => onDone('Brouillon enregistré.'), onError });
  const publish = useMutation({
    mutationFn: async () => { if (dirty || !slot.draft) await api.put(`/admin/site/content/${k}`, { value }); return (await api.post(`/admin/site/content/${k}/publish`)).data; },
    onSuccess: () => onDone('Publié : le site se met à jour en quelques minutes.'), onError,
  });
  const back = useMutation({ mutationFn: async () => (await api.post(`/admin/site/content/${k}/rollback`)).data, onSuccess: () => onDone('Version précédente rétablie.'), onError });
  const busy = save.isPending || publish.isPending || back.isPending;

  return (
    <Card>
      <CardHeader><CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">
        {KEY_LABEL[k]}
        <span className="flex items-center gap-1.5 text-xs font-normal text-muted-foreground">
          {slot.draft && <Badge variant="warning">Brouillon</Badge>}Version {slot.version}{slot.published_at ? ` · publiée le ${when(slot.published_at)}` : ''}
        </span>
      </CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <Form value={value} set={setValue} />
        <div className="flex flex-wrap justify-end gap-2">
          {slot.version > 0 && <Button variant="ghost" size="sm" disabled={!online || busy} onClick={() => setConfirmBack(true)}><RotateCcw className="mr-1.5 h-4 w-4" />Version précédente</Button>}
          <Button variant="outline" size="sm" onClick={onPreview}><Eye className="mr-1.5 h-4 w-4" />Aperçu</Button>
          <Button variant="outline" size="sm" disabled={!online || busy || !dirty} onClick={() => save.mutate()}><Save className="mr-1.5 h-4 w-4" />Enregistrer en brouillon</Button>
          <Button size="sm" disabled={!online || busy || (!dirty && !slot.draft)} onClick={() => publish.mutate()}>{publish.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Upload className="mr-1.5 h-4 w-4" />}Publier</Button>
        </div>
      </CardContent>
      <ConfirmDialog open={confirmBack} onOpenChange={setConfirmBack} title="Revenir à la version précédente ?" description="La version d’avant sera de nouveau publiée sur le site. Cette action est gardée au journal." confirmLabel="Revenir" onConfirm={() => back.mutate()} />
    </Card>
  );
}

const Field = ({ label, children, hint }: { label: string; children: any; hint?: string }) => (
  <div className="space-y-1"><Label>{label}</Label>{children}{hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}</div>
);

function Toggle({ label, hint, on, onChange }: { label: string; hint?: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border py-3 last:border-0">
      <div><div className="text-sm font-semibold">{label}</div>{hint && <div className="text-xs text-muted-foreground">{hint}</div>}</div>
      <div className="flex items-center gap-2"><Badge variant={on ? 'success' : 'warning'}>{on ? 'Disponible' : 'Bientôt'}</Badge><Switch checked={on} onCheckedChange={onChange} aria-label={label} /></div>
    </div>
  );
}

function AvailabilityForm({ value, set }: FormProps) {
  const up = (k: string) => (v: boolean) => set({ ...value, [k]: v });
  return (
    <div>
      <p className="mb-2 text-xs text-muted-foreground">Le site n’annonce comme disponible que ce qui est activé ici. Le bureau d’échange suit tout seul son état réel (écran « Bureau d’échange »).</p>
      <Toggle label="Paiement par carte bancaire" hint="Visa, Mastercard, Amex, Diners" on={!!value.card} onChange={up('card')} />
      <Toggle label="Retraits Mobile Money automatiques" hint="Selon l’activation du prestataire de paiement — à n’activer qu’après un test réel" on={!!value.autoWithdraw} onChange={up('autoWithdraw')} />
      <Toggle label="Carte ScanLinkPay physique" hint="Demande et activation" on={!!value.physicalCard} onChange={up('physicalCard')} />
    </div>
  );
}

function TextsForm({ value, set }: FormProps) {
  return (
    <div className="space-y-3">
      <Field label="Texte d’accroche (page d’accueil)" hint="Laisser vide pour garder le texte de départ. 400 caractères au plus."><textarea className="min-h-[84px] w-full rounded-xl border border-input bg-card p-3 text-sm" maxLength={400} value={value.heroText || ''} onChange={(e) => set({ ...value, heroText: e.target.value })} /></Field>
      <Field label="Texte « À propos »" hint="600 caractères au plus."><textarea className="min-h-[96px] w-full rounded-xl border border-input bg-card p-3 text-sm" maxLength={600} value={value.aboutText || ''} onChange={(e) => set({ ...value, aboutText: e.target.value })} /></Field>
    </div>
  );
}

function CompanyForm({ value, set }: FormProps) {
  const f = (k: string, label: string, hint?: string) => <Field key={k} label={label} hint={hint}><Input value={value[k] || ''} onChange={(e) => set({ ...value, [k]: e.target.value })} /></Field>;
  return <div className="grid gap-3 sm:grid-cols-2">{f('address', 'Adresse')}{f('hours', 'Horaires du service client')}{f('facebook', 'Facebook', 'Lien https://')}{f('linkedin', 'LinkedIn', 'Lien https://')}{f('x', 'X', 'Lien https://')}{f('instagram', 'Instagram', 'Lien https://')}{f('youtube', 'YouTube', 'Lien https://')}</div>;
}

function BannerForm({ value, set }: FormProps) {
  return (
    <div className="space-y-3">
      <Field label="Message" hint="Affiché en haut de chaque page du site. Vide = aucun bandeau."><Input maxLength={200} value={value.message || ''} onChange={(e) => set({ ...value, message: e.target.value })} placeholder="Retraits Mobile Money momentanément ralentis." /></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Début"><Input type="datetime-local" value={localInput(value.start)} onChange={(e) => set({ ...value, start: fromLocal(e.target.value) })} /></Field>
        <Field label="Fin"><Input type="datetime-local" value={localInput(value.end)} onChange={(e) => set({ ...value, end: fromLocal(e.target.value) })} /></Field>
      </div>
      {value.message && <div className="rounded-xl bg-primary/10 p-3 text-xs"><b>Aperçu :</b> bandeau bleu en haut de chaque page du site — « {value.message} ».</div>}
    </div>
  );
}

function StatusForm({ value, set }: FormProps) {
  const rows: [string, string][] = [['payments', 'Paiements'], ['topups', 'Recharges'], ['withdrawals', 'Retraits']];
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">Page publique « État des services ».</p>
      {rows.map(([k, label]) => (
        <div key={k} className="flex items-center justify-between gap-3 border-b border-border py-2 last:border-0">
          <span className="text-sm font-semibold">{label}</span>
          <select aria-label={label} value={value[k]} onChange={(e) => set({ ...value, [k]: e.target.value })} className="h-10 rounded-lg border border-input bg-card px-3 text-sm">
            <option value="ok">Opérationnel</option><option value="degraded">Ralenti</option><option value="down">Panne</option>
          </select>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ téléchargements */
function DownloadsTab({ data, online, onDone, onError, onPreview }: { data: Overview; online: boolean; onDone: () => void; onError: (e: any) => void; onPreview: () => void }) {
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        {(['android', 'windows'] as const).map((p) => <Card key={p}><CardContent className="p-4 text-sm"><div className="text-xs text-muted-foreground">Téléchargements, 30 derniers jours</div><div className="text-2xl font-bold">{data.stats.downloads_30d[p] ?? 0}</div><div className="text-xs">{p === 'android' ? 'Android (APK)' : 'Windows (.exe)'}</div></CardContent></Card>)}
      </div>
      <ReleaseForm platform="android" title="Application Android" releases={data.releases} online={online} onDone={onDone} onError={onError} />
      <ReleaseForm platform="windows" title="Application Windows" releases={data.releases} online={online} onDone={onDone} onError={onError} />
      <ContentCard k="stores" slot={data.content.stores} online={online} onDone={() => onDone()} onError={onError} onPreview={onPreview} render={StoresForm} />
    </div>
  );
}

function StoresForm({ value, set }: FormProps) {
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">Tant qu’un lien est vide, le badge affiche « Bientôt disponible ».</p>
      <Field label="Google Play — lien de la fiche" hint="https://"><Input value={value.googlePlay || ''} onChange={(e) => set({ ...value, googlePlay: e.target.value })} /></Field>
      <Field label="Microsoft Store — lien de la fiche" hint="https://"><Input value={value.microsoftStore || ''} onChange={(e) => set({ ...value, microsoftStore: e.target.value })} /></Field>
    </div>
  );
}

function ReleaseForm({ platform, title, releases, online, onDone, onError }: { platform: 'android' | 'windows'; title: string; releases: any[]; online: boolean; onDone: () => void; onError: (e: any) => void }) {
  const mine = releases.filter((r) => r.platform === platform);
  const [f, setF] = useState({ version: '', release_date: new Date().toISOString().slice(0, 10), url: '', size_label: '', notes: '' });
  const save = useMutation({
    mutationFn: async (published: boolean) => (await api.post('/admin/site/releases', { platform, ...f, size_label: f.size_label || undefined, notes: f.notes || undefined, published })).data,
    onSuccess: () => { setF({ ...f, version: '', url: '', size_label: '', notes: '' }); onDone(); }, onError,
  });
  const toggle = useMutation({ mutationFn: async (r: any) => (await api.patch(`/admin/site/releases/${r.id}`, { published: !r.published })).data, onSuccess: onDone, onError });
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  return (
    <Card>
      <CardHeader><CardTitle className="text-base">{title}</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Version"><Input value={f.version} onChange={set('version')} placeholder="1.0.0" /></Field>
          <Field label="Date"><Input type="date" value={f.release_date} onChange={set('release_date')} /></Field>
          <div className="sm:col-span-2"><Field label="Lien du fichier (https)" hint="L’empreinte SHA-256 et la taille sont calculées automatiquement en téléchargeant le fichier."><Input value={f.url} onChange={set('url')} placeholder="https://…/ScanLinkPay.apk" /></Field></div>
          <Field label="Taille (facultatif)" hint="Calculée si vide"><Input value={f.size_label} onChange={set('size_label')} placeholder="38 Mo" /></Field>
          <Field label="Notes de mise à jour"><Input value={f.notes} onChange={set('notes')} placeholder="Première version publique." /></Field>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" size="sm" disabled={!online || save.isPending || !f.version || !f.url} onClick={() => save.mutate(false)}>Enregistrer en brouillon</Button>
          <Button size="sm" disabled={!online || save.isPending || !f.version || !f.url} onClick={() => save.mutate(true)}>{save.isPending ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Download className="mr-1.5 h-4 w-4" />}Publier cette version</Button>
        </div>
        {mine.length > 0 && (
          <div className="divide-y divide-border rounded-xl border border-border">
            {mine.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                <div><div className="font-semibold">Version {r.version} <span className="text-xs font-normal text-muted-foreground">· {r.release_date} · {r.size_label || 'taille inconnue'}</span></div>
                  <div className="max-w-[460px] truncate text-xs text-muted-foreground" title={r.sha256 || ''}>SHA-256 : {r.sha256 ? `${r.sha256.slice(0, 16)}…` : 'non calculée'}</div></div>
                <div className="flex items-center gap-2"><Badge variant={r.published ? 'success' : 'warning'}>{r.published ? 'Publiée' : 'Brouillon'}</Badge>
                  <Button size="sm" variant="outline" disabled={!online || toggle.isPending} onClick={() => toggle.mutate(r)}>{r.published ? 'Retirer' : 'Publier'}</Button></div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ FAQ */
function FaqTab({ faq, online, onDone, onError }: { faq: any[]; online: boolean; onDone: () => void; onError: (e: any) => void }) {
  const empty = { profile: PROFILES[0], question: '', answer: '', position: 0, published: true };
  const [edit, setEdit] = useState<any>(null);
  const [del, setDel] = useState<any>(null);
  const save = useMutation({
    mutationFn: async () => (edit.id ? (await api.put(`/admin/site/faq/${edit.id}`, edit)).data : (await api.post('/admin/site/faq', edit)).data),
    onSuccess: () => { setEdit(null); onDone(); }, onError,
  });
  const remove = useMutation({ mutationFn: async (id: string) => (await api.delete(`/admin/site/faq/${id}`)).data, onSuccess: onDone, onError });
  return (
    <Card>
      <CardHeader><CardTitle className="flex items-center justify-between text-base">FAQ et centre d’aide<Button size="sm" variant="outline" onClick={() => setEdit({ ...empty })}><Plus className="mr-1.5 h-4 w-4" />Ajouter</Button></CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-muted-foreground">Tant qu’aucune question n’est publiée ici, le site affiche ses questions de départ.</p>
        {edit && (
          <div className="space-y-3 rounded-xl border border-border p-3">
            <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
              <Field label="Profil"><select value={edit.profile} onChange={(e) => setEdit({ ...edit, profile: e.target.value })} className="h-11 w-full rounded-xl border border-input bg-card px-3 text-sm">{PROFILES.map((p) => <option key={p}>{p}</option>)}</select></Field>
              <Field label="Ordre"><Input type="number" min={0} value={edit.position} onChange={(e) => setEdit({ ...edit, position: Number(e.target.value) })} /></Field>
            </div>
            <Field label="Question"><Input maxLength={200} value={edit.question} onChange={(e) => setEdit({ ...edit, question: e.target.value })} /></Field>
            <Field label="Réponse"><textarea className="min-h-[84px] w-full rounded-xl border border-input bg-card p-3 text-sm" maxLength={1200} value={edit.answer} onChange={(e) => setEdit({ ...edit, answer: e.target.value })} /></Field>
            <div className="flex items-center justify-between"><label className="flex items-center gap-2 text-sm"><Switch checked={edit.published} onCheckedChange={(v) => setEdit({ ...edit, published: v })} />Publiée</label>
              <div className="flex gap-2"><Button size="sm" variant="ghost" onClick={() => setEdit(null)}>Annuler</Button><Button size="sm" disabled={!online || save.isPending} onClick={() => save.mutate()}>Enregistrer</Button></div></div>
          </div>
        )}
        {faq.length === 0 && !edit && <p className="text-sm text-muted-foreground">Aucune question enregistrée.</p>}
        <div className="divide-y divide-border">
          {faq.map((q) => (
            <div key={q.id} className="flex items-start justify-between gap-3 py-2.5">
              <button className="text-left" onClick={() => setEdit({ ...q })}><div className="text-sm font-semibold">{q.question}</div><div className="text-xs text-muted-foreground">{q.profile} · ordre {q.position} {q.published ? '' : '· masquée'}</div></button>
              <Button size="icon" variant="ghost" aria-label="Supprimer" disabled={!online} onClick={() => setDel(q)}><Trash2 className="h-4 w-4" /></Button>
            </div>
          ))}
        </div>
      </CardContent>
      <ConfirmDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} title="Supprimer cette question ?" description={del?.question} confirmLabel="Supprimer" variant="destructive" onConfirm={() => remove.mutate(del.id)} />
    </Card>
  );
}

/* ------------------------------------------------------------------ boîte de réception */
function InboxTab({ messages, stats, onDone, onError }: { messages: any[]; stats: Overview['stats']; onDone: () => void; onError: (e: any) => void }) {
  const [filter, setFilter] = useState<'all' | 'new'>('new');
  const upd = useMutation({ mutationFn: async (v: { id: string; status?: string; note?: string }) => (await api.patch(`/admin/site/messages/${v.id}`, { status: v.status, note: v.note })).data, onSuccess: onDone, onError });
  const shown = messages.filter((m) => filter === 'all' || m.status === 'new');
  const kind = (k: string) => (k === 'demo' ? 'Démonstration' : k === 'newsletter' ? 'Lettre d’information' : 'Contact');
  const exportCsv = () => {
    const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [['Date', 'Type', 'Nom', 'Contact', 'Secteur', 'Stations', 'Message', 'Statut', 'Note'], ...messages.map((m) => [m.created_at, kind(m.kind), m.name, m.reach, m.sector, m.stations, m.message, m.status === 'new' ? 'Nouveau' : 'Traité', m.note])];
    const blob = new Blob(['﻿' + rows.map((r) => r.map(esc).join(';')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'messages-du-site.csv'; a.click(); URL.revokeObjectURL(a.href);
  };
  return (
    <Card>
      <CardHeader><CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base">Messages du site ({stats.new_messages} nouveau{stats.new_messages > 1 ? 'x' : ''})
        <span className="flex gap-2"><Button size="sm" variant={filter === 'new' ? 'default' : 'outline'} onClick={() => setFilter('new')}>Nouveaux</Button><Button size="sm" variant={filter === 'all' ? 'default' : 'outline'} onClick={() => setFilter('all')}>Tous</Button><Button size="sm" variant="outline" onClick={exportCsv}><Download className="mr-1.5 h-4 w-4" />Exporter</Button></span></CardTitle></CardHeader>
      <CardContent className="space-y-3">
        {shown.length === 0 && <p className="text-sm text-muted-foreground">Aucun message.</p>}
        {shown.map((m) => (
          <div key={m.id} className="space-y-2 rounded-xl border border-border p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2"><div><b>{m.name}</b> <span className="text-muted-foreground">· {m.reach}</span></div><div className="flex items-center gap-2"><Badge variant="outline">{kind(m.kind)}</Badge><span className="text-xs text-muted-foreground">{when(m.created_at)}</span></div></div>
            {(m.sector || m.stations) && <div className="text-xs text-muted-foreground">Secteur : {m.sector || '—'} · Stations : {m.stations || '—'}</div>}
            {m.message && <p className="whitespace-pre-wrap">{m.message}</p>}
            <div className="flex items-center gap-2"><Input aria-label="Note interne" defaultValue={m.note || ''} placeholder="Note interne" onBlur={(e) => e.target.value !== (m.note || '') && upd.mutate({ id: m.id, note: e.target.value })} />
              <Button size="sm" variant={m.status === 'new' ? 'default' : 'outline'} onClick={() => upd.mutate({ id: m.id, status: m.status === 'new' ? 'handled' : 'new' })}>{m.status === 'new' ? 'Marquer traité' : 'Rouvrir'}</Button></div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function JournalTab({ history }: { history: Overview['history'] }) {
  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Journal des modifications</CardTitle></CardHeader>
      <CardContent>
        {history.length === 0 && <p className="text-sm text-muted-foreground">Aucune publication pour l’instant.</p>}
        <div className="divide-y divide-border text-sm">
          {history.map((h) => <div key={h.id} className="flex items-center justify-between gap-3 py-2"><span>{KEY_LABEL[h.key] || h.key} · version {h.version}</span><span className="flex items-center gap-2 text-xs text-muted-foreground"><Badge variant={h.action === 'rollback' ? 'warning' : 'success'}>{h.action === 'rollback' ? 'Retour arrière' : 'Publié'}</Badge>{when(h.created_at)}</span></div>)}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Le détail (qui, ancienne et nouvelle valeur) est dans le journal d’audit de la plateforme.</p>
      </CardContent>
    </Card>
  );
}
