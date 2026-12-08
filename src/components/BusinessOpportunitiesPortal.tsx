import React, { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Briefcase, RefreshCw, Send } from 'lucide-react';

type Opportunity = { id:string; business_id:string; title:string; description:string; sector:string; opportunity_type:string; target_country_codes:string[]; budget_min:number|null; budget_max:number|null; currency:string; deadline:string|null; visibility:string; status:string; created_at:string };
type Business = { id:string; name:string };
type Props = { userId:string; lang:'pt'|'en'; role:string|null; onOpenAuth:()=>void };

export const BusinessOpportunitiesPortal:React.FC<Props>=({userId,lang,role,onOpenAuth})=>{
 const pt=lang==='pt'; const [items,setItems]=useState<Opportunity[]>([]); const [mine,setMine]=useState<Business[]>([]);
 const [requests,setRequests]=useState<any[]>([]); const [selected,setSelected]=useState(''); const [message,setMessage]=useState('');
 const [form,setForm]=useState({business_id:'',title:'',description:'',sector:'Agricultura',opportunity_type:'partnership',target_country_codes:'AO',budget_min:'',budget_max:'',currency:'USD',deadline:'',visibility:'public'});
 const [loading,setLoading]=useState(true); const [busy,setBusy]=useState(false); const [error,setError]=useState(''); const [notice,setNotice]=useState('');
 const load=useCallback(async()=>{
  setLoading(true);setError('');
  try{
   const [o,b]=await Promise.all([
    supabase.from('business_opportunities').select('id,business_id,title,description,sector,opportunity_type,target_country_codes,budget_min,budget_max,currency,deadline,visibility,status,created_at').eq('status','published').order('created_at',{ascending:false}),
    userId&&role==='business_owner'?supabase.from('businesses').select('id,name').eq('owner_id',userId).eq('status','approved').eq('verification_status','verified'):Promise.resolve({data:[],error:null} as any)
   ]);
   if(o.error)throw o.error;if(b.error)throw b.error;
   setItems((o.data||[]) as Opportunity[]);setMine((b.data||[]) as Business[]);
   if(b.data?.length&&!form.business_id)setForm(v=>({...v,business_id:b.data[0].id}));
  }catch(e:any){setError(e.message||'Erro ao carregar oportunidades.');}
  finally{setLoading(false);}
 },[userId,role]);
 useEffect(()=>{void load();},[load]);
 useEffect(()=>{if(!userId||!selected){setRequests([]);return;} void supabase.from('opportunity_participants').select('id,status,message,created_at,business_id').eq('opportunity_id',selected).then(({data,error})=>{if(!error)setRequests(data||[]);});},[userId,selected]);
 const create=async(e:React.FormEvent)=>{e.preventDefault();if(!userId){onOpenAuth();return;}setBusy(true);setError('');setNotice('');
 try{
  const payload={business_id:form.business_id,created_by:userId,title:form.title.trim(),description:form.description.trim(),sector:form.sector.trim(),opportunity_type:form.opportunity_type,target_country_codes:form.target_country_codes.split(',').map(v=>v.trim().toUpperCase()).filter(Boolean),budget_min:form.budget_min===''?null:Number(form.budget_min),budget_max:form.budget_max===''?null:Number(form.budget_max),currency:form.currency,deadline:form.deadline||null,visibility:form.visibility,status:'published',published_at:new Date().toISOString()};
  const {error}=await supabase.from('business_opportunities').insert(payload);if(error)throw error;
  setNotice(pt?'Oportunidade publicada.':'Opportunity published.');setForm(v=>({...v,title:'',description:''}));await load();
 }catch(e:any){setError(e.message||'Não foi possível publicar.');}finally{setBusy(false);}
 };
 const apply=async()=>{if(!userId){onOpenAuth();return;}if(!selected||!form.business_id||message.trim().length<10)return;setBusy(true);setError('');setNotice('');
 try{const {error}=await supabase.from('opportunity_participants').insert({opportunity_id:selected,business_id:form.business_id,requested_by:userId,message:message.trim()});if(error)throw error;setNotice(pt?'Manifestação enviada à empresa responsável.':'Expression of interest sent.');setMessage('');}
 catch(e:any){setError(e.message||'Não foi possível enviar.');}finally{setBusy(false);}
 };
 return <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
  <header><p className="text-xs font-bold tracking-widest text-[#B47B00] uppercase">Connect Africa</p><h1 className="mt-2 text-3xl font-serif font-bold text-[#08234A]">{pt?'Oportunidades comerciais':'Business opportunities'}</h1><p className="mt-2 text-sm text-gray-600">{pt?'Oportunidades publicadas por empresas verificadas, com candidaturas entre empresas.':'Published opportunities from verified businesses, with business-to-business applications.'}</p></header>
  {error&&<div role="alert" className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-800">{error}</div>}{notice&&<div role="status" className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-800">{notice}</div>}
  {role==='business_owner'&&mine.length>0&&<section className="rounded-2xl border border-gray-200 bg-white p-5"><h2 className="font-bold text-[#08234A] mb-4">{pt?'Publicar oportunidade da minha empresa':'Publish a business opportunity'}</h2><form onSubmit={create} className="grid grid-cols-1 md:grid-cols-2 gap-3">
   <select required value={form.business_id} onChange={e=>setForm(v=>({...v,business_id:e.target.value}))} className="rounded-lg border p-3 text-sm">{mine.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select>
   <input required maxLength={160} placeholder={pt?'Título':'Title'} value={form.title} onChange={e=>setForm(v=>({...v,title:e.target.value}))} className="rounded-lg border p-3 text-sm"/>
   <input required placeholder={pt?'Sector':'Sector'} value={form.sector} onChange={e=>setForm(v=>({...v,sector:e.target.value}))} className="rounded-lg border p-3 text-sm"/>
   <select value={form.opportunity_type} onChange={e=>setForm(v=>({...v,opportunity_type:e.target.value}))} className="rounded-lg border p-3 text-sm"><option value="partnership">{pt?'Parceria':'Partnership'}</option><option value="supply">{pt?'Fornecimento':'Supply'}</option><option value="distribution">{pt?'Distribuição':'Distribution'}</option><option value="joint_venture">Joint venture</option><option value="investment">{pt?'Investimento':'Investment'}</option></select>
   <textarea required minLength={30} maxLength={4000} rows={4} placeholder={pt?'Descrição e condições (mínimo 30 caracteres)':'Description and terms (min. 30 characters)'} value={form.description} onChange={e=>setForm(v=>({...v,description:e.target.value}))} className="md:col-span-2 rounded-lg border p-3 text-sm"/>
   <input placeholder={pt?'Países-alvo separados por vírgula (AO, ZA)':'Target countries, comma separated'} value={form.target_country_codes} onChange={e=>setForm(v=>({...v,target_country_codes:e.target.value}))} className="rounded-lg border p-3 text-sm"/>
   <input type="date" value={form.deadline} onChange={e=>setForm(v=>({...v,deadline:e.target.value}))} className="rounded-lg border p-3 text-sm"/>
   <div className="grid grid-cols-3 gap-2"><input type="number" min="0" placeholder="Min." value={form.budget_min} onChange={e=>setForm(v=>({...v,budget_min:e.target.value}))} className="min-w-0 rounded-lg border p-3 text-sm"/><input type="number" min="0" placeholder="Max." value={form.budget_max} onChange={e=>setForm(v=>({...v,budget_max:e.target.value}))} className="min-w-0 rounded-lg border p-3 text-sm"/><select value={form.currency} onChange={e=>setForm(v=>({...v,currency:e.target.value}))} className="min-w-0 rounded-lg border p-3 text-sm">{['USD','AOA','EUR','ZAR'].map(c=><option key={c}>{c}</option>)}</select></div>
   <button disabled={busy||form.title.trim().length<4||form.description.trim().length<30||(form.budget_min!==''&&form.budget_max!==''&&Number(form.budget_max)<Number(form.budget_min))} className="rounded-lg bg-[#08234A] text-white p-3 text-sm font-bold disabled:opacity-50">{busy?(pt?'A publicar…':'Publishing…'):(pt?'Publicar oportunidade':'Publish opportunity')}</button>
  </form></section>}
  {role==='business_owner'&&mine.length===0&&<p className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-900">{pt?'Só empresas aprovadas e verificadas podem publicar oportunidades.':'Only approved and verified businesses can publish opportunities.'}</p>}
  <section><div className="flex justify-between items-center mb-4"><h2 className="text-xl font-bold text-[#08234A]">{pt?'Oportunidades disponíveis':'Available opportunities'}</h2><button onClick={()=>void load()} className="inline-flex items-center gap-2 text-sm text-[#123B66]"><RefreshCw className="w-4 h-4"/>{pt?'Actualizar':'Refresh'}</button></div>
   {loading?<p className="text-sm text-gray-500">{pt?'A carregar…':'Loading…'}</p>:items.length===0?<div className="rounded-2xl border border-dashed p-10 text-center text-gray-500">{pt?'Ainda não existem oportunidades publicadas.':'No published opportunities yet.'}</div>:<div className="grid grid-cols-1 md:grid-cols-2 gap-4">{items.map(o=><article key={o.id} className="rounded-2xl border bg-white p-5 shadow-sm"><div className="flex justify-between gap-3"><span className="text-xs font-bold uppercase text-[#B47B00]">{o.sector}</span>{o.deadline&&<span className="text-xs text-gray-500">{pt?'Prazo':'Deadline'}: {o.deadline}</span>}</div><h3 className="mt-2 text-lg font-bold text-[#08234A]">{o.title}</h3><p className="mt-2 text-sm text-gray-600 whitespace-pre-wrap">{o.description}</p><p className="mt-3 text-xs text-gray-500">{o.opportunity_type} · {o.target_country_codes.join(', ')} · {o.budget_min??'—'}–{o.budget_max??'—'} {o.currency}</p><button onClick={()=>setSelected(o.id)} className="mt-4 rounded-lg bg-[#08234A] text-white px-4 py-2 text-xs font-bold">{pt?'Manifestar interesse':'Express interest'}</button></article>)}</div>}
  </section>
  {selected&&<section className="rounded-2xl border border-[#F2A900]/40 bg-white p-5"><div className="flex justify-between"><h2 className="font-bold text-[#08234A]">{pt?'Manifestar interesse':'Express interest'}</h2><button onClick={()=>setSelected('')} className="text-sm text-gray-500">✕</button></div>{!userId?<button onClick={onOpenAuth} className="mt-3 text-sm font-bold text-[#123B66]">{pt?'Inicie sessão para continuar':'Sign in to continue'}</button>:<div className="mt-3 space-y-3"><select value={form.business_id} onChange={e=>setForm(v=>({...v,business_id:e.target.value}))} className="w-full rounded-lg border p-3 text-sm"><option value="">{pt?'Seleccione a sua empresa':'Select your business'}</option>{mine.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select><textarea minLength={10} value={message} onChange={e=>setMessage(e.target.value)} placeholder={pt?'Apresente a sua empresa e a proposta de colaboração…':'Introduce your business and collaboration proposal…'} className="w-full rounded-lg border p-3 text-sm"/><button disabled={busy||!form.business_id||message.trim().length<10} onClick={()=>void apply()} className="rounded-lg bg-[#08234A] text-white px-4 py-2 text-sm font-bold disabled:opacity-50"><Send className="inline w-4 h-4 mr-2"/>{pt?'Enviar manifestação':'Send interest'}</button></div>}</section>}
 </main>;
};
