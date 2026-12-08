import React,{useCallback,useEffect,useMemo,useState} from 'react';
import {supabase} from '../lib/supabase';
import {RefreshCw,Percent,PlusCircle,CheckCircle2,XCircle} from 'lucide-react';
type BusinessOption={id:string;name:string};
type Commission={id:string;business_id:string;base_amount_aoa:number;rate_percent:number;commission_amount_aoa:number|null;status:'pending'|'paid'|'cancelled';created_at:string};
type Props={role:string|null;lang:'pt'|'en'};
export const AdminCommissionsPortal:React.FC<Props>=({role,lang})=>{
 const pt=lang==='pt';const admin=role==='admin';
 const [businesses,setBusinesses]=useState<BusinessOption[]>([]);const [rows,setRows]=useState<Commission[]>([]);
 const [businessId,setBusinessId]=useState('');const [base,setBase]=useState('');const [rate,setRate]=useState('');
 const [filter,setFilter]=useState('all');const [loading,setLoading]=useState(true);const [busy,setBusy]=useState('');
 const [error,setError]=useState('');const [notice,setNotice]=useState('');
 const amount=useMemo(()=>{const b=Number(base),r=Number(rate);return Number.isFinite(b)&&Number.isFinite(r)&&b>=0&&r>=0&&r<=100?Math.round((b*r/100+Number.EPSILON)*100)/100:null;},[base,rate]);
 const load=useCallback(async()=>{
  if(!admin){setRows([]);setBusinesses([]);setLoading(false);return;}
  setLoading(true);setError('');
  const [cr,br]=await Promise.all([
   supabase.from('commissions').select('id,business_id,base_amount_aoa,rate_percent,commission_amount_aoa,status,created_at').order('created_at',{ascending:false}),
   supabase.from('businesses').select('id,name').eq('status','approved').eq('verification_status','verified').order('name',{ascending:true})
  ]);
  if(cr.error)setError(cr.error.message);else setRows((cr.data||[]) as Commission[]);
  if(br.error)setError(v=>v? v+' · '+br.error!.message:br.error!.message);else setBusinesses((br.data||[]) as BusinessOption[]);
  setLoading(false);
 },[admin]);
 useEffect(()=>{void load();},[load]);
 const create=async(e:React.FormEvent)=>{
  e.preventDefault();const b=Number(base),r=Number(rate);
  if(!businessId||!Number.isFinite(b)||b<=0||!Number.isFinite(r)||r<=0||r>100){setError(pt?'Seleccione a empresa e indique uma base superior a zero e uma percentagem entre 0 e 100.':'Select a business and enter a base above zero and a rate between 0 and 100.');return;}
  setBusy('create');setError('');setNotice('');
  const {error}=await supabase.from('commissions').insert({business_id:businessId,base_amount_aoa:b,rate_percent:r,status:'pending'});
  if(error)setError(error.message);else{setNotice(pt?'Comissão registada como pendente.':'Commission recorded as pending.');setBase('');setRate('');await load();}
  setBusy(''); 
 };
 const changeStatus=async(c:Commission,status:'paid'|'cancelled')=>{
  if(!window.confirm(pt?(status==='paid'?'Marcar esta comissão como paga?':'Cancelar esta comissão?'):(status==='paid'?'Mark this commission as paid?':'Cancel this commission?')))return;
  setBusy(c.id);setError('');setNotice('');
  const {data,error}=await supabase.from('commissions').update({status}).eq('id',c.id).eq('status','pending').select('id').maybeSingle();
  if(error)setError(error.message);else if(!data)setError(pt?'A comissão já foi alterada. Actualize a lista.':'Commission has changed. Refresh the list.');else setNotice(pt?'Estado da comissão actualizado.':'Commission status updated.');
  setBusy('');await load();
 };
 const businessName=(id:string)=>businesses.find(b=>b.id===id)?.name||id;
 const visible=rows.filter(c=>filter==='all'||c.status===filter);
 const money=(v:number|null)=>v===null?'—':Number(v).toLocaleString(pt?'pt-AO':'en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' AOA';
 if(!admin)return <section className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{pt?'Acesso reservado ao administrador da plataforma.':'Access restricted to platform administrator.'}</section>;
 return <section className="mt-6 rounded-2xl border border-white/10 bg-white p-5 text-[#08234A] shadow-lg space-y-4">
  <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="flex items-center gap-2 text-lg font-bold"><Percent className="h-5 w-5"/>{pt?'Gestão de comissões':'Commission management'}</h2><p className="mt-1 text-xs text-gray-500">{pt?'Registo manual. A percentagem é definida pelo administrador conforme o acordo comercial aprovado.':'Manual records. The rate is entered by the administrator according to an approved commercial agreement.'}</p></div><button onClick={()=>void load()} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold"><RefreshCw className="h-4 w-4"/>{pt?'Actualizar':'Refresh'}</button></div>
  {error&&<div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}{notice&&<div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}
  <form onSubmit={create} className="grid grid-cols-1 gap-3 rounded-xl border border-gray-200 p-4 md:grid-cols-4">
   <label className="text-xs font-semibold">{pt?'Empresa':'Business'}<select value={businessId} onChange={e=>setBusinessId(e.target.value)} required className="mt-1 w-full rounded-lg border p-2 text-sm font-normal"><option value="">{pt?'Seleccionar empresa':'Select business'}</option>{businesses.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
   <label className="text-xs font-semibold">{pt?'Valor-base (AOA)':'Base amount (AOA)'}<input type="number" min="0.01" step="0.01" value={base} onChange={e=>setBase(e.target.value)} required className="mt-1 w-full rounded-lg border p-2 text-sm font-normal" placeholder="0,00"/></label>
   <label className="text-xs font-semibold">{pt?'Percentagem (%)':'Rate (%)'}<input type="number" min="0.01" max="100" step="0.01" value={rate} onChange={e=>setRate(e.target.value)} required className="mt-1 w-full rounded-lg border p-2 text-sm font-normal" placeholder="0,00"/></label>
   <div className="flex flex-col justify-end gap-2"><p className="text-xs text-gray-500">{pt?'Comissão calculada':'Calculated commission'}</p><p className="font-bold">{amount===null?'—':money(amount)}</p><button disabled={busy==='create'||amount===null} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#08234A] px-3 py-2 text-xs font-bold text-white disabled:opacity-50"><PlusCircle className="h-4 w-4"/>{pt?'Registar pendente':'Record pending'}</button></div>
  </form>
  <div className="flex flex-wrap gap-2">{['all','pending','paid','cancelled'].map(s=><button key={s} onClick={()=>setFilter(s)} className={'rounded-full border px-3 py-1.5 text-xs '+(filter===s?'bg-[#08234A] text-white':'bg-white text-gray-600')}>{pt?({all:'Todas',pending:'Pendentes',paid:'Pagas',cancelled:'Canceladas'} as any)[s]:({all:'All',pending:'Pending',paid:'Paid',cancelled:'Cancelled'} as any)[s]}</button>)}</div>
  {loading?<p className="text-sm text-gray-500">{pt?'A carregar comissões…':'Loading commissions…'}</p>:visible.length===0?<div className="rounded-xl border border-dashed p-8 text-center text-sm text-gray-500">{pt?'Ainda não existem comissões nesta categoria.':'No commissions in this category yet.'}</div>:<div className="space-y-3">{visible.map(c=><article key={c.id} className="rounded-xl border border-gray-200 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-bold">{businessName(c.business_id)}</p><p className="mt-1 text-xs text-gray-500">{new Date(c.created_at).toLocaleString(pt?'pt-AO':'en-US')}</p></div><span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold">{c.status}</span></div><div className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-3"><p><span className="text-xs text-gray-500">{pt?'Base':'Base'}</span><br/><b>{money(Number(c.base_amount_aoa))}</b></p><p><span className="text-xs text-gray-500">{pt?'Taxa':'Rate'}</span><br/><b>{Number(c.rate_percent).toLocaleString(pt?'pt-AO':'en-US')}%</b></p><p><span className="text-xs text-gray-500">{pt?'Comissão':'Commission'}</span><br/><b>{money(c.commission_amount_aoa===null?null:Number(c.commission_amount_aoa))}</b></p></div>{c.status==='pending'&&<div className="mt-3 flex flex-wrap gap-2"><button disabled={!!busy} onClick={()=>void changeStatus(c,'paid')} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white"><CheckCircle2 className="mr-1 inline h-3 w-3"/>{pt?'Marcar paga':'Mark paid'}</button><button disabled={!!busy} onClick={()=>void changeStatus(c,'cancelled')} className="rounded-lg bg-red-700 px-3 py-2 text-xs font-bold text-white"><XCircle className="mr-1 inline h-3 w-3"/>{pt?'Cancelar':'Cancel'}</button></div>}</article>)}</div>}
  <p className="text-xs text-gray-500">{pt?'A base e a taxa são inseridas manualmente segundo o acordo aprovado. A base de dados calcula o valor e impede taxas fora de 0–100%.':'Base and rate are entered manually under the approved agreement. The database calculates the amount and rejects rates outside 0–100%.'}</p>
 </section>;
};
