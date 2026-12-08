import React,{useCallback,useEffect,useState} from 'react';
import {supabase} from '../lib/supabase';
import {RefreshCw,ShieldCheck,FileText,CheckCircle2,XCircle,RotateCcw,ExternalLink} from 'lucide-react';

type Payment={
 id:string;business_id:string;amount_aoa:number;method:string;reference:string|null;proof_path:string|null;
 status:'pending'|'confirmed'|'rejected'|'refunded';period_start:string|null;period_end:string|null;
 confirmed_by:string|null;confirmed_at:string|null;created_at:string;businesses?:{name?:string}|{name?:string}[]|null;
};
type Props={userId:string;role:string|null;lang:'pt'|'en'};
export const AdminPaymentsPortal:React.FC<Props>=({userId,role,lang})=>{
 const pt=lang==='pt';const admin=role==='admin';
 const [rows,setRows]=useState<Payment[]>([]);const [loading,setLoading]=useState(true);const [busy,setBusy]=useState('');
 const [error,setError]=useState('');const [notice,setNotice]=useState('');const [filter,setFilter]=useState('all');
 const [proofUrls,setProofUrls]=useState<Record<string,string>>({});
 const load=useCallback(async()=>{
  if(!admin){setRows([]);setLoading(false);return;}
  setLoading(true);setError('');
  const {data,error}=await supabase.from('payments').select('id,business_id,amount_aoa,method,reference,proof_path,status,period_start,period_end,confirmed_by,confirmed_at,created_at,businesses(name)').order('created_at',{ascending:false});
  if(error)setError(error.message);else setRows((data||[]) as Payment[]);
  setLoading(false);
 },[admin]);
 useEffect(()=>{void load();},[load]);
 const act=async(p:Payment,next:Payment['status'])=>{
  const labels:Record<string,string>=pt?{confirmed:'confirmar este pagamento',rejected:'rejeitar este pagamento',refunded:'registar o reembolso'}:{confirmed:'confirm this payment',rejected:'reject this payment',refunded:'record this refund'};
  if(!window.confirm(pt?'Tem a certeza de que pretende '+labels[next]+'?':'Are you sure you want to '+labels[next]+'?'))return;
  setBusy(p.id);setError('');setNotice('');
  const patch:any={status:next};
  if(next==='confirmed'){patch.confirmed_by=userId;patch.confirmed_at=new Date().toISOString();}
  if(next==='rejected'){patch.confirmed_by=null;patch.confirmed_at=null;}
  const allowedFrom=next==='refunded'?'confirmed':'pending';
  const {data,error}=await supabase.from('payments').update(patch).eq('id',p.id).eq('status',allowedFrom).select('id').maybeSingle();
  if(error)setError(error.message);
  else if(!data)setError(pt?'O estado do pagamento já mudou. Actualize a lista.':'Payment status has changed. Refresh the list.');
  else setNotice(pt?'Estado do pagamento actualizado.':'Payment status updated.');
  setBusy('');await load();
 };
 const prepareProof=async(p:Payment)=>{
  if(!p.proof_path)return;setBusy(p.id);setError('');
  const {data,error}=await supabase.storage.from('business-documents').createSignedUrl(p.proof_path,300);
  if(error)setError(pt?'Não foi possível abrir o comprovativo: ':'Could not open proof: '+error.message);
  else if(data?.signedUrl)setProofUrls(v=>({...v,[p.id]:data.signedUrl}));
  setBusy('');
 };
 const visible=rows.filter(p=>filter==='all'||p.status===filter);
 const businessName=(p:Payment)=>Array.isArray(p.businesses)?p.businesses[0]?.name||p.business_id:p.businesses?.name||p.business_id;
 const statusText=(s:string)=>pt?({pending:'Pendente',confirmed:'Confirmado',rejected:'Rejeitado',refunded:'Reembolsado'} as any)[s]||s:({pending:'Pending',confirmed:'Confirmed',rejected:'Rejected',refunded:'Refunded'} as any)[s]||s;
 if(!admin)return <section className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">{pt?'Acesso reservado ao administrador da plataforma.':'Access restricted to the platform administrator.'}</section>;
 return <section className="mt-6 rounded-2xl border border-white/10 bg-white p-5 text-[#08234A] shadow-lg space-y-4">
  <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="flex items-center gap-2 text-lg font-bold"><ShieldCheck className="h-5 w-5"/>{pt?'Controlo de pagamentos':'Payment oversight'}</h2><p className="mt-1 text-xs text-gray-500">{pt?'Revisão administrativa dos comprovativos e estados. Não representa integração automática com bancos ou carteiras móveis.':'Administrative review of payment records and proof. This is not an automatic bank or mobile-wallet integration.'}</p></div><button onClick={()=>void load()} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold"><RefreshCw className="h-4 w-4"/>{pt?'Actualizar':'Refresh'}</button></div>
  {error&&<div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
  {notice&&<div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}
  <div className="flex flex-wrap gap-2">{['all','pending','confirmed','rejected','refunded'].map(s=><button key={s} onClick={()=>setFilter(s)} className={'rounded-full border px-3 py-1.5 text-xs '+(filter===s?'bg-[#08234A] text-white':'bg-white text-gray-600')}>{s==='all'?(pt?'Todos':'All'):statusText(s)}</button>)}</div>
  {loading?<p className="text-sm text-gray-500">{pt?'A carregar pagamentos…':'Loading payments…'}</p>:visible.length===0?<div className="rounded-xl border border-dashed p-8 text-center text-sm text-gray-500">{pt?'Não existem pagamentos nesta categoria.':'No payments in this category.'}</div>:<div className="space-y-3">{visible.map(p=><article key={p.id} className="rounded-xl border border-gray-200 p-4">
   <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-bold">{businessName(p)}</p><p className="mt-1 text-lg font-bold">{Number(p.amount_aoa).toLocaleString(pt?'pt-AO':'en-US')} AOA</p><p className="text-xs text-gray-500">{p.method.replaceAll('_',' ')} · {new Date(p.created_at).toLocaleString(pt?'pt-AO':'en-US')}</p></div><span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold">{statusText(p.status)}</span></div>
   <div className="mt-3 grid grid-cols-1 gap-1 text-xs text-gray-600 sm:grid-cols-2"><p>{pt?'Referência':'Reference'}: {p.reference||'—'}</p><p>{pt?'Período':'Period'}: {p.period_start||'—'} – {p.period_end||'—'}</p><p>{pt?'Confirmado em':'Confirmed at'}: {p.confirmed_at?new Date(p.confirmed_at).toLocaleString(pt?'pt-AO':'en-US'):'—'}</p></div>
   <div className="mt-3 flex flex-wrap gap-2">
    {p.proof_path&&<><button disabled={busy===p.id} onClick={()=>void prepareProof(p)} className="rounded-lg border px-3 py-2 text-xs font-semibold"><FileText className="mr-1 inline h-3 w-3"/>{pt?'Preparar comprovativo':'Prepare proof'}</button>{proofUrls[p.id]&&<a href={proofUrls[p.id]} target="_blank" rel="noreferrer" className="rounded-lg border px-3 py-2 text-xs font-semibold"><ExternalLink className="mr-1 inline h-3 w-3"/>{pt?'Abrir (5 min)':'Open (5 min)'}</a>}</>}
    {p.status==='pending'&&<><button disabled={!!busy} onClick={()=>void act(p,'confirmed')} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white"><CheckCircle2 className="mr-1 inline h-3 w-3"/>{pt?'Confirmar':'Confirm'}</button><button disabled={!!busy} onClick={()=>void act(p,'rejected')} className="rounded-lg bg-red-700 px-3 py-2 text-xs font-bold text-white"><XCircle className="mr-1 inline h-3 w-3"/>{pt?'Rejeitar':'Reject'}</button></>}
    {p.status==='confirmed'&&<button disabled={!!busy} onClick={()=>void act(p,'refunded')} className="rounded-lg border border-amber-400 px-3 py-2 text-xs font-semibold text-amber-800"><RotateCcw className="mr-1 inline h-3 w-3"/>{pt?'Registar reembolso':'Record refund'}</button>}
   </div>
  </article>)}</div>}
  <p className="text-xs text-gray-500">{pt?'As decisões ficam sujeitas às permissões do Supabase. A confirmação manual não consulta automaticamente a conta bancária nem a carteira móvel.':'Actions remain subject to Supabase permissions. Manual confirmation does not automatically verify a bank account or mobile wallet.'}</p>
 </section>;
};
