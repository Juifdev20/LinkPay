import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Receipt, FlaskConical } from 'lucide-react';
import api from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/PageHeader';
import { EmptyState } from '@/components/EmptyState';
import { DualCurrencyStat } from '@/components/DualCurrencyStat';
import { formatCurrency, formatDate, countLabel } from '@/lib/utils';

type Row = {
  id: string;
  reference: string;
  status: string;
  currency: string;
  amount_cents: number;
  net_cents: number;
  commission_cents: number;
  merchant_name: string | null;
  psp_provider: string | null;
  is_test: boolean;
  created_at: string;
};

const PAGE = 50;
const STATUS_LABEL: Record<string, string> = { SUCCESS: 'Réussi', PENDING: 'En attente', FAILED: 'Échoué', REFUNDED: 'Remboursé', CANCELLED: 'Annulé' };
const PROVIDER_LABEL: Record<string, string> = { flexpaie: 'FlexPaie', wallet: 'Portefeuille', mock: 'Simulé (test)' };

type Scope = 'all' | 'real' | 'test';
const SCOPES: { id: Scope; label: string }[] = [
  { id: 'all', label: 'Toutes' },
  { id: 'real', label: 'Argent réel' },
  { id: 'test', label: 'Tests' },
];

/** Every payment received by a merchant, with what ScanLinkPay kept — and which ones are only tests (no real money). */
export default function AdminTransactionsPage() {
  const [limit, setLimit] = useState(PAGE);
  const [scope, setScope] = useState<Scope>('all');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-transactions', limit],
    queryFn: async () => (await api.get('/admin/transactions', { params: { page: 1, limit } })).data as { data: Row[]; total: number },
  });
  const { data: stats } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: async () => (await api.get('/admin/dashboard')).data,
  });

  const rows = (data?.data ?? []).filter((r) => (scope === 'all' ? true : scope === 'test' ? r.is_test : !r.is_test));
  const hasMore = (data?.total ?? 0) > (data?.data.length ?? 0);

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-6xl mx-auto">
      <PageHeader title="Transactions" />

      <div className="grid sm:grid-cols-3 gap-3">
        <Card>
          <CardContent className="pt-5">
            <DualCurrencyStat amounts={stats?.volume || { CDF: 0, USD: 0 }} />
            <p className="text-sm text-muted-foreground">Volume réel (paiements réussis)</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <DualCurrencyStat amounts={stats?.commission || { CDF: 0, USD: 0 }} />
            <p className="text-sm text-muted-foreground">Commissions perçues (argent réel)</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xl font-bold text-foreground">{stats?.test_transactions ?? 0}</p>
            <p className="text-sm text-muted-foreground">
              Transaction(s) de test, exclue(s) des totaux
              {stats?.test_volume && (stats.test_volume.USD > 0 || stats.test_volume.CDF > 0)
                ? ` (${[stats.test_volume.USD > 0 && formatCurrency(stats.test_volume.USD, 'USD'), stats.test_volume.CDF > 0 && formatCurrency(stats.test_volume.CDF, 'CDF')].filter(Boolean).join(' + ')})`
                : ''}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base font-bold">{countLabel(data?.total ?? 0, 'transaction')}</CardTitle>
            <div className="flex gap-1.5" role="group" aria-label="Filtrer les transactions">
              {SCOPES.map((s) => (
                <Button key={s.id} size="sm" variant={scope === s.id ? 'default' : 'outline'} onClick={() => setScope(s.id)}>
                  {s.label}
                </Button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isError ? (
            <p className="text-sm text-destructive">Impossible de charger les transactions. Réessayez dans un instant.</p>
          ) : isLoading ? (
            <p className="text-sm text-muted-foreground">Chargement…</p>
          ) : rows.length ? (
            <div>
              {rows.map((t) => (
                <div key={t.id} className="flex items-start justify-between gap-3 py-3 border-b border-border last:border-0">
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-foreground truncate">{t.merchant_name || 'Commerçant inconnu'}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {formatDate(t.created_at)} · {t.reference}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Via {PROVIDER_LABEL[t.psp_provider ?? ''] ?? t.psp_provider ?? 'caisse / sans prestataire'}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1 flex-shrink-0 text-right">
                    <span className="font-bold text-sm text-foreground">{formatCurrency(t.amount_cents, t.currency)}</span>
                    <span className="text-xs text-muted-foreground">Commission {formatCurrency(t.commission_cents, t.currency)}</span>
                    <div className="flex flex-wrap justify-end gap-1">
                      {t.is_test && (
                        <Badge variant="warning" className="gap-1">
                          <FlaskConical className="w-3 h-3" aria-hidden="true" /> Test
                        </Badge>
                      )}
                      <Badge variant={t.status === 'SUCCESS' ? 'success' : t.status === 'FAILED' ? 'error' : 'warning'}>
                        {STATUS_LABEL[t.status] ?? t.status}
                      </Badge>
                    </div>
                  </div>
                </div>
              ))}
              {hasMore && (
                <div className="pt-4 text-center">
                  <Button variant="outline" onClick={() => setLimit((l) => l + PAGE)}>
                    Voir plus
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <EmptyState icon={Receipt} title={scope === 'test' ? 'Aucune transaction de test' : 'Aucune transaction'} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
