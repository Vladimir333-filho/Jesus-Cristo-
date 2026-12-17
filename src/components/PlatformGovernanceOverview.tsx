import React, { useCallback, useEffect, useState } from 'react';
import { Activity, Building2, FileCheck2, RefreshCw, ShieldCheck, Users, TrendingUp } from 'lucide-react';
import { supabase } from '../lib/supabase';

type Counts = {
  accounts: number;
  businesses: number;
  suspendedBusinesses: number;
  verifiedBusinesses: number;
  pendingInvestors: number;
  pendingDocuments: number;
  auditEvents: number;
};

interface Props {
  lang: 'pt' | 'en';
}

const EMPTY: Counts = {
  accounts: 0,
  businesses: 0,
  suspendedBusinesses: 0,
  verifiedBusinesses: 0,
  pendingInvestors: 0,
  pendingDocuments: 0,
  auditEvents: 0,
};

export const PlatformGovernanceOverview: React.FC<Props> = ({ lang }) => {
  const [counts, setCounts] = useState<Counts>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const metricQueries = [
        { label: lang === 'pt' ? 'Contas registadas' : 'Registered accounts', query: supabase.from('profiles').select('id', { count: 'exact', head: true }) },
        { label: lang === 'pt' ? 'Empresas registadas' : 'Registered businesses', query: supabase.from('businesses').select('id', { count: 'exact', head: true }) },
        { label: lang === 'pt' ? 'Empresas suspensas' : 'Suspended businesses', query: supabase.from('businesses').select('id', { count: 'exact', head: true }).eq('status', 'suspended') },
        { label: lang === 'pt' ? 'Empresas verificadas' : 'Verified businesses', query: supabase.from('businesses').select('id', { count: 'exact', head: true }).eq('status', 'approved').eq('verification_status', 'verified') },
        { label: lang === 'pt' ? 'Investidores por verificar' : 'Investors awaiting review', query: supabase.from('investor_profiles').select('id', { count: 'exact', head: true }).eq('verification_status', 'pending') },
        { label: lang === 'pt' ? 'Documentos por rever' : 'Documents awaiting review', query: supabase.from('business_documents').select('id', { count: 'exact', head: true }).eq('status', 'pending') },
        { label: lang === 'pt' ? 'Registos de auditoria' : 'Audit events', query: supabase.from('access_audit').select('id', { count: 'exact', head: true }) },
      ];
      const requests = await Promise.all(metricQueries.map(({ query }) => query));
      const failedIndex = requests.findIndex((result) => result.error);
      if (failedIndex !== -1) {
        const failedResult = requests[failedIndex];
        const failedLabel = metricQueries[failedIndex].label;
        throw new Error(`${failedLabel}: ${failedResult.error?.message || 'consulta recusada'}`);
      }

      setCounts({
        accounts: requests[0].count || 0,
        businesses: requests[1].count || 0,
        suspendedBusinesses: requests[2].count || 0,
        verifiedBusinesses: requests[3].count || 0,
        pendingInvestors: requests[4].count || 0,
        pendingDocuments: requests[5].count || 0,
        auditEvents: requests[6].count || 0,
      });
    } catch (err: any) {
      setError(err?.message || (lang === 'pt' ? 'Não foi possível carregar os indicadores.' : 'Could not load governance metrics.'));
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    void load();
  }, [load]);

  const metrics = [
    { label: lang === 'pt' ? 'Contas registadas' : 'Registered accounts', value: counts.accounts, icon: Users },
    { label: lang === 'pt' ? 'Empresas registadas' : 'Registered businesses', value: counts.businesses, icon: Building2 },
    { label: lang === 'pt' ? 'Empresas verificadas' : 'Verified businesses', value: counts.verifiedBusinesses, icon: ShieldCheck },
    { label: lang === 'pt' ? 'Empresas suspensas' : 'Suspended businesses', value: counts.suspendedBusinesses, icon: Building2 },
    { label: lang === 'pt' ? 'Investidores por verificar' : 'Investors awaiting review', value: counts.pendingInvestors, icon: TrendingUp },
    { label: lang === 'pt' ? 'Documentos por rever' : 'Documents awaiting review', value: counts.pendingDocuments, icon: FileCheck2 },
    { label: lang === 'pt' ? 'Registos de auditoria' : 'Audit events', value: counts.auditEvents, icon: Activity },
  ];

  return (
    <section className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h3 className="font-bold text-white">{lang === 'pt' ? 'Indicadores de governação' : 'Governance overview'}</h3>
          <p className="text-xs text-gray-400 mt-1">{lang === 'pt' ? 'Indicadores reais da base de dados, sujeitos às permissões do ADM.' : 'Live database metrics, subject to platform admin permissions.'}</p>
        </div>
        <button onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold text-white hover:bg-white/10 disabled:opacity-50">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          {lang === 'pt' ? 'Actualizar' : 'Refresh'}
        </button>
      </div>
      {error && <div role="alert" className="mb-4 rounded-lg border border-red-400/30 bg-red-500/10 p-3 text-xs text-red-200">{error}</div>}
      {!error && !loading && <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <article key={metric.label} className="rounded-xl border border-white/10 bg-[#061B38]/70 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-gray-300">{metric.label}</span>
                <Icon className="h-4 w-4 text-[#F2A900]" />
              </div>
              <p className="mt-3 text-2xl font-bold tabular-nums text-white">{loading ? '—' : metric.value.toLocaleString(lang === 'pt' ? 'pt-PT' : 'en-US')}</p>
            </article>
          );
        })}
      </div>}
      {error && <p className="mb-4 text-xs text-gray-300">{lang === 'pt' ? 'Os valores foram ocultados para evitar apresentar falhas de consulta como se fossem zeros reais. Tente actualizar novamente.' : 'Values are hidden so query failures are not presented as real zero counts. Please refresh and try again.'}</p>}
      <p className="mt-4 text-[11px] text-gray-400">{lang === 'pt' ? 'Os indicadores são apenas de consulta. As decisões de aprovação, suspensão e gestão de perfis continuam sujeitas a permissões específicas e registo de auditoria.' : 'These metrics are read-only. Approval, suspension and profile-management decisions remain subject to dedicated permissions and audit logging.'}</p>
    </section>
  );
};
