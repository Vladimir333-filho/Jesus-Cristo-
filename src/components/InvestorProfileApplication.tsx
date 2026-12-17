import React, { useEffect, useState } from 'react';
import { CheckCircle2, ShieldCheck, UserRound } from 'lucide-react';
import { supabase } from '../lib/supabase';

type InvestorProfile = {
  id: string;
  investor_code: string;
  user_id: string;
  investor_type: string;
  organisation_name: string | null;
  country_code: string;
  bio: string;
  website: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  investment_min: number | null;
  investment_max: number | null;
  currency: string;
  visibility: string;
  verification_status: string;
};

type Props = { userId: string; lang: 'pt' | 'en'; onSaved: () => void };

export const InvestorProfileApplication: React.FC<Props> = ({ userId, lang, onSaved }) => {
  const pt = lang === 'pt';
  const [profile, setProfile] = useState<InvestorProfile | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [pending, setPending] = useState<InvestorProfile[]>([]);
  const [form, setForm] = useState({
    investor_type: 'individual',
    organisation_name: '',
    country_code: 'AO',
    bio: '',
    website: '',
    contact_email: '',
    contact_phone: '',
    investment_min: '',
    investment_max: '',
    currency: 'USD',
    visibility: 'private'
  });
  const [busy, setBusy] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = async () => {
    if (!userId) return;
    const [profileResult, ownResult] = await Promise.all([
      supabase.from('profiles').select('role').eq('id', userId).maybeSingle(),
      supabase.from('investor_profiles').select('id,investor_code,user_id,investor_type,organisation_name,country_code,bio,website,contact_email,contact_phone,investment_min,investment_max,currency,visibility,verification_status').eq('user_id', userId).maybeSingle()
    ]);
    if (profileResult.error) throw profileResult.error;
    if (ownResult.error && ownResult.error.code !== 'PGRST116') throw ownResult.error;
    setRole(profileResult.data?.role || null);
    setProfile((ownResult.data || null) as InvestorProfile | null);
    if (profileResult.data?.role === 'admin') {
      const pendingResult = await supabase.from('investor_profiles').select('id,investor_code,user_id,investor_type,organisation_name,country_code,bio,website,contact_email,contact_phone,investment_min,investment_max,currency,visibility,verification_status').eq('verification_status','pending').order('created_at',{ascending:true});
      if (pendingResult.error) throw pendingResult.error;
      setPending((pendingResult.data || []) as InvestorProfile[]);
    }
  };

  useEffect(() => {
    load().catch((e: any) => setError(e?.message || (pt ? 'Erro ao carregar perfil de investidor.' : 'Could not load investor profile.'))).finally(() => setInitialLoading(false));
  }, [userId, pt]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!userId || form.bio.trim().length < 30) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const payload = {
        user_id: userId,
        investor_type: form.investor_type,
        organisation_name: form.organisation_name.trim() || null,
        country_code: form.country_code,
        bio: form.bio.trim(),
        website: form.website.trim() || null,
        contact_email: form.contact_email.trim() || null,
        contact_phone: form.contact_phone.trim() || null,
        investment_min: form.investment_min === '' ? null : Number(form.investment_min),
        investment_max: form.investment_max === '' ? null : Number(form.investment_max),
        currency: form.currency,
        visibility: form.visibility,
        verification_status: 'pending'
      };
      const { error: insertError } = await supabase.from('investor_profiles').insert(payload);
      if (insertError) throw insertError;
      setNotice(pt ? 'Candidatura submetida. Aguarde a verificação da plataforma.' : 'Application submitted. Please wait for platform verification.');
      await load();
      onSaved();
    } catch (e: any) {
      setError(e?.message || (pt ? 'Não foi possível submeter a candidatura.' : 'Could not submit application.'));
    } finally { setBusy(false); }
  };

  const updateVisibility = async (visibility: 'private' | 'public') => {
    if (!profile) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const { error: updateError } = await supabase.from('investor_profiles').update({ visibility }).eq('id', profile.id);
      if (updateError) throw updateError;
      setNotice(pt ? 'Visibilidade do perfil actualizada.' : 'Profile visibility updated.');
      await load();
    } catch (e: any) {
      setError(e?.message || (pt ? 'Não foi possível actualizar a visibilidade.' : 'Could not update visibility.'));
    } finally { setBusy(false); }
  };

  const review = async (id: string, status: 'verified' | 'rejected') => {
    setBusy(true); setError(''); setNotice('');
    try {
      const { error: updateError } = await supabase.from('investor_profiles').update({ verification_status: status }).eq('id', id);
      if (updateError) throw updateError;
      setNotice(status === 'verified' ? (pt ? 'Perfil verificado.' : 'Profile verified.') : (pt ? 'Candidatura recusada.' : 'Application rejected.'));
      await load();
    } catch (e: any) {
      setError(e?.message || (pt ? 'Não foi possível actualizar o estado.' : 'Could not update status.'));
    } finally { setBusy(false); }
  };

  return <div className="space-y-5 mb-8">
    {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
    {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}
    {!initialLoading && userId && !profile && role !== 'admin' && <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6 shadow-sm">
      <div className="flex items-center gap-2 mb-2"><UserRound className="w-5 h-5 text-[#123B66]"/><h2 className="text-lg font-bold text-[#08234A]">{pt ? 'Candidatar-me como investidor' : 'Apply as an investor'}</h2></div>
      <p className="mb-4 text-sm text-gray-600">{pt ? 'Crie o seu perfil de investidor. A candidatura começa privada e pendente; só poderá receber convites de empresas depois da verificação e se escolher visibilidade pública.' : 'Create your investor profile. Applications start private and pending; you can receive business invitations only after verification and if you choose public visibility.'}</p>
      <form onSubmit={submit} className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div><label className="mb-1 block text-xs font-semibold text-gray-600">{pt?'Tipo de investidor':'Investor type'}</label><select value={form.investor_type} onChange={e=>setForm(v=>({...v,investor_type:e.target.value}))} className="w-full rounded-lg border border-gray-300 p-2.5 text-sm"><option value="individual">{pt?'Individual':'Individual'}</option><option value="company">{pt?'Empresa':'Company'}</option><option value="fund">{pt?'Fundo de investimento':'Investment fund'}</option><option value="institution">{pt?'Instituição':'Institution'}</option></select></div>
        <div><label className="mb-1 block text-xs font-semibold text-gray-600">{pt?'Nome da organização (opcional)':'Organisation name (optional)'}</label><input value={form.organisation_name} onChange={e=>setForm(v=>({...v,organisation_name:e.target.value}))} maxLength={180} className="w-full rounded-lg border border-gray-300 p-2.5 text-sm"/></div>
        <div><label className="mb-1 block text-xs font-semibold text-gray-600">{pt?'País':'Country'}</label><select value={form.country_code} onChange={e=>setForm(v=>({...v,country_code:e.target.value}))} className="w-full rounded-lg border border-gray-300 p-2.5 text-sm">{[['AO','Angola'],['ZA','África do Sul'],['MZ','Moçambique'],['CV','Cabo Verde'],['NA','Namíbia'],['CD','R.D. Congo'],['ZM','Zâmbia'],['NG','Nigéria'],['KE','Quénia'],['GH','Gana'],['PT','Portugal'],['BR','Brasil']].map(([code,name])=><option key={code} value={code}>{name} ({code})</option>)}</select></div>
        <div><label className="mb-1 block text-xs font-semibold text-gray-600">{pt?'Visibilidade':'Visibility'}</label><select value={form.visibility} onChange={e=>setForm(v=>({...v,visibility:e.target.value}))} className="w-full rounded-lg border border-gray-300 p-2.5 text-sm"><option value="private">{pt?'Privado':'Private'}</option><option value="public">{pt?'Público após verificação':'Public after verification'}</option></select></div>
        <div className="md:col-span-2"><label className="mb-1 block text-xs font-semibold text-gray-600">{pt?'Apresentação e áreas de investimento (mínimo 30 caracteres)':'Background and investment focus (minimum 30 characters)'}</label><textarea required minLength={30} maxLength={3000} rows={4} value={form.bio} onChange={e=>setForm(v=>({...v,bio:e.target.value}))} className="w-full rounded-lg border border-gray-300 p-3 text-sm" placeholder={pt?'Descreva a sua experiência, sectores de interesse e tipo de parceria pretendida…':'Describe your background, sectors of interest and preferred partnership…'}/></div>
        <div><label className="mb-1 block text-xs font-semibold text-gray-600">Website</label><input type="url" value={form.website} onChange={e=>setForm(v=>({...v,website:e.target.value}))} className="w-full rounded-lg border border-gray-300 p-2.5 text-sm"/></div>
        <div><label className="mb-1 block text-xs font-semibold text-gray-600">Email</label><input type="email" value={form.contact_email} onChange={e=>setForm(v=>({...v,contact_email:e.target.value}))} className="w-full rounded-lg border border-gray-300 p-2.5 text-sm"/></div>
        <div><label className="mb-1 block text-xs font-semibold text-gray-600">{pt?'Telefone':'Phone'}</label><input value={form.contact_phone} onChange={e=>setForm(v=>({...v,contact_phone:e.target.value}))} className="w-full rounded-lg border border-gray-300 p-2.5 text-sm"/></div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2"><div><label className="mb-1 block text-xs font-semibold text-gray-600">{pt?'Mínimo':'Minimum'}</label><input type="number" min="0" value={form.investment_min} onChange={e=>setForm(v=>({...v,investment_min:e.target.value}))} className="w-full rounded-lg border border-gray-300 p-2.5 text-sm"/></div><div><label className="mb-1 block text-xs font-semibold text-gray-600">{pt?'Máximo':'Maximum'}</label><input type="number" min="0" value={form.investment_max} onChange={e=>setForm(v=>({...v,investment_max:e.target.value}))} className="w-full rounded-lg border border-gray-300 p-2.5 text-sm"/></div><div><label className="mb-1 block text-xs font-semibold text-gray-600">{pt?'Moeda':'Currency'}</label><select value={form.currency} onChange={e=>setForm(v=>({...v,currency:e.target.value}))} className="w-full rounded-lg border border-gray-300 p-2.5 text-sm">{['USD','AOA','EUR','ZAR','NGN','KES','GHS','XOF','XAF','GBP'].map(v=><option key={v} value={v}>{v}</option>)}</select></div></div>
        <div className="md:col-span-2 flex justify-end"><button disabled={busy || form.bio.trim().length<30 || (form.investment_min!=='' && form.investment_max!=='' && Number(form.investment_max)<Number(form.investment_min))} className="rounded-xl bg-[#08234A] px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{busy?(pt?'A submeter…':'Submitting…'):(pt?'Submeter candidatura':'Submit application')}</button></div>
      </form>
    </section>}
    {profile && <section className="rounded-2xl border border-gray-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h2 className="font-bold text-[#08234A]">{pt?'O meu perfil de investidor':'My investor profile'}</h2><p className="text-xs text-gray-500 mt-1">{profile.organisation_name || profile.investor_type} · {profile.country_code}</p><p className="mt-2 text-xs font-semibold text-[#123B66]">{pt?'Código permanente de investidor':'Permanent investor ID'}: <span className="font-mono">{profile.investor_code}</span></p><label className="mt-2 flex items-center gap-2 text-xs text-gray-600">{pt?'Visibilidade':'Visibility'}<select disabled={busy} value={profile.visibility} onChange={e=>void updateVisibility(e.target.value as 'private'|'public')} className="rounded-lg border border-gray-300 px-2 py-1"><option value="private">{pt?'Privado':'Private'}</option><option value="public">{pt?'Público':'Public'}</option></select></label></div><span className={'rounded-full px-3 py-1 text-xs font-bold ' + (profile.verification_status==='verified'?'bg-emerald-50 text-emerald-700':profile.verification_status==='rejected'?'bg-red-50 text-red-700':'bg-amber-50 text-amber-800')}>{profile.verification_status==='verified'?(pt?'Verificado':'Verified'):profile.verification_status==='rejected'?(pt?'Recusado':'Rejected'):(pt?'Em verificação':'Pending review')}</span></div>
    </section>}
    {role === 'admin' && <section className="rounded-2xl border border-[#F2A900]/40 bg-white p-5 sm:p-6 shadow-sm">
      <div className="flex items-center gap-2 mb-4"><ShieldCheck className="w-5 h-5 text-[#B47B00]"/><h2 className="text-lg font-bold text-[#08234A]">{pt?'Verificação de investidores':'Investor verification'}</h2></div>
      {pending.length===0 ? <p className="text-sm text-gray-500">{pt?'Não existem candidaturas pendentes.':'There are no pending applications.'}</p> : <div className="space-y-3">{pending.map(i=><article key={i.id} className="rounded-xl border border-gray-200 p-4"><div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3"><div><p className="font-bold text-sm text-[#08234A]">{i.organisation_name || i.investor_type} · {i.country_code}</p><p className="mt-1 text-xs font-mono text-[#123B66]">{i.investor_code}</p><p className="mt-1 text-xs text-gray-500">{i.visibility==='public'?(pt?'Pretende perfil público':'Public profile requested'):(pt?'Perfil privado':'Private profile')}</p><p className="mt-2 whitespace-pre-wrap text-sm text-gray-700">{i.bio}</p><p className="mt-2 text-xs text-gray-500">{i.contact_email || ''} {i.contact_phone || ''}</p></div><div className="flex shrink-0 gap-2"><button disabled={busy} onClick={()=>void review(i.id,'verified')} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"><CheckCircle2 className="inline w-3 h-3 mr-1"/>{pt?'Verificar':'Verify'}</button><button disabled={busy} onClick={()=>void review(i.id,'rejected')} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-700 disabled:opacity-50">{pt?'Recusar':'Reject'}</button></div></div></article>)}</div>}
    </section>}
  </div>;
};
