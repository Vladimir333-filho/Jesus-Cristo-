import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';

type Business = { id: string; name: string };
type Customer = {
  id: string; business_id: string; full_name: string; company_name: string | null;
  email: string | null; phone: string | null; country: string | null;
  status: 'active' | 'inactive'; segment: 'standard' | 'vip' | 'at_risk' | 'inactive';
  created_at: string;
};
type Lead = {
  id: string; business_id: string; contact_name: string; contact_email: string | null;
  contact_phone: string | null; country: string | null; subject: string | null;
  message: string; source: string; status: 'new' | 'contacted' | 'qualified' | 'closed' | 'spam';
  priority: 'low' | 'normal' | 'high' | 'urgent'; follow_up_at: string | null; created_at: string;
};
type CatalogItem = {
  id: string; business_id: string; item_type: 'product' | 'service'; name: string;
  description: string; category: string | null; price_aoa: number | null;
  price_mode: 'fixed' | 'from' | 'quote'; availability: 'available' | 'unavailable' | 'on_request';
  created_at: string;
};

const inputClass = 'w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/20 focus:border-[#0F4C5C]';
const buttonClass = 'rounded-xl bg-[#0A192F] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F4C5C] disabled:opacity-50';

export const CRMPortal: React.FC<{ userId: string; lang: 'pt' | 'en'; onOpenAuth: () => void }> = ({ userId, lang, onOpenAuth }) => {
  const pt = lang === 'pt';
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [businessId, setBusinessId] = useState('');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [section, setSection] = useState<'leads' | 'customers' | 'catalog'>('leads');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemDescription, setItemDescription] = useState('');
  const [itemType, setItemType] = useState<'product' | 'service'>('service');

  const loadBusinesses = useCallback(async () => {
    setLoading(true); setError('');
    const { data, error: queryError } = await supabase.from('businesses')
      .select('id,name').eq('owner_id', userId).order('created_at', { ascending: false });
    if (queryError) { setError(queryError.message); setBusinesses([]); setBusinessId(''); setLoading(false); return; }
    const rows = (data || []) as Business[];
    setBusinesses(rows);
    setBusinessId((current) => rows.some((b) => b.id === current) ? current : (rows[0]?.id || ''));
    setLoading(false);
  }, [userId]);

  const loadCRM = useCallback(async (id: string) => {
    if (!id) { setCustomers([]); setLeads([]); setCatalog([]); return; }
    setLoading(true); setError('');
    const [customerRes, leadRes, catalogRes] = await Promise.all([
      supabase.from('business_customers').select('id,business_id,full_name,company_name,email,phone,country,status,segment,created_at').eq('business_id', id).order('created_at', { ascending: false }),
      supabase.from('leads').select('id,business_id,contact_name,contact_email,contact_phone,country,subject,message,source,status,priority,follow_up_at,created_at').eq('business_id', id).order('created_at', { ascending: false }),
      supabase.from('business_catalog_items').select('id,business_id,item_type,name,description,category,price_aoa,price_mode,availability,created_at').eq('business_id', id).order('created_at', { ascending: false }),
    ]);
    const firstError = customerRes.error || leadRes.error || catalogRes.error;
    if (firstError) setError(firstError.message);
    setCustomers((customerRes.data || []) as Customer[]);
    setLeads((leadRes.data || []) as Lead[]);
    setCatalog((catalogRes.data || []) as CatalogItem[]);
    setLoading(false);
  }, []);

  useEffect(() => { void loadBusinesses(); }, [loadBusinesses]);
  useEffect(() => { void loadCRM(businessId); }, [businessId, loadCRM]);

  const activeCount = useMemo(() => customers.filter((c) => c.status === 'active').length, [customers]);

  const addCustomer = async (event: React.FormEvent) => {
    event.preventDefault(); if (!businessId || customerName.trim().length < 2) return;
    setSaving(true); setError(''); setNotice('');
    const { error: insertError } = await supabase.from('business_customers').insert({
      business_id: businessId, full_name: customerName.trim(),
      email: customerEmail.trim() || null, phone: customerPhone.trim() || null,
      status: 'active', segment: 'standard',
    });
    setSaving(false);
    if (insertError) { setError(insertError.message); return; }
    setCustomerName(''); setCustomerEmail(''); setCustomerPhone('');
    setNotice(pt ? 'Cliente registado.' : 'Customer saved.');
    await loadCRM(businessId);
  };

  const addCatalogItem = async (event: React.FormEvent) => {
    event.preventDefault(); if (!businessId || itemName.trim().length < 2 || itemDescription.trim().length < 2) return;
    setSaving(true); setError(''); setNotice('');
    const { error: insertError } = await supabase.from('business_catalog_items').insert({
      business_id: businessId, item_type: itemType, name: itemName.trim(),
      description: itemDescription.trim(), price_mode: 'quote', availability: 'on_request',
      is_featured: false, display_order: catalog.length,
    });
    setSaving(false);
    if (insertError) { setError(insertError.message); return; }
    setItemName(''); setItemDescription('');
    setNotice(pt ? 'Item adicionado ao catálogo.' : 'Catalog item added.');
    await loadCRM(businessId);
  };

  const updateLead = async (leadId: string, status: Lead['status']) => {
    setError(''); setNotice('');
    const { error: updateError } = await supabase.from('leads').update({ status }).eq('id', leadId).eq('business_id', businessId);
    if (updateError) { setError(updateError.message); return; }
    setNotice(pt ? 'Estado do contacto actualizado.' : 'Lead status updated.');
    await loadCRM(businessId);
  };

  if (!userId) return <section className="max-w-6xl mx-auto px-4 py-16 text-center"><h2 className="text-2xl font-serif font-bold text-[#0A192F] mb-3">CRM Empresarial</h2><p className="text-sm text-gray-600 mb-5">{pt ? 'Inicie sessão para gerir clientes, contactos e catálogo.' : 'Sign in to manage customers, leads and catalog.'}</p><button className={buttonClass} onClick={onOpenAuth}>{pt ? 'Iniciar sessão' : 'Sign in'}</button></section>;

  return <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
    <div className="mb-8"><p className="text-xs font-bold uppercase tracking-widest text-[#B18B22]">Angola Connect Africa Business</p><h1 className="text-3xl font-serif font-bold text-[#0A192F] mt-1">CRM & Gestão Comercial</h1><p className="text-sm text-gray-500 mt-2">{pt ? 'Dados limitados às empresas da sua conta, protegidos pelas políticas RLS.' : 'Data is limited to businesses owned by your account and protected by RLS.'}</p></div>
    {error && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
    {notice && <div role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</div>}
    <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm mb-6">
      <label className="block text-xs font-bold uppercase text-gray-500 mb-2">{pt ? 'Empresa em gestão' : 'Business workspace'}</label>
      <select className={inputClass} value={businessId} onChange={(e) => setBusinessId(e.target.value)} disabled={loading || businesses.length === 0}>
        {businesses.length === 0 && <option value="">{pt ? 'Nenhuma empresa associada à sua conta' : 'No business associated with your account'}</option>}
        {businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
      </select>
      {businesses.length === 0 && !loading && <p className="text-xs text-gray-500 mt-2">{pt ? 'Registe primeiro uma empresa no módulo Registo & Verificação.' : 'Register a business first in Registration & Verification.'}</p>}
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
      {[{label:pt?'Leads recebidos':'Incoming leads',value:leads.length},{label:pt?'Clientes activos':'Active customers',value:activeCount},{label:pt?'Itens no catálogo':'Catalog items',value:catalog.length}].map((item) => <div key={item.label} className="rounded-2xl bg-[#0A192F] text-white p-5"><p className="text-xs text-gray-300">{item.label}</p><p className="text-3xl font-bold text-[#D4AF37] mt-2">{item.value}</p></div>)}
    </div>
    <div className="flex flex-wrap gap-2 mb-5">
      {([{id:'leads',label:pt?'Leads':'Leads'},{id:'customers',label:pt?'Clientes':'Customers'},{id:'catalog',label:pt?'Produtos & Serviços':'Products & Services'}] as const).map((item) => <button key={item.id} onClick={() => setSection(item.id)} className={section===item.id ? 'rounded-xl bg-[#D4AF37] px-4 py-2 text-sm font-bold text-[#0A192F]' : 'rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-600'}>{item.label}</button>)}
    </div>
    {loading ? <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-500">{pt?'A carregar dados…':'Loading data…'}</div> : !businessId ? null : <>
      {section==='leads' && <div className="space-y-3">{leads.length===0 ? <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">{pt?'Ainda não existem contactos recebidos.':'No incoming leads yet.'}</div> : leads.map((lead) => <article key={lead.id} className="rounded-2xl border border-gray-200 bg-white p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-bold text-[#0A192F]">{lead.contact_name}</h3><p className="text-xs text-gray-500 mt-1">{lead.contact_email || lead.contact_phone || lead.country || '—'} · {new Date(lead.created_at).toLocaleDateString()}</p></div><select aria-label={pt?'Estado do lead':'Lead status'} className="rounded-lg border border-gray-200 px-3 py-2 text-xs" value={lead.status} onChange={(e)=>void updateLead(lead.id,e.target.value as Lead['status'])}><option value="new">Novo</option><option value="contacted">Contactado</option><option value="qualified">Qualificado</option><option value="closed">Concluído</option><option value="spam">Spam</option></select></div>{lead.subject && <p className="text-sm font-semibold mt-3">{lead.subject}</p>}<p className="text-sm text-gray-600 mt-2 whitespace-pre-wrap">{lead.message}</p><p className="text-[11px] uppercase tracking-wide text-gray-400 mt-3">{lead.source} · {pt?'Prioridade':'Priority'}: {lead.priority}</p></article>)}</div>}
      {section==='customers' && <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-5"><div className="space-y-3">{customers.length===0 ? <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">{pt?'Ainda não existem clientes registados.':'No customers registered yet.'}</div> : customers.map((customer)=><article key={customer.id} className="rounded-2xl border border-gray-200 bg-white p-4"><div className="flex justify-between gap-3"><div><h3 className="font-bold text-[#0A192F]">{customer.full_name}</h3><p className="text-xs text-gray-500 mt-1">{customer.company_name || customer.email || customer.phone || '—'}</p></div><span className="text-[11px] rounded-full bg-emerald-50 text-emerald-700 px-3 py-1 h-fit">{customer.segment}</span></div></article>)}</div><form onSubmit={addCustomer} className="rounded-2xl border border-gray-200 bg-white p-5 space-y-3 h-fit"><h3 className="font-bold text-[#0A192F]">{pt?'Adicionar cliente':'Add customer'}</h3><input className={inputClass} required minLength={2} maxLength={160} value={customerName} onChange={(e)=>setCustomerName(e.target.value)} placeholder={pt?'Nome completo *':'Full name *'}/><input className={inputClass} type="email" value={customerEmail} onChange={(e)=>setCustomerEmail(e.target.value)} placeholder="Email"/><input className={inputClass} value={customerPhone} onChange={(e)=>setCustomerPhone(e.target.value)} placeholder={pt?'Telefone':'Phone'}/><button className={buttonClass+' w-full'} disabled={saving}>{saving?(pt?'A guardar…':'Saving…'):(pt?'Registar cliente':'Save customer')}</button></form></div>}
      {section==='catalog' && <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-5"><div className="space-y-3">{catalog.length===0 ? <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">{pt?'O catálogo ainda está vazio.':'The catalog is empty.'}</div> : catalog.map((item)=><article key={item.id} className="rounded-2xl border border-gray-200 bg-white p-4"><div className="flex justify-between gap-3"><div><span className="text-[10px] uppercase tracking-widest text-[#B18B22]">{item.item_type==='product'?(pt?'Produto':'Product'):(pt?'Serviço':'Service')}</span><h3 className="font-bold text-[#0A192F] mt-1">{item.name}</h3><p className="text-sm text-gray-600 mt-1">{item.description}</p></div><span className="text-[11px] rounded-full bg-blue-50 text-blue-700 px-3 py-1 h-fit">{item.availability}</span></div></article>)}</div><form onSubmit={addCatalogItem} className="rounded-2xl border border-gray-200 bg-white p-5 space-y-3 h-fit"><h3 className="font-bold text-[#0A192F]">{pt?'Adicionar ao catálogo':'Add catalog item'}</h3><select className={inputClass} value={itemType} onChange={(e)=>setItemType(e.target.value as 'product'|'service')}><option value="service">{pt?'Serviço':'Service'}</option><option value="product">{pt?'Produto':'Product'}</option></select><input className={inputClass} required minLength={2} maxLength={160} value={itemName} onChange={(e)=>setItemName(e.target.value)} placeholder={pt?'Nome *':'Name *'}/><textarea className={inputClass} required minLength={2} maxLength={3000} rows={4} value={itemDescription} onChange={(e)=>setItemDescription(e.target.value)} placeholder={pt?'Descrição *':'Description *'}/><p className="text-xs text-gray-500">{pt?'Preço sob consulta e disponibilidade mediante pedido por defeito.':'Quote-based pricing and on-request availability by default.'}</p><button className={buttonClass+' w-full'} disabled={saving}>{saving?(pt?'A guardar…':'Saving…'):(pt?'Adicionar item':'Add item')}</button></form></div>}
    </>}
  </section>;
};
