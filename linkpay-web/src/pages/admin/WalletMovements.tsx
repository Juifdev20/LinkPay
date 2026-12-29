import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeftRight, FlaskConical } from 'lucide-react';
import api from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/PageHeader';
import { EmptyState } from '@/components/EmptyState';
import { DualCurrencyStat } from '@/components/DualCurrencyStat';
import { formatCurrency, formatDate, countLabel } from '@/lib/utils';

type Party = { name: string | null; number: string | null } | null;
type Row = {
  id: string;
  kind: 'TOPUP' | 'TRANSFER' | 'WITHDRAWAL';
  status: string;
  currency: string;
  amount_cents: number;
  fee_cents: number;
  from: Party;
  to: Party;
  via: string | null;
  is_test: boolean;
  created_at: string;
};
type Fees = { CDF: number; USD: number };
type Payload = { data: Row[]; total: number; fees: { transfers: Fees; withdrawals: Fees; total: Fees } };

const PAGE = 50;
const KIND_LABEL: Record<Row['kind'], string> = { TOPUP: 'Recharge', TRANSFER: 'Envoi', WITHDRAWAL: 'Retrait' };
const STATUS_LABEL: Record<string, string> = {
  SUCCESS: 'Réussi', PENDING: 'En attente', PROCESSING: 'En cours', FAILED: 'Échoué', CANCELLED: 'Annulé', REVERSED: 'Remboursé',
};
const VIA_LABEL: Record<string, string> = { flexpaie: 'FlexPaie', wallet: 'Portefeuille', mock: 'Simulé (test)', mobile_money: 'Mobile Money', bank: 'Banque' };

type Kind = 'all' | Row['kind'];
type Scope = 'all' | 'real' | 'test';
const KINDS: { id: Kind; label: string }[] = [
  { id: 'all', label: 'Tout' }, { id: 'TOPUP', label: 'Recharges' }, { id: 'TRANSFER', label: 'Envois' }, { id: 'WITHDRAWAL', label: 'Retraits' },
];
const SCOPES: { id: Scope; label: string }[] = [
  { id: 'all', label: 'Tout' }, { id: 'real', label: 'Argent réel' }, { id: 'test', label: 'Tests' },
];

const who = (p: Party) => (p ? [p.name, p.number].filter(Boolean).join(' · ') || 'Inconnu' : '');

/** What moves through the wallets (top-ups, transfers, withdrawals) and the fees ScanLinkPay kept on them. */
export default function AdminWalletMovementsPage() {
  const [limit, setLimit] = useState(PAGE);
  const [kind, setKind] = useState<Kind>('all');
  const [scope, setScope] = useState<Scope>('all');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-wallet-movements', limit],
    queryFn: async () => (await api.get('/admin/wallet-movements', { params: { page: 1, limit } })).data as Payload,
  });
  const { data: stats } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: async () => (await api.get('/admin/dashboard')).data,
  });

  const rows = (data?.data ?? []).filter(
    (r) => (kind === 'all' || r.kind === kind) && (scope === 'all' ? true : scope === 'test' ? r.is_test : !r.is_test),
  );
  const shown = data?.data.length ?? 0;
  const hasMore = (data?.total ?? 0) > shown && shown >= limit;
  const empty: Fees = { CDF: 0, USD: 0 };
  const merchant: Fees = stats?.commission || empty;
  const fees = data?.fees;
  const all: Fees = { CDF: merchant.CDF + (fees?.total.CDF ?? 0), USD: merchant.USD + (fees?.total.USD ?? 0) };

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-6xl mx-auto">
      <PageHeader title="Mouvements des portefeuilles" />

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Card>
          <CardContent className="pt-5">
            <DualCurrencyStat amounts={merchant} />
            <p className="text-sm text-muted-foreground">Commissions sur les paiements des commerçants</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <DualCurrencyStat amounts={fees?.transfers || empty} />
            <p className="text-sm text-muted-foreground">Frais d'envoi perçus</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <DualCurrencyStat amounts={fees?.withdrawals || empty} />
            <p className="text-sm text-muted-foreground">Frais de retrait perçus (retraits réussis)</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <DualCurrencyStat amounts={all} />
            <p className="text-sm text-muted-foreground font-semibold">Total des commissions (argent réel)</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="space-y-2">
            <CardTitle className="text-base font-bold">{countLabel(data?.total ?? 0, 'mouvement')}</CardTitle>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Type de mouvement">
              {KINDS.map((k) => (
                <Button key={k.id} size="sm" variant={kind === k.id ? 'default' : 'outline'} onClick={() => setKind(k.id)}>{k.label}</Button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Argent réel ou test">
              {SCOPES.map((s) => (
                <Button key={s.id} size="sm" variant={scope === s.id ? 'default' : 'outline'} onClick={() => setScope(s.id)}>{s.label}</Button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isError ? (
            <p className="text-sm text-destructive">Impossible de charger les mouvements. Réessayez dans un instant.</p>
          ) : isLoading ? (
            <p className="text-sm text-muted-foreground">Chargement…</p>
          ) : rows.length ? (
            <div>
              {rows.map((r) => (
                <div key={`${r.kind}-${r.id}`} className="flex items-start justify-between gap-3 py-3 border-b border-border last:border-0">
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-foreground">{KIND_LABEL[r.kind]}</p>
                    <p className="text-xs text-muted-foreground truncate">{formatDate(r.created_at)}</p>
                    {r.from && <p className="text-xs text-muted-foreground truncate">De {who(r.from)}</p>}
                    {r.to && <p className="text-xs text-muted-foreground truncate">{r.kind === 'TOPUP' ? 'Sur' : 'Vers'} {who(r.to)}</p>}
                    {r.via && <p className="text-xs text-muted-foreground">Via {VIA_LABEL[r.via] ?? r.via}</p>}
                  </div>
                  <div className="flex flex-col items-end gap-1 flex-shrink-0 text-right">
                    <span className="font-bold text-sm text-foreground">{formatCurrency(r.amount_cents, r.currency)}</span>
                    {r.kind !== 'TOPUP' && (
                      <span className="text-xs text-muted-foreground">
                        Frais {formatCurrency(r.fee_cents, r.currency)}{r.fee_cents > 0 && r.status !== 'SUCCESS' ? ' (non perçus)' : ''}
                      </span>
                    )}
                    <div className="flex flex-wrap justify-end gap-1">
                      {r.is_test && (
                        <Badge variant="warning" className="gap-1"><FlaskConical className="w-3 h-3" aria-hidden="true" /> Test</Badge>
                      )}
                      <Badge variant={r.status === 'SUCCESS' ? 'success' : r.status === 'FAILED' || r.status === 'REVERSED' ? 'error' : 'warning'}>
                        {STATUS_LABEL[r.status] ?? r.status}
                      </Badge>
                    </div>
                  </div>
                </div>
              ))}
              {hasMore && (
                <div className="pt-4 text-center">
                  <Button variant="outline" onClick={() => setLimit((l) => l + PAGE)}>Voir plus</Button>
                </div>
              )}
            </div>
          ) : (
            <EmptyState icon={ArrowLeftRight} title="Aucun mouvement" />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
