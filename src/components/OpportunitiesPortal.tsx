import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';

type Business = { id:string; name:string; status:string; verification_status:string };
type Opportunity = {
  id:string; business_id:string; created_by:string; title:string; description:string; sector:string;
  opportunity_type:'buy'|'sell'|'distribution'|'investment'|'partnership'|'tender'|'other';
  target_country_codes:string[]; budget_min:number|null; budget_max:number|null; currency:string;
  deadline:string|null; visibility:'public'|'connections'; status:'draft'|'published'|'closed'|'archived';
  created_at:string; published_at:string|null;
};
type Participant = {
  id:string; opportunity_id:string; business_id:string; requested_by:string; message:string;
  status:'pending'|'accepted'|'rejected'|'withdrawn'; created_at:string;
};
const input='w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/20';
const primary='rounded-xl bg-[#0A192F] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F4C5C] disabled:opacity-50';
const countries=[['AO','Angola'],['CD','RDC'],['ZM','Zâmbia'],['NA','Namíbia'],['ZA','África do Sul'],['MZ','Moçambique'],['NG','Nigéria'],['KE','Quénia'],['GH','Gana'],['PT','Portugal'],['BR','Brasil']];
const typeLabels:Record<string,string>={buy:'Compra',sell:'Venda',distribution:'Distribuição',investment:'Investimento',partnership:'Parceria',tender:'Concurso',other:'Outro'};
export const OpportunitiesPortal:React.FC<{userId:string;lang:'pt'|'en';onOpenAuth:()=>void}> = ({userId,lang,onOpenAuth})=>{
 const pt=lang==='pt';
 const [businesses,setBusinesses]=useState<Business[]>([]);
 const [businessId,setBusinessId]=useState('');
 const [opportunities,setOpportunities]=useState<Opportunity[]>([]);
 const [participants,setParticipants]=useState<Participant[]>([]);
 const [businessNames,setBusinessNames]=useState<Record<string,string>>({});
 const [loading,setLoading]=useState(true);
 const [saving,setSaving]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [view,setView]=useState<'browse'|'manage'|'requests'>('browse');
 const [title,setTitle]=useState('');
 const [description,setDescription]=useState('');
 const [sector,setSector]=useState('');
 const [kind,setKind]=useState<Opportunity['opportunity_type']>('partnership');
 const [targetCountries,setTargetCountries]=useState<string[]>(['AO']);
 const [budgetMin,setBudgetMin]=useState('');
 const [budgetMax,setBudgetMax]=useState('');
 const [currency,setCurrency]=useState('USD');
 const [visibility,setVisibility]=useState<'public'|'connections'>('public');
 const [deadline,setDeadline]=useState('');

 const loadBusinesses=useCallback(async()=>{
   if(!userId){setBusinesses([]);setBusinessId('');return;}
   const {data,error:e}=await supabase.from('businesses').select('id,name,status,verification_status').eq('owner_id',userId).order('created_at',{ascending:false});
   if(e){setError(e.message);setBusinesses([]);return;}
   const rows=(data||[]) as Business[];setBusinesses(rows);
   setBusinessId(current=>rows.some(b=>b.id===current)?current:(rows[0]?.id||''));
 },[userId]);

 const loadData=useCallback(async()=>{
   setLoading(true);setError('');
   const [o,p]=await Promise.all([
    supabase.from('business_opportunities').select('id,business_id,created_by,title,description,sector,opportunity_type,target_country_codes,budget_min,budget_max,currency,deadline,visibility,status,created_at,published_at').order('created_at',{ascending:false}),
    supabase.from('opportunity_participants').select('id,opportunity_id,business_id,requested_by,message,status,created_at').order('created_at',{ascending:false})
   ]);
   if(o.error||p.error)setError(o.error?.message||p.error?.message||'Falha ao carregar dados.');
   const os=(o.data||[]) as Opportunity[], ps=(p.data||[]) as Participant[];
   setOpportunities(os);setParticipants(ps);
   const ids=Array.from(new Set([...os.map(x=>x.business_id),...ps.map(x=>x.business_id)]));
   if(ids.length){
    const {data:b}=await supabase.from('businesses').select('id,name').in('id',ids);
    setBusinessNames(Object.fromEntries((b||[]).map((x:any)=>[x.id,x.name])));
   }else setBusinessNames({});
   setLoading(false);
 },[]);
 useEffect(()=>{void loadBusinesses();},[loadBusinesses]);
 useEffect(()=>{void loadData();},[loadData]);

 const ownOpportunities=useMemo(()=>opportunities.filter(o=>o.business_id===businessId),[opportunities,businessId]);
 const visibleOpportunities=useMemo(()=>opportunities.filter(o=>o.status==='published'&&(o.visibility==='public'||o.business_id===businessId)),[opportunities,businessId]);
 const readyBusiness=businesses.find(b=>b.id===businessId);
 const eligible=readyBusiness?.status==='approved'&&readyBusiness?.verification_status==='verified';
 const ownRequests=participants.filter(p=>p.business_id===businessId);
 const receivedRequests=participants.filter(p=>ownOpportunities.some(o=>o.id===p.opportunity_id));
 const toggleCountry=(code:string)=>setTargetCountries(current=>current.includes(code)?current.filter(x=>x!==code):[...current,code]);

 const createOpportunity=async(e:React.FormEvent)=>{
  e.preventDefault();setError('');setNotice('');
  if(!businessId||!eligible){setError(pt?'A empresa deve estar aprovada e verificada para publicar.':'The business must be approved and verified to publish.');return;}
  if(title.trim().length<5||description.trim().length<20||sector.trim().length<2){setError(pt?'Preencha título, descrição (mínimo 20 caracteres) e sector.':'Complete title, description (20+ characters) and sector.');return;}
  const min=budgetMin.trim()?Number(budgetMin):null,max=budgetMax.trim()?Number(budgetMax):null;
  if((min!==null&&(!Number.isFinite(min)||min<0))||(max!==null&&(!Number.isFinite(max)||max<0))||(min!==null&&max!==null&&max<min)){setError(pt?'Verifique os valores do orçamento.':'Check the budget values.');return;}
  setSaving(true);
  const {error:e2}=await supabase.from('business_opportunities').insert({
   business_id:businessId,title:title.trim(),description:description.trim(),sector:sector.trim(),
   opportunity_type:kind,target_country_codes:targetCountries,budget_min:min,budget_max:max,
   currency,visibility,deadline:deadline||null,status:'draft'
  });
  setSaving(false);
  if(e2){setError(e2.message);return;}
  setTitle('');setDescription('');setSector('');setBudgetMin('');setBudgetMax('');setDeadline('');
  setNotice(pt?'Oportunidade guardada como rascunho.':'Opportunity saved as draft.');
  await loadData();setView('manage');
 };
 const publish=async(o:Opportunity)=>{
  setError('');setNotice('');
  const {error:e}=await supabase.from('business_opportunities').update({status:'published'}).eq('id',o.id).eq('business_id',businessId).eq('status','draft');
  if(e){setError(e.message);return;}
  setNotice(pt?'Oportunidade publicada.':'Opportunity published.');await loadData();
 };
 const closeOpportunity=async(o:Opportunity)=>{
  setError('');const {error:e}=await supabase.from('business_opportunities').update({status:'closed'}).eq('id',o.id).eq('business_id',businessId).eq('status','published');
  if(e){setError(e.message);return;}setNotice(pt?'Oportunidade encerrada.':'Opportunity closed.');await loadData();
 };
 const apply=async(o:Opportunity)=>{
  if(!businessId||!eligible){setError(pt?'A sua empresa precisa de estar aprovada e verificada para candidatar-se.':'Your business must be approved and verified to apply.');return;}
  const message=window.prompt(pt?'Escreva uma mensagem de apresentação (mínimo 10 caracteres):':'Write an introduction (at least 10 characters):');
  if(message===null)return;
  if(message.trim().length<10||message.trim().length>2000){setError(pt?'A mensagem deve ter entre 10 e 2000 caracteres.':'Message must be 10–2000 characters.');return;}
  setError('');setNotice('');
  const {error:e}=await supabase.from('opportunity_participants').insert({opportunity_id:o.id,business_id:businessId,message:message.trim()});
  if(e){setError(e.message);return;}
  setNotice(pt?'Candidatura enviada.':'Application submitted.');await loadData();setView('requests');
 };
 const updateRequest=async(p:Participant,status:Participant['status'])=>{
  setError('');setNotice('');
  const {error:e}=await supabase.from('opportunity_participants').update({status}).eq('id',p.id).eq('status','pending');
  if(e){setError(e.message);return;}
  setNotice(pt?'Candidatura actualizada.':'Application updated.');await loadData();
 };
 const money=(v:number|null,c:string)=>v===null?'—':new Intl.NumberFormat(pt?'pt-AO':'en-US',{maximumFractionDigits:0}).format(v)+' '+c;
 if(!userId)return <section className="max-w-6xl mx-auto px-4 py-16 text-center"><h1 className="text-3xl font-serif font-bold text-[#0A192F] mb-3">{pt?'Oportunidades Comerciais':'Business Opportunities'}</h1><p className="text-sm text-gray-600 mb-5">{pt?'Entre na sua conta para consultar e criar oportunidades.':'Sign in to browse and create opportunities.'}</p><button className={primary} onClick={onOpenAuth}>{pt?'Iniciar sessão':'Sign in'}</button></section>;
 return <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
  <div className="mb-7"><p className="text-xs font-bold uppercase tracking-widest text-[#B18B22]">Connect Africa Business</p><h1 className="text-3xl font-serif font-bold text-[#0A192F] mt-1">{pt?'Oportunidades Comerciais':'Business Opportunities'}</h1><p className="text-sm text-gray-500 mt-2">{pt?'Negócios transfronteiriços, fornecimento, distribuição, investimento e parcerias.':'Cross-border trade, supply, distribution, investment and partnerships.'}</p></div>
  {error&&<div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
  {notice&&<div role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</div>}
  <div className="rounded-2xl border border-gray-200 bg-white p-5 mb-6">
   <label className="block text-xs font-bold uppercase text-gray-500 mb-2">{pt?'Empresa de representação':'Representing business'}</label>
   <select className={input} value={businessId} onChange={e=>setBusinessId(e.target.value)}><option value="">{pt?'Seleccione uma empresa':'Select a business'}</option>{businesses.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select>
   {readyBusiness&&!eligible&&<p className="mt-2 text-xs text-amber-700">{pt?'Esta empresa ainda não está aprovada e verificada. Pode consultar oportunidades, mas não publicar nem candidatar-se.':'This business is not yet approved and verified. You can browse, but cannot publish or apply.'}</p>}
   {!businesses.length&&<p className="mt-2 text-xs text-gray-500">{pt?'Associe uma empresa à sua conta para participar.':'Link a business to your account to participate.'}</p>}
  </div>
  <div className="flex flex-wrap gap-2 mb-5">
   {([{id:'browse',label:pt?'Explorar':'Explore'},{id:'manage',label:pt?'As minhas oportunidades':'My opportunities'},{id:'requests',label:pt?'Candidaturas':'Applications'}] as const).map(t=><button key={t.id} onClick={()=>setView(t.id)} className={view===t.id?'rounded-xl bg-[#D4AF37] px-4 py-2 text-sm font-bold text-[#0A192F]':'rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-600'}>{t.label}</button>)}
  </div>
  {loading?<div className="rounded-2xl border bg-white p-10 text-center text-sm text-gray-500">{pt?'A carregar…':'Loading…'}</div>:<>
   {view==='browse'&&<div className="grid grid-cols-1 lg:grid-cols-2 gap-4">{visibleOpportunities.length===0?<div className="lg:col-span-2 rounded-2xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-500">{pt?'Ainda não existem oportunidades publicadas e acessíveis.':'No published opportunities are currently available.'}</div>:visibleOpportunities.map(o=>{const applied=participants.some(p=>p.opportunity_id===o.id&&p.business_id===businessId&&p.status!=='withdrawn');return <article key={o.id} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"><div className="flex flex-wrap justify-between gap-2"><span className="rounded-full bg-[#0F4C5C]/10 px-3 py-1 text-[11px] font-bold text-[#0F4C5C]">{typeLabels[o.opportunity_type]||o.opportunity_type}</span><span className="text-xs text-gray-500">{o.target_country_codes.map(c=>countries.find(x=>x[0]===c)?.[1]||c).join(' · ')||'África'}</span></div><h2 className="text-xl font-bold text-[#0A192F] mt-3">{o.title}</h2><p className="text-xs text-gray-500 mt-1">{businessNames[o.business_id]||'Empresa'} · {o.sector}</p><p className="text-sm text-gray-600 mt-3 whitespace-pre-wrap">{o.description}</p><div className="grid grid-cols-2 gap-3 border-t border-gray-100 mt-4 pt-4 text-xs"><div><span className="text-gray-400 block">{pt?'Orçamento':'Budget'}</span><strong>{money(o.budget_min,o.currency)}{o.budget_max!==null?' – '+money(o.budget_max,o.currency):''}</strong></div><div><span className="text-gray-400 block">{pt?'Prazo':'Deadline'}</span><strong>{o.deadline||'—'}</strong></div></div><div className="mt-4 flex justify-end">{o.business_id===businessId?<span className="text-xs text-gray-500">{pt?'Publicada pela sua empresa':'Published by your business'}</span>:<button className={primary} disabled={!eligible||applied} onClick={()=>void apply(o)}>{applied?(pt?'Candidatura enviada':'Applied'):(pt?'Manifestar interesse':'Apply')}</button>}</div></article>})}</div>}
   {view==='manage'&&<div className="space-y-4"><form onSubmit={createOpportunity} className="rounded-2xl border border-gray-200 bg-white p-5 space-y-3"><div><h2 className="font-bold text-[#0A192F]">{pt?'Criar oportunidade':'Create opportunity'}</h2><p className="text-xs text-gray-500 mt-1">{pt?'O registo começa como rascunho. A publicação é validada pelo servidor.':'New records start as drafts. Publishing is validated by the database.'}</p></div><input className={input} required minLength={5} maxLength={180} value={title} onChange={e=>setTitle(e.target.value)} placeholder={pt?'Título (mínimo 5 caracteres)':'Title (5+ characters)'}/><textarea className={input} required minLength={20} maxLength={5000} rows={4} value={description} onChange={e=>setDescription(e.target.value)} placeholder={pt?'Descreva a oportunidade (mínimo 20 caracteres)':'Describe the opportunity (20+ characters)'}/><div className="grid grid-cols-1 sm:grid-cols-2 gap-3"><input className={input} required minLength={2} maxLength={100} value={sector} onChange={e=>setSector(e.target.value)} placeholder={pt?'Sector económico':'Economic sector'}/><select className={input} value={kind} onChange={e=>setKind(e.target.value as Opportunity['opportunity_type'])}>{Object.entries(typeLabels).map(([k,v])=><option key={k} value={k}>{pt?v:k}</option>)}</select><input className={input} type="number" min="0" step="0.01" value={budgetMin} onChange={e=>setBudgetMin(e.target.value)} placeholder={pt?'Orçamento mínimo':'Minimum budget'}/><input className={input} type="number" min="0" step="0.01" value={budgetMax} onChange={e=>setBudgetMax(e.target.value)} placeholder={pt?'Orçamento máximo':'Maximum budget'}/><select className={input} value={currency} onChange={e=>setCurrency(e.target.value)}>{['AOA','USD','EUR','ZAR','NGN','KES','GHS','XOF','XAF','GBP'].map(c=><option key={c}>{c}</option>)}</select><input className={input} type="date" value={deadline} onChange={e=>setDeadline(e.target.value)}/></div><div><p className="text-xs font-bold text-gray-500 mb-2">{pt?'Países de interesse':'Target countries'}</p><div className="flex flex-wrap gap-2">{countries.map(([code,name])=><label key={code} className="text-xs flex items-center gap-1.5 rounded-lg border border-gray-200 px-2.5 py-2"><input type="checkbox" checked={targetCountries.includes(code)} onChange={()=>toggleCountry(code)}/>{name}</label>)}</div></div><select className={input} value={visibility} onChange={e=>setVisibility(e.target.value as 'public'|'connections')}><option value="public">{pt?'Pública':'Public'}</option><option value="connections">{pt?'Apenas empresas ligadas':'Connections only'}</option></select><button className={primary} disabled={saving||!eligible}>{saving?(pt?'A guardar…':'Saving…'):(pt?'Guardar rascunho':'Save draft')}</button></form><div className="space-y-3">{ownOpportunities.map(o=><article key={o.id} className="rounded-2xl border border-gray-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-bold text-[#0A192F]">{o.title}</h3><p className="text-xs text-gray-500 mt-1">{o.sector} · {o.status} · {new Date(o.created_at).toLocaleDateString()}</p></div><div className="flex gap-2">{o.status==='draft'&&<button className={primary} disabled={!eligible} onClick={()=>void publish(o)}>{pt?'Publicar':'Publish'}</button>}{o.status==='published'&&<button className="rounded-xl border border-gray-300 px-3 py-2 text-xs font-semibold" onClick={()=>void closeOpportunity(o)}>{pt?'Encerrar':'Close'}</button>}</div></article>)}</div></div>}
   {view==='requests'&&<div className="space-y-3">{[...receivedRequests.map(p=>({...p,kind:'received' as const})),...ownRequests.filter(p=>!receivedRequests.some(r=>r.id===p.id)).map(p=>({...p,kind:'sent' as const}))].length===0?<div className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-500">{pt?'Ainda não existem candidaturas.':'No applications yet.'}</div>:[...receivedRequests.map(p=>({...p,kind:'received' as const})),...ownRequests.filter(p=>!receivedRequests.some(r=>r.id===p.id)).map(p=>({...p,kind:'sent' as const}))].map(p=>{const o=opportunities.find(x=>x.id===p.opportunity_id);return <article key={p.id} className="rounded-2xl border border-gray-200 bg-white p-4"><div className="flex flex-wrap justify-between gap-2"><div><h3 className="font-bold text-[#0A192F]">{o?.title||'Oportunidade'}</h3><p className="text-xs text-gray-500 mt-1">{p.kind==='received'?(pt?'Candidatura recebida de ':'Application from '):(pt?'Candidatura enviada por ':'Application sent by ')}{businessNames[p.business_id]||'Empresa'}</p></div><span className="rounded-full bg-gray-100 px-3 py-1 text-xs">{p.status}</span></div><p className="text-sm text-gray-600 mt-3">{p.message}</p>{p.status==='pending'&&<div className="flex gap-2 mt-3">{p.kind==='received'&&<><button className={primary} onClick={()=>void updateRequest(p,'accepted')}>{pt?'Aceitar':'Accept'}</button><button className="rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-700" onClick={()=>void updateRequest(p,'rejected')}>{pt?'Recusar':'Reject'}</button></>}{p.kind==='sent'&&<button className="rounded-xl border border-gray-300 px-3 py-2 text-xs font-semibold" onClick={()=>void updateRequest(p,'withdrawn')}>{pt?'Retirar candidatura':'Withdraw'}</button>}</div>}</article>})}</div>}
  </>}
 </section>;
};
