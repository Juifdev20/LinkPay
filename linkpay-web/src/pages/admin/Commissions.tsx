import { EmptyState } from '@/components/EmptyState';
import { AlertTriangle, CheckCircle2, Info, Percent, Plus, Power, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { amountToCents, cleanAmount, showAmount } from '@/lib/amount';
import { formatCurrency } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/PageHeader';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { CurrencySelector } from '@/components/CurrencySelector';
import { Loader2 } from 'lucide-react';

type Currency = 'CDF' | 'USD';
const CURRENCY_LIST: Currency[] = ['CDF', 'USD'];
const CURRENCY_NAME: Record<Currency, string> = { CDF: 'francs congolais (CDF)', USD: 'dollars (USD)' };

interface Rule {
  id: string;
  name: string;
  percent: string;
  fixed_cents: number | null;
  min_cents: number | null;
  max_cents: number | null;
  applies_to: string;
  currency: Currency;
  is_active: boolean;
  created_at?: string;
}

const emptyForm = { name: '', percent: '', fixed: '', min: '', max: '', currency: 'CDF' as Currency };

const money = (cents: number, cur: Currency) => formatCurrency(cents, cur).replace(/,00(?=\s)/, '');
const errorOf = (err: any, fallback: string) => {
  const m = err?.response?.data?.message;
  if (Array.isArray(m)) return m.join(', ');
  if (m) return m;
  if (!err?.response) return "Le serveur n'a pas répondu. Vérifiez la connexion Internet puis réessayez.";
  return fallback;
};

/** "2,5" -> 2.5. NaN when it is not a number. */
const parsePercent = (text: string) => Number(text.trim().replace(',', '.'));
const showPercent = (fraction: number) => `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(fraction * 100)} %`;

/** The commission of a payment, computed exactly as the server does (percentage, then fixed fee, then min / max). */
function commissionOf(amountCents: number, r: { percent: number; fixed_cents: number; min_cents: number | null; max_cents: number | null }) {
  let c = Math.floor(amountCents * r.percent) + r.fixed_cents;
  if (r.min_cents !== null && c < r.min_cents) c = r.min_cents;
  if (r.max_cents !== null && c > r.max_cents) c = r.max_cents;
  return c;
}

const EXAMPLE_CENTS: Record<Currency, number> = { CDF: 10_000_000, USD: 10_000 }; // 100 000 CDF, 100 USD

/** A rule in plain words: « 2,5 % du montant, au moins 500 CDF, au plus 50 000 CDF ». */
function describe(r: Rule) {
  const parts: string[] = [];
  const p = parseFloat(r.percent);
  if (p > 0) parts.push(`${showPercent(p)} du montant`);
  if (r.fixed_cents) parts.push(`${p > 0 ? '+ ' : ''}${money(r.fixed_cents, r.currency)} de frais fixes`);
  if (r.min_cents !== null && r.min_cents !== undefined) parts.push(`au moins ${money(r.min_cents, r.currency)}`);
  if (r.max_cents !== null && r.max_cents !== undefined) parts.push(`au plus ${money(r.max_cents, r.currency)}`);
  return parts.join(', ');
}

function exampleOf(r: Rule) {
  const amount = EXAMPLE_CENTS[r.currency];
  const fee = commissionOf(amount, { percent: parseFloat(r.percent), fixed_cents: r.fixed_cents || 0, min_cents: r.min_cents, max_cents: r.max_cents });
  return `Sur un paiement de ${money(amount, r.currency)}, la commission est de ${money(fee, r.currency)}.`;
}

export default function AdminCommissionsPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState('');
  const [pageError, setPageError] = useState('');
  const [toggle, setToggle] = useState<{ rule: Rule; mode: 'activate' | 'deactivate' } | null>(null);
  const [workingId, setWorkingId] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery<Rule[]>({
    queryKey: ['commission-rules'],
    queryFn: async () => {
      const { data } = await api.get('/commissions/rules');
      return data;
    },
  });
  const rules = data ?? [];
  const activeOf = (c: Currency) => rules.find((r) => r.currency === c && r.is_active && r.applies_to === 'all');

  // What the form holds, turned into what the server expects (percentage as a decimal, amounts in cents).
  const percentNumber = parsePercent(form.percent);
  const percentOk = form.percent.trim() !== '' && Number.isFinite(percentNumber) && percentNumber >= 0 && percentNumber <= 50;
  const fixedCents = form.fixed ? amountToCents(form.fixed) : 0;
  const minCents = form.min ? amountToCents(form.min) : null;
  const maxCents = form.max ? amountToCents(form.max) : null;
  const minMaxOk = minCents === null || maxCents === null || minCents <= maxCents;
  const hasSomething = (percentOk && percentNumber > 0) || fixedCents > 0;
  const problem = useMemo(() => {
    if (!form.name.trim()) return 'Donnez un nom à la règle.';
    if (form.percent.trim() === '') return 'Indiquez le pourcentage (exemple : 2,5).';
    if (!percentOk) return 'Le pourcentage doit être un nombre entre 0 et 50 (exemple : 2,5).';
    if (!minMaxOk) return 'Le minimum ne peut pas dépasser le maximum.';
    if (!hasSomething) return 'Indiquez un pourcentage ou des frais fixes, sinon la règle ne rapporte rien.';
    return '';
  }, [form.name, form.percent, percentOk, minMaxOk, hasSomething]);

  const preview = useMemo(() => {
    if (problem) return null;
    const amount = EXAMPLE_CENTS[form.currency];
    const fee = commissionOf(amount, { percent: Math.round(percentNumber * 100) / 10000, fixed_cents: fixedCents, min_cents: minCents, max_cents: maxCents });
    return `Exemple : sur un paiement de ${money(amount, form.currency)}, la commission sera de ${money(fee, form.currency)}.`;
  }, [problem, form.currency, percentNumber, fixedCents, minCents, maxCents]);

  const createMutation = useMutation({
    mutationFn: async () => {
      await api.post('/commissions/rules', {
        name: form.name.trim(),
        percent: (Math.round(percentNumber * 100) / 10000).toFixed(4),
        fixed_cents: fixedCents || undefined,
        min_cents: minCents ?? undefined,
        max_cents: maxCents ?? undefined,
        applies_to: 'all',
        currency: form.currency,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['commission-rules'] });
      setForm(emptyForm);
      setFormError('');
      setShowForm(false);
    },
    onError: (err: any) => setFormError(errorOf(err, "La règle n'a pas pu être créée. Réessayez ou contactez le support.")),
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ rule, mode }: { rule: Rule; mode: 'activate' | 'deactivate' }) => {
      await api.put(`/commissions/rules/${rule.id}/${mode}`);
    },
    onMutate: ({ rule }) => { setPageError(''); setWorkingId(rule.id); },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['commission-rules'] }),
    onError: (err: any, { mode }) => setPageError(errorOf(err, mode === 'activate' ? "La règle n'a pas pu être activée." : "La règle n'a pas pu être désactivée.")),
    onSettled: () => setWorkingId(null),
  });

  const openForm = (currency?: Currency) => {
    setForm({ ...emptyForm, currency: currency ?? 'CDF' });
    setFormError('');
    setShowForm(true);
  };

  const confirmText = () => {
    if (!toggle) return { title: '', description: '' };
    const { rule, mode } = toggle;
    if (mode === 'deactivate') {
      return {
        title: `Désactiver « ${rule.name} » ?`,
        description: `Il n'y aura plus aucune règle en ${rule.currency}, donc plus aucune commission prélevée sur les paiements en ${rule.currency}, jusqu'à ce que vous activiez ou créiez une règle.`,
      };
    }
    const current = activeOf(rule.currency);
    return {
      title: `Activer « ${rule.name} » ?`,
      description: current && current.id !== rule.id
        ? `Elle remplace la règle en vigueur en ${rule.currency} (« ${current.name} »), qui sera désactivée. Les nouveaux paiements utiliseront cette règle.`
        : `Les nouveaux paiements en ${rule.currency} utiliseront cette règle.`,
    };
  };
  const texts = confirmText();

  return (
    <div className="p-6 pb-28 md:pb-6 space-y-6 max-w-6xl mx-auto">
      <PageHeader title="Règles de commission" action={{ label: 'Nouvelle règle', icon: Plus, onClick: () => openForm() }} />

      <Card>
        <CardContent className="flex gap-3 p-4 text-sm text-muted-foreground">
          <Info className="mt-0.5 h-5 w-5 flex-shrink-0 text-primary" />
          <div className="space-y-1">
            <p><b className="text-foreground">Comment ça marche ?</b> ScanLinkPay garde une commission sur chaque paiement reçu par un commerçant.</p>
            <p>La commission = un <b className="text-foreground">pourcentage</b> du montant, plus éventuellement des <b className="text-foreground">frais fixes</b>, toujours entre un <b className="text-foreground">minimum</b> et un <b className="text-foreground">maximum</b> si vous en indiquez.</p>
            <p>Il y a <b className="text-foreground">une seule règle en vigueur par devise</b> (CDF et USD sont séparés). Créer une nouvelle règle remplace celle qui est en vigueur ; les anciennes règles restent dans la liste et peuvent être réactivées.</p>
          </div>
        </CardContent>
      </Card>

      {pageError && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" /> <span>{pageError}</span>
        </div>
      )}

      {isError && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertTriangle className="h-4 w-4 flex-shrink-0" /> <span>Les règles n'ont pas pu être chargées.</span>
          <Button size="sm" variant="outline" onClick={() => refetch()}>Réessayer</Button>
        </div>
      )}

      {isLoading ? (
        <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : (
        CURRENCY_LIST.map((currency) => {
          const active = activeOf(currency);
          const list = rules
            .filter((r) => r.currency === currency)
            .sort((a, b) => Number(b.is_active) - Number(a.is_active));
          return (
            <Card key={currency}>
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-bold">Paiements en {CURRENCY_NAME[currency]}</CardTitle>
                {active ? (
                  <div className="mt-2 flex items-start gap-2 rounded-xl bg-success/10 p-3 text-sm">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-success" />
                    <div>
                      <p className="font-semibold text-foreground">En vigueur : {active.name}</p>
                      <p className="text-muted-foreground">{describe(active)}. {exampleOf(active)}</p>
                    </div>
                  </div>
                ) : (
                  <div role="alert" className="mt-2 flex flex-wrap items-center gap-3 rounded-xl bg-warning/10 p-3 text-sm">
                    <AlertTriangle className="h-4 w-4 flex-shrink-0 text-warning" />
                    <p className="flex-1 min-w-[12rem] text-foreground"><b>Aucune règle en vigueur en {currency}.</b> Aucune commission n'est prélevée sur les paiements en {currency}.</p>
                    <Button size="sm" onClick={() => openForm(currency)}><Plus className="mr-1 h-4 w-4" />Créer une règle</Button>
                  </div>
                )}
              </CardHeader>
              <CardContent>
                {list.length ? (
                  <div>
                    {list.map((r) => (
                      <div key={r.id} className="flex flex-col gap-2 border-b border-border py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-foreground sm:truncate">{r.name}</p>
                          <p className="text-xs text-muted-foreground">{describe(r) || 'Aucune commission'}</p>
                          {r.applies_to !== 'all' && <p className="text-xs text-muted-foreground">Cas particulier : {r.applies_to}</p>}
                        </div>
                        <div className="flex flex-shrink-0 items-center justify-between gap-2 sm:justify-end">
                          <Badge variant={r.is_active ? 'success' : 'secondary'}>{r.is_active ? 'En vigueur' : 'Désactivée'}</Badge>
                          <Button
                            size="sm"
                            variant={r.is_active ? 'outline' : 'default'}
                            disabled={toggleMutation.isPending}
                            onClick={() => setToggle({ rule: r, mode: r.is_active ? 'deactivate' : 'activate' })}
                          >
                            {workingId === r.id ? <Loader2 className="h-4 w-4 animate-spin" /> : r.is_active ? <><Power className="mr-1 h-4 w-4" />Désactiver</> : <><RotateCcw className="mr-1 h-4 w-4" />Activer</>}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState icon={Percent} title={`Aucune règle en ${currency}`} text="Créez une règle pour que ScanLinkPay prélève une commission sur ces paiements." />
                )}
              </CardContent>
            </Card>
          );
        })
      )}

      <ConfirmDialog
        open={!!toggle}
        onOpenChange={(open) => { if (!open) setToggle(null); }}
        title={texts.title}
        description={texts.description}
        confirmLabel={toggle?.mode === 'activate' ? 'Activer' : 'Désactiver'}
        variant={toggle?.mode === 'deactivate' ? 'destructive' : 'default'}
        onConfirm={() => toggle && toggleMutation.mutate(toggle)}
      />

      <Dialog open={showForm} onOpenChange={(open) => { setShowForm(open); if (!open) setFormError(''); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Nouvelle règle de commission</DialogTitle>
            <DialogDescription>
              La nouvelle règle entre en vigueur tout de suite et remplace celle en vigueur en {form.currency}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Pour quelle devise ?</Label>
              <CurrencySelector value={form.currency} onChange={(c) => setForm({ ...form, currency: c })} />
              {activeOf(form.currency) && (
                <p className="text-xs text-muted-foreground">En vigueur actuellement : {activeOf(form.currency)!.name} ({describe(activeOf(form.currency)!)}).</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="rule_name">Nom de la règle</Label>
              <Input id="rule_name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={`Commission standard ${form.currency}`} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="rule_percent">Pourcentage prélevé</Label>
              <div className="flex items-center gap-2">
                <Input
                  id="rule_percent"
                  inputMode="decimal"
                  value={form.percent}
                  onChange={(e) => setForm({ ...form, percent: e.target.value.replace(/[^\d.,]/g, '').slice(0, 6) })}
                  placeholder="2,5"
                  className="max-w-[8rem]"
                />
                <span className="text-sm font-semibold">%</span>
              </div>
              <p className="text-xs text-muted-foreground">Tapez 2,5 pour 2,5 % du montant payé.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="rule_fixed">Frais fixes <span className="font-normal text-muted-foreground">(facultatif)</span></Label>
              <div className="flex items-center gap-2">
                <Input id="rule_fixed" inputMode="decimal" value={showAmount(form.fixed)} onChange={(e) => setForm({ ...form, fixed: cleanAmount(e.target.value, true) })} placeholder="0" className="max-w-[10rem]" />
                <span className="text-sm font-semibold">{form.currency === 'USD' ? '$US' : 'CDF'}</span>
              </div>
              <p className="text-xs text-muted-foreground">Un montant ajouté à chaque paiement, en plus du pourcentage.</p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="rule_min">Commission minimum <span className="font-normal text-muted-foreground">(facultatif)</span></Label>
                <div className="flex items-center gap-2">
                  <Input id="rule_min" inputMode="decimal" value={showAmount(form.min)} onChange={(e) => setForm({ ...form, min: cleanAmount(e.target.value, true) })} />
                  <span className="text-sm font-semibold">{form.currency === 'USD' ? '$US' : 'CDF'}</span>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="rule_max">Commission maximum <span className="font-normal text-muted-foreground">(facultatif)</span></Label>
                <div className="flex items-center gap-2">
                  <Input id="rule_max" inputMode="decimal" value={showAmount(form.max)} onChange={(e) => setForm({ ...form, max: cleanAmount(e.target.value, true) })} />
                  <span className="text-sm font-semibold">{form.currency === 'USD' ? '$US' : 'CDF'}</span>
                </div>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">Le minimum et le maximum limitent la commission d'un seul paiement, quel que soit son montant.</p>

            {preview && <p className="rounded-xl bg-primary/5 p-3 text-sm text-foreground">{preview}</p>}
            {formError && (
              <div role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" /> <span>{formError}</span>
              </div>
            )}
            {!formError && problem && (form.name || form.percent) && <p className="text-xs text-destructive">{problem}</p>}
          </div>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setShowForm(false)}>Annuler</Button>
            <Button disabled={!!problem || createMutation.isPending} onClick={() => { setFormError(''); createMutation.mutate(); }}>
              {createMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Créer et activer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
