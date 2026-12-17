import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Building2, Check, Clock3, Handshake, LockKeyhole, RefreshCw, Send, ShieldCheck, UserRound, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { InvestorProfileApplication } from './InvestorProfileApplication';
import { InvestorSecuritySettings } from './InvestorSecuritySettings';

type Business = { id: string; name: string; category?: string | null; country_code?: string | null; province?: string | null; status?: string; verification_status?: string };
type Investor = { id: string; user_id: string; investor_type: string; organisation_name: string | null; country_code: string; bio: string; visibility: string; verification_status: string; investment_min?: number | null; investment_max?: number | null; currency?: string };
type ConnectionRequest = { id: string; business_id: string; investor_profile_id: string; sender_type: 'business' | 'investor'; sender_user_id: string; message: string; status: 'pending' | 'accepted' | 'rejected' | 'cancelled'; created_at: string; updated_at: string; responded_at: string | null };
type Props = { userId: string; lang: 'pt' | 'en'; onOpenAuth: () => void };

export const InvestorConnectionsPortal: React.FC<Props> = ({ userId, lang, onOpenAuth }) => {
  const pt = lang === 'pt';
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [investors, setInvestors] = useState<Investor[]>([]);
  const [ownBusinesses, setOwnBusinesses] = useState<Business[]>([]);
  const [ownInvestor, setOwnInvestor] = useState<Investor | null>(null);
  const [requests, setRequests] = useState<ConnectionRequest[]>([]);
  const [selectedBusinessId, setSelectedBusinessId] = useState('');
  const [selectedInvestorId, setSelectedInvestorId] = useState('');
  const [target, setTarget] = useState<{ type: 'business' | 'investor'; id: string; name: string } | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!userId) { setLoading(false); return; }
    setLoading(true); setError('');
    try {
      const [businessRes, investorRes, ownBusinessRes, ownInvestorRes, requestRes] = await Promise.all([
        supabase.from('businesses').select('id,name,category,country_code,province').eq('status','approved').eq('verification_status','verified').order('name'),
        supabase.from('investor_profiles').select('id,user_id,investor_type,organisation_name,country_code,bio,visibility,verification_status,investment_min,investment_max,currency').eq('visibility','public').eq('verification_status','verified').order('created_at',{ascending:false}),
        supabase.from('businesses').select('id,name,category,country_code,province,status,verification_status').eq('owner_id',userId).eq('status','approved').eq('verification_status','verified').order('created_at',{ascending:false}),
        supabase.from('investor_profiles').select('id,user_id,investor_type,organisation_name,country_code,bio,visibility,verification_status,investment_min,investment_max,currency').eq('user_id',userId).maybeSingle(),
        supabase.from('investor_connection_requests').select('id,business_id,investor_profile_id,sender_type,sender_user_id,message,status,created_at,updated_at,responded_at').order('created_at',{ascending:false}).limit(100)
      ]);
      if (businessRes.error) throw businessRes.error;
      if (investorRes.error) throw investorRes.error;
      if (ownBusinessRes.error) throw ownBusinessRes.error;
      if (ownInvestorRes.error && ownInvestorRes.error.code !== 'PGRST116') throw ownInvestorRes.error;
      if (requestRes.error) throw requestRes.error;
      setBusinesses((businessRes.data || []) as Business[]);
      setInvestors((investorRes.data || []) as Investor[]);
      setOwnBusinesses((ownBusinessRes.data || []) as Business[]);
      setOwnInvestor((ownInvestorRes.data || null) as Investor | null);
      setRequests((requestRes.data || []) as ConnectionRequest[]);
      setSelectedBusinessId((current) => current || (ownBusinessRes.data?.[0]?.id ?? ''));
      setSelectedInvestorId((current) => current || (ownInvestorRes.data?.id ?? ''));
    } catch (e: any) {
      setError(e?.message || (pt ? 'Não foi possível carregar as conexões.' : 'Could not load connections.'));
    } finally { setLoading(false); }
  }, [userId, pt]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!userId) return;
    const channel = supabase.channel('investor-connection-requests-' + userId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'investor_connection_requests' }, () => { void load(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [userId, load]);

  const businessNames = useMemo(() => new Map([...businesses, ...ownBusinesses].map((b) => [b.id,b.name])), [businesses, ownBusinesses]);
  const investorNames = useMemo(() => new Map([...investors, ...(ownInvestor ? [ownInvestor] : [])].map((i) => [i.id,i.organisation_name || (pt ? 'Investidor individual' : 'Individual investor')])), [investors, ownInvestor, pt]);
  const inviteableInvestors = investors.filter((i) => i.user_id !== userId && i.visibility === 'public' && i.verification_status === 'verified');
  const inviteableBusinesses = businesses.filter((b) => !ownBusinesses.some((own) => own.id === b.id));

  const sendInvite = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!target || !userId || message.trim().length < 10) return;
    const senderType = target.type === 'investor' ? 'business' : 'investor';
    const businessId = senderType === 'business' ? selectedBusinessId : target.id;
    const investorId = senderType === 'business' ? target.id : selectedInvestorId;
    if (!businessId || !investorId) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const { error: insertError } = await supabase.from('investor_connection_requests').insert({
        business_id: businessId,
        investor_profile_id: investorId,
        sender_type: senderType,
        sender_user_id: userId,
        message: message.trim(),
        status: 'pending'
      });
      if (insertError) throw insertError;
      setNotice(pt ? 'Convite enviado com sucesso.' : 'Invitation sent successfully.');
      setTarget(null); setMessage('');
      await load();
    } catch (e: any) {
      const raw = String(e?.message || '');
      setError(raw.toLowerCase().includes('duplicate') || raw.toLowerCase().includes('unique')
        ? (pt ? 'Já existe um convite pendente entre esta empresa e este investidor.' : 'A pending invitation already exists between this business and investor.')
        : raw || (pt ? 'Não foi possível enviar o convite.' : 'Could not send invitation.'));
    } finally { setBusy(false); }
  };

  const updateStatus = async (request: ConnectionRequest, status: 'accepted' | 'rejected' | 'cancelled') => {
    setBusy(true); setError(''); setNotice('');
    try {
      const { error: updateError } = await supabase.from('investor_connection_requests').update({ status }).eq('id',request.id);
      if (updateError) throw updateError;
      setNotice(status === 'accepted' ? (pt ? 'Conexão aceite.' : 'Connection accepted.') : status === 'rejected' ? (pt ? 'Convite recusado.' : 'Invitation declined.') : (pt ? 'Convite cancelado.' : 'Invitation cancelled.'));
      await load();
    } catch (e: any) {
      setError(e?.message || (pt ? 'Não foi possível actualizar o convite.' : 'Could not update invitation.'));
    } finally { setBusy(false); }
  };

  const isRecipient = (r: ConnectionRequest) => r.sender_type === 'business' ? ownInvestor?.id === r.investor_profile_id : ownBusinesses.some((b) => b.id === r.business_id);
  const isSender = (r: ConnectionRequest) => r.sender_user_id === userId;
  const statusLabel = (status: string) => ({ pending: pt ? 'Pendente' : 'Pending', accepted: pt ? 'Aceite' : 'Accepted', rejected: pt ? 'Recusado' : 'Declined', cancelled: pt ? 'Cancelado' : 'Cancelled' }[status] || status);

  if (!userId) return <div className="max-w-4xl mx-auto px-4 py-20 text-center"><LockKeyhole className="w-12 h-12 mx-auto text-gray-300 mb-4"/><h2 className="text-xl font-bold text-[#08234A]">{pt ? 'Entre para aceder à rede de conexões' : 'Sign in to access the connections network'}</h2><button onClick={onOpenAuth} className="mt-5 rounded-xl bg-[#08234A] px-5 py-3 text-white font-bold">{pt ? 'Entrar' : 'Sign in'}</button></div>;

  return <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
    <InvestorSecuritySettings userId={userId} lang={lang} />
    <InvestorProfileApplication userId={userId} lang={lang} onSaved={() => { void load(); }} />
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
      <div><span className="text-xs font-bold tracking-widest text-[#B47B00] uppercase">{pt ? 'Connect Africa · Rede privada' : 'Connect Africa · Private network'}</span><h1 className="text-3xl sm:text-4xl font-serif font-bold text-[#08234A] mt-2">{pt ? 'Conexões entre Empresas e Investidores' : 'Business & Investor Connections'}</h1><p className="text-sm text-gray-600 mt-2 max-w-2xl">{pt ? 'Envie convites directos, acompanhe respostas e estabeleça relações privadas. Só aparecem empresas aprovadas e investidores públicos e verificados.' : 'Send direct invitations, track responses and establish private relationships. Only approved businesses and public verified investors are listed.'}</p></div>
      <button onClick={() => void load()} disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-semibold text-[#08234A]"><RefreshCw className={`w-4 h-4 ${loading?'animate-spin':''}`}/>{pt ? 'Actualizar' : 'Refresh'}</button>
    </div>
    {error && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
    {notice && <div role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}
    {loading ? <div className="py-16 text-center text-gray-500">{pt ? 'A carregar conexões…' : 'Loading connections…'}</div> : <>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-8">
        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-3"><Building2 className="w-5 h-5 text-[#123B66]"/><h2 className="font-bold text-[#08234A]">{pt ? 'Convidar um investidor' : 'Invite an investor'}</h2></div>
          {ownBusinesses.length === 0 ? <p className="text-sm text-gray-600">{pt ? 'É necessário possuir uma empresa aprovada e verificada para enviar convites empresariais.' : 'You need an approved and verified business to send business invitations.'}</p> : inviteableInvestors.length === 0 ? <p className="text-sm text-gray-600">{pt ? 'Ainda não existem perfis públicos de investidores verificados.' : 'There are no public verified investor profiles yet.'}</p> : <>
            {ownBusinesses.length > 1 && <label className="block text-xs font-semibold text-gray-600 mb-1">{pt ? 'Empresa remetente' : 'Sending business'}</label>}
            {ownBusinesses.length > 1 && <select value={selectedBusinessId} onChange={e=>setSelectedBusinessId(e.target.value)} className="w-full mb-3 rounded-lg border border-gray-300 p-2 text-sm">{ownBusinesses.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select>}
            <div className="space-y-3">{inviteableInvestors.map(i=><div key={i.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gray-50 p-3"><div className="min-w-0"><p className="font-semibold text-sm text-[#08234A] truncate">{i.organisation_name || (pt?'Investidor individual':'Individual investor')}</p><p className="text-xs text-gray-500">{i.investor_type} · {i.country_code}</p></div><button onClick={()=>setTarget({type:'investor',id:i.id,name:i.organisation_name || (pt?'Investidor individual':'Individual investor')})} className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#08234A] px-3 py-2 text-xs font-bold text-white"><Send className="w-3.5 h-3.5"/>{pt?'Convidar':'Invite'}</button></div>)}</div>
          </>}
          {!ownBusinesses.length && <div className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">{pt ? 'O envio em nome de uma empresa está reservado ao respectivo gestor.' : 'Sending on behalf of a business is reserved to its manager.'}</div>}
        </section>
        <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-3"><UserRound className="w-5 h-5 text-[#123B66]"/><h2 className="font-bold text-[#08234A]">{pt ? 'Convidar uma empresa' : 'Invite a business'}</h2></div>
          {!ownInvestor ? <p className="text-sm text-gray-600">{pt ? 'Para convidar empresas, precisa de ter um perfil de investidor verificado associado à sua conta.' : 'To invite businesses, you need a verified investor profile linked to your account.'}</p> : ownInvestor.verification_status !== 'verified' ? <p className="text-sm text-gray-600">{pt ? 'O seu perfil de investidor ainda aguarda verificação.' : 'Your investor profile is awaiting verification.'}</p> : inviteableBusinesses.length === 0 ? <p className="text-sm text-gray-600">{pt ? 'Ainda não existem empresas aprovadas e verificadas.' : 'There are no approved and verified businesses yet.'}</p> : <div className="space-y-3">{inviteableBusinesses.map(b=><div key={b.id} className="flex items-center justify-between gap-3 rounded-xl bg-gray-50 p-3"><div className="min-w-0"><p className="font-semibold text-sm text-[#08234A] truncate">{b.name}</p><p className="text-xs text-gray-500">{b.category || ''} · {b.country_code || ''}</p></div><button onClick={()=>setTarget({type:'business',id:b.id,name:b.name})} className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#08234A] px-3 py-2 text-xs font-bold text-white"><Send className="w-3.5 h-3.5"/>{pt?'Convidar':'Invite'}</button></div>)}</div>}
        </section>
      </div>

      <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">
        <div className="flex items-center gap-2 mb-4"><Handshake className="w-5 h-5 text-[#B47B00]"/><h2 className="text-lg font-bold text-[#08234A]">{pt ? 'Os meus convites e conexões' : 'My invitations and connections'}</h2><span className="ml-auto rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold">{requests.length}</span></div>
        {requests.length === 0 ? <div className="py-10 text-center"><Clock3 className="w-10 h-10 mx-auto text-gray-300 mb-3"/><p className="text-sm text-gray-500">{pt ? 'Ainda não existem convites nesta conta.' : 'There are no invitations for this account yet.'}</p></div> : <div className="space-y-3">{requests.map(r=>{
          const businessName = businessNames.get(r.business_id) || (pt?'Empresa':'Business');
          const investorName = investorNames.get(r.investor_profile_id) || (pt?'Investidor':'Investor');
          const incoming = isRecipient(r);
          const outgoing = isSender(r);
          const canRespond = r.status === 'pending' && incoming && !outgoing;
          const canCancel = r.status === 'pending' && outgoing;
          return <article key={r.id} className="rounded-xl border border-gray-200 p-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3"><div className="min-w-0"><p className="font-bold text-sm text-[#08234A]">{businessName} <ArrowLeftRight className="inline w-3.5 h-3.5 mx-1 text-gray-400"/> {investorName}</p><p className="mt-1 text-xs text-gray-500">{r.sender_type==='business'?(pt?'Convite enviado pela empresa':'Invitation sent by the business'):(pt?'Convite enviado pelo investidor':'Invitation sent by the investor')} · {new Date(r.created_at).toLocaleDateString(pt?'pt-AO':'en-GB')}</p></div><span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${r.status==='accepted'?'bg-emerald-50 text-emerald-700':r.status==='pending'?'bg-amber-50 text-amber-800':'bg-gray-100 text-gray-600'}`}>{statusLabel(r.status)}</span></div>
            <p className="mt-3 whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-sm text-gray-700">{r.message}</p>
            {(canRespond || canCancel) && <div className="mt-4 flex flex-wrap gap-2">{canRespond && <><button disabled={busy} onClick={()=>void updateStatus(r,'accepted')} className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"><Check className="w-3.5 h-3.5"/>{pt?'Aceitar':'Accept'}</button><button disabled={busy} onClick={()=>void updateStatus(r,'rejected')} className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-700 disabled:opacity-50"><X className="w-3.5 h-3.5"/>{pt?'Recusar':'Decline'}</button></>}{canCancel && <button disabled={busy} onClick={()=>void updateStatus(r,'cancelled')} className="rounded-lg border border-gray-300 px-3 py-2 text-xs font-bold text-gray-600 disabled:opacity-50">{pt?'Cancelar convite':'Cancel invitation'}</button>}</div>}
          </article>;
        })}</div>}
      </section>
      <div className="mt-5 flex items-start gap-2 rounded-xl bg-blue-50 border border-blue-100 p-4 text-xs text-blue-900"><ShieldCheck className="w-4 h-4 shrink-0 mt-0.5"/><p>{pt ? 'Os convites são privados. Só os participantes e a administração autorizada podem consultar os pedidos. Clientes comuns não podem enviar convites em nome de empresas.' : 'Invitations are private. Only participants and authorised platform administration can view requests. Regular customers cannot send invitations on behalf of businesses.'}</p></div>
    </>}
    {target && <div className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-black/50 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label={pt?'Enviar convite':'Send invitation'}><form onSubmit={sendInvite} className="w-full max-w-lg max-h-[calc(100vh-2rem)] overflow-y-auto overscroll-contain rounded-2xl bg-white p-6 shadow-2xl"><div className="flex items-start justify-between gap-3"><div><h3 className="text-lg font-bold text-[#08234A]">{pt?'Enviar convite de conexão':'Send connection invitation'}</h3><p className="mt-1 text-sm text-gray-500">{target.name}</p></div><button type="button" onClick={()=>{setTarget(null);setMessage('');}} className="rounded-lg p-2 hover:bg-gray-100" aria-label="Close"><X className="w-5 h-5"/></button></div><label className="mt-5 mb-2 block text-xs font-bold text-gray-700">{pt?'Mensagem de apresentação (mínimo 10 caracteres)':'Introduction message (minimum 10 characters)'}</label><textarea autoFocus value={message} onChange={e=>setMessage(e.target.value)} minLength={10} maxLength={4000} required rows={5} className="w-full rounded-xl border border-gray-300 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#123B66]/30" placeholder={pt?'Apresente a empresa, o interesse ou a proposta de colaboração…':'Introduce your business, interest or collaboration proposal…'}/><div className="mt-4 flex justify-end gap-2"><button type="button" onClick={()=>setTarget(null)} className="rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-semibold">{pt?'Voltar':'Back'}</button><button type="submit" disabled={busy || message.trim().length<10} className="inline-flex items-center gap-2 rounded-xl bg-[#08234A] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"><Send className="w-4 h-4"/>{busy?(pt?'A enviar…':'Sending…'):(pt?'Enviar convite':'Send invitation')}</button></div></form></div>}
  </div>;
};
