import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';

type Business = { id: string; name: string };
type Conversation = {
  id: string; business_id: string; customer_id: string; customer_name: string | null;
  subject: string; status: 'open' | 'closed'; last_message_at: string; created_at: string;
};
type ConversationMessage = {
  id: string; conversation_id: string; sender_id: string; body: string;
  read_at: string | null; created_at: string;
};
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
type Conversation = { id: string; business_id: string; customer_id: string; customer_name: string | null; subject: string; status: 'open' | 'archived' | 'blocked'; last_message_at: string; created_at: string };
type ChatMessage = { id: string; conversation_id: string; sender_id: string; body: string; read_at: string | null; created_at: string };\ntype ServiceRequest = { id: string; business_id: string; customer_id: string; catalog_item_id: string | null; request_type: 'inquiry' | 'booking' | 'purchase'; item_name_snapshot: string | null; quantity: number; customer_message: string; status: 'pending' | 'confirmed' | 'rejected' | 'cancelled' | 'completed'; business_response: string | null; quoted_amount_aoa: number | null; customer_name_snapshot: string | null; customer_phone_snapshot: string | null; customer_email_snapshot: string | null; created_at: string; updated_at: string };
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
  const [conversations, setConversations] = useState<Conversation[]>([]);\n  const [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>([]);\n  const [requestResponses, setRequestResponses] = useState<Record<string, string>>({});
  const [activeConversationId, setActiveConversationId] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [replyText, setReplyText] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [section, setSection] = useState<'leads' | 'customers' | 'catalog' | 'requests' | 'messages'>('leads');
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
    const { data: profile, error: profileError } = await supabase.from('profiles')
      .select('role').eq('id', userId).maybeSingle();
    if (profileError) { setError(profileError.message); setLoading(false); return; }
    const role = profile?.role || null;
    setProfileRole(role);
    if (role === 'customer') {
      setBusinesses([]); setBusinessId(''); setSection('messages'); setLoading(false); return;
    }
    const { data, error: queryError } = await supabase.from('businesses')
      .select('id,name').eq('owner_id', userId).order('created_at', { ascending: false });
    if (queryError) { setError(queryError.message); setBusinesses([]); setBusinessId(''); setLoading(false); return; }
    const rows = (data || []) as Business[];
    setBusinesses(rows);
    setBusinessId((current) => rows.some((b) => b.id === current) ? current : (rows[0]?.id || ''));
    setLoading(false);
  }, [userId]);

  const loadCRM = useCallback(async (id: string) => {
    if (!id) { setCustomers([]); setLeads([]); setCatalog([]); setConversations([]); setServiceRequests([]); setActiveConversationId(''); return; }
    setLoading(true); setError('');
    const [customerRes, leadRes, catalogRes, conversationsRes, requestsRes] = await Promise.all([
      supabase.from('business_customers').select('id,business_id,full_name,company_name,email,phone,country,status,segment,created_at').eq('business_id', id).order('created_at', { ascending: false }),
      supabase.from('leads').select('id,business_id,contact_name,contact_email,contact_phone,country,subject,message,source,status,priority,follow_up_at,created_at').eq('business_id', id).order('created_at', { ascending: false }),
      supabase.from('business_catalog_items').select('id,business_id,item_type,name,description,category,price_aoa,price_mode,availability,created_at').eq('business_id', id).order('created_at', { ascending: false }),
      supabase.from('conversations').select('id,business_id,customer_id,customer_name,subject,status,last_message_at,created_at').eq('business_id', id).order('last_message_at', { ascending: false }),\n      supabase.from('customer_service_requests').select('id,business_id,customer_id,catalog_item_id,request_type,item_name_snapshot,quantity,customer_message,status,business_response,quoted_amount_aoa,customer_name_snapshot,customer_phone_snapshot,customer_email_snapshot,created_at,updated_at').eq('business_id', id).order('created_at', { ascending: false }),
    ]);
    const firstError = customerRes.error || leadRes.error || catalogRes.error || conversationsRes.error || requestsRes.error;
    if (firstError) setError(firstError.message);
    setCustomers((customerRes.data || []) as Customer[]);
    setLeads((leadRes.data || []) as Lead[]);
    setCatalog((catalogRes.data || []) as CatalogItem[]);
    const conversationRows = (conversationsRes.data || []) as Conversation[];
    setConversations(conversationRows);\n    const requestRows = (requestsRes.data || []) as ServiceRequest[];\n    setServiceRequests(requestRows);\n    setRequestResponses((current) => ({ ...Object.fromEntries(requestRows.map((request) => [request.id, request.business_response || ''])), ...current }));
    setActiveConversationId((current) => conversationRows.some((c) => c.id === current) ? current : (conversationRows[0]?.id || ''));
    setLoading(false);
  }, []);

  useEffect(() => { void loadBusinesses(); }, [loadBusinesses]);
  useEffect(() => { void loadCRM(businessId); }, [businessId, loadCRM]);


  const loadConversations = useCallback(async () => {
    if (!userId || !profileRole) return;
    let query = supabase.from('conversations')
      .select('id,business_id,customer_id,customer_name,subject,status,last_message_at,created_at')
      .order('last_message_at', { ascending: false });
    query = profileRole === 'customer'
      ? query.eq('customer_id', userId)
      : businessId ? query.eq('business_id', businessId) : query.eq('business_id', '00000000-0000-0000-0000-000000000000');
    const { data, error: queryError } = await query;
    if (queryError) { setError(queryError.message); setConversations([]); setSelectedConversationId(''); return; }
    const rows = (data || []) as Conversation[];
    setConversations(rows);
    setSelectedConversationId((current) => rows.some((row) => row.id === current) ? current : (rows[0]?.id || ''));
  }, [userId, profileRole, businessId]);

  const loadConversationMessages = useCallback(async (conversationId: string) => {
    if (!conversationId) { setConversationMessages([]); return; }
    setMessagesLoading(true);
    const { data, error: queryError } = await supabase.from('conversation_messages')
      .select('id,conversation_id,sender_id,body,read_at,created_at')
      .eq('conversation_id', conversationId).order('created_at', { ascending: true });
    if (queryError) { setError(queryError.message); setConversationMessages([]); setMessagesLoading(false); return; }
    const rows = (data || []) as ConversationMessage[];
    setConversationMessages(rows);
    const unreadIds = rows.filter((message) => message.sender_id !== userId && !message.read_at).map((message) => message.id);
    if (unreadIds.length) {
      const { error: readError } = await supabase.from('conversation_messages')
        .update({ read_at: new Date().toISOString() }).in('id', unreadIds);
      if (readError) setError(readError.message);
    }
    setMessagesLoading(false);
  }, [userId]);

  useEffect(() => { void loadConversations(); }, [loadConversations]);
  useEffect(() => { void loadConversationMessages(selectedConversationId); }, [selectedConversationId, loadConversationMessages]);

  const sendConversationReply = async (event: React.FormEvent) => {
    event.preventDefault();
    const active = conversations.find((item) => item.id === selectedConversationId);
    if (!active || active.status !== 'open' || messageDraft.trim().length < 1) return;
    setSendingMessage(true); setError(''); setNotice('');
    const { error: sendError } = await supabase.from('conversation_messages').insert({
      conversation_id: active.id, sender_id: userId, body: messageDraft.trim(),
    });
    setSendingMessage(false);
    if (sendError) { setError(sendError.message); return; }
    setMessageDraft('');
    setNotice(pt ? 'Mensagem enviada.' : 'Message sent.');
    await loadConversationMessages(active.id);
    await loadConversations();
  };

  const activeCount = useMemo(() => customers.filter((c) => c.status === 'active').length, [customers]);

  const loadMessages = useCallback(async (conversationId: string) => {
    if (!conversationId) { setChatMessages([]); return; }
    setChatLoading(true);
    const { data, error: messageError } = await supabase.from('conversation_messages')
      .select('id,conversation_id,sender_id,body,read_at,created_at')
      .eq('conversation_id', conversationId).order('created_at', { ascending: true });
    if (messageError) setError(messageError.message);
    setChatMessages((data || []) as ChatMessage[]);
    setChatLoading(false);
  }, []);

  useEffect(() => { void loadMessages(activeConversationId); }, [activeConversationId, loadMessages]);

  const sendReply = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!activeConversationId || replyText.trim().length < 1) return;
    setSaving(true); setError(''); setNotice('');
    const { error: sendError } = await supabase.from('conversation_messages').insert({
      conversation_id: activeConversationId, sender_id: userId, body: replyText.trim()
    });
    setSaving(false);
    if (sendError) { setError(sendError.message); return; }
    setReplyText('');
    setNotice(pt ? 'Resposta enviada.' : 'Reply sent.');
    await loadMessages(activeConversationId);
    await loadCRM(businessId);
  };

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

  const updateServiceRequest = async (requestId: string, status: ServiceRequest['status']) => {\n    setSaving(true); setError(''); setNotice('');\n    const { error: updateError } = await supabase.from('customer_service_requests').update({ status, business_response: (requestResponses[requestId] || '').trim() || null, updated_at: new Date().toISOString() }).eq('id', requestId).eq('business_id', businessId);\n    setSaving(false);\n    if (updateError) { setError(updateError.message); return; }\n    setNotice(pt ? 'Pedido e resposta actualizados.' : 'Request and response updated.');\n    await loadCRM(businessId);\n  };\n\n  const updateLead = async (leadId: string, status: Lead['status']) => {
    setError(''); setNotice('');
    const { error: updateError } = await supabase.from('leads').update({ status }).eq('id', leadId).eq('business_id', businessId);
    if (updateError) { setError(updateError.message); return; }
    setNotice(pt ? 'Estado do contacto actualizado.' : 'Lead status updated.');
    await loadCRM(businessId);
  };

  if (!userId) return <section className="max-w-6xl mx-auto px-4 py-16 text-center"><h2 className="text-2xl font-serif font-bold text-[#0A192F] mb-3">CRM Empresarial</h2><p className="text-sm text-gray-600 mb-5">{pt ? 'Inicie sessão para gerir clientes, contactos e catálogo.' : 'Sign in to manage customers, leads and catalog.'}</p><button className={buttonClass} onClick={onOpenAuth}>{pt ? 'Iniciar sessão' : 'Sign in'}</button></section>;

  return <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
    <div className="mb-8"><p className="text-xs font-bold uppercase tracking-widest text-[#B18B22]">Angola Connect Africa Business</p><h1 className="text-3xl font-serif font-bold text-[#0A192F] mt-1">{profileRole === 'customer' ? (pt ? 'As minhas conversas' : 'My conversations') : (pt ? 'CRM & Gestão Comercial' : 'CRM & Business Management')}</h1><p className="text-sm text-gray-500 mt-2">{profileRole === 'customer' ? (pt ? 'Consulte e responda às mensagens das empresas com quem iniciou contacto.' : 'View and reply to messages from businesses you contacted.') : (pt ? 'Dados limitados às empresas da sua conta, protegidos pelas políticas RLS.' : 'Data is limited to businesses owned by your account and protected by RLS.')}</p></div>
    {error && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
    {notice && <div role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</div>}
    {profileRole !== 'customer' && <>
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
    </>}
    <div className="flex flex-wrap gap-2 mb-5">
      {profileRole !== 'customer' && ([{id:'leads',label:pt?'Leads':'Leads'},{id:'customers',label:pt?'Clientes':'Customers'},{id:'catalog',label:pt?'Produtos & Serviços':'Products & Services'}] as const).map((item) => <button key={item.id} onClick={() => setSection(item.id)} className={section===item.id ? 'rounded-xl bg-[#D4AF37] px-4 py-2 text-sm font-bold text-[#0A192F]' : 'rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-600'}>{item.label}</button>)}
      <button onClick={() => setSection('messages')} className={section==='messages' ? 'rounded-xl bg-[#D4AF37] px-4 py-2 text-sm font-bold text-[#0A192F]' : 'rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-600'}>{pt?'Comunicação':'Messages'} ({conversations.length})</button>
    </div>
    {section === 'messages' ? <div className="grid grid-cols-1 lg:grid-cols-[minmax(260px,0.85fr)_minmax(0,1.5fr)] gap-5">
      <aside className="rounded-2xl border border-gray-200 bg-white p-4">
        <h2 className="font-bold text-[#0A192F] mb-3">{pt?'Caixa de entrada':'Inbox'}</h2>
        {conversations.length === 0 ? <p className="text-sm text-gray-500 py-6">{pt?'Ainda não existem conversas. Quando um cliente contactar a empresa, a conversa aparecerá aqui.':'No conversations yet. Customer enquiries will appear here.'}</p> : <div className="space-y-2">
          {conversations.map((conversation) => <button type="button" key={conversation.id} onClick={() => setSelectedConversationId(conversation.id)} className={selectedConversationId===conversation.id ? 'w-full text-left rounded-xl border border-[#D4AF37] bg-amber-50 p-3' : 'w-full text-left rounded-xl border border-gray-100 hover:bg-gray-50 p-3'}>
            <span className="block text-sm font-semibold text-[#0A192F]">{conversation.subject || (pt?'Pedido de informação':'Information request')}</span>
            <span className="block text-xs text-gray-500 mt-1">{profileRole==='customer' ? (pt?'Empresa contactada':'Contacted business') : (conversation.customer_name || (pt?'Cliente':'Customer'))}</span>
            <span className="block text-[11px] text-gray-400 mt-1">{new Date(conversation.last_message_at || conversation.created_at).toLocaleString()}</span>
            <span className={conversation.status==='open' ? 'inline-block mt-2 rounded-full bg-emerald-50 text-emerald-700 px-2 py-0.5 text-[10px]' : 'inline-block mt-2 rounded-full bg-gray-100 text-gray-600 px-2 py-0.5 text-[10px]'}>{conversation.status==='open' ? (pt?'Aberta':'Open') : (pt?'Encerrada':'Closed')}</span>
          </button>)}
        </div>}
      </aside>
      <section className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5 min-h-[420px] flex flex-col">
        {selectedConversationId ? <>
          <div className="border-b border-gray-100 pb-3 mb-4"><h2 className="font-bold text-[#0A192F]">{conversations.find((item)=>item.id===selectedConversationId)?.subject || (pt?'Conversa':'Conversation')}</h2><p className="text-xs text-gray-500 mt-1">{pt?'Mensagens privadas entre o cliente e a empresa.':'Private messages between the customer and the business.'}</p></div>
          <div className="flex-1 space-y-3 overflow-y-auto max-h-[480px] pr-1">
            {messagesLoading ? <p className="text-sm text-gray-500">{pt?'A carregar mensagens…':'Loading messages…'}</p> : conversationMessages.map((message) => <div key={message.id} className={message.sender_id===userId ? 'flex justify-end' : 'flex justify-start'}><div className={message.sender_id===userId ? 'max-w-[85%] rounded-2xl rounded-br-sm bg-[#0A192F] text-white px-4 py-3' : 'max-w-[85%] rounded-2xl rounded-bl-sm bg-gray-100 text-gray-800 px-4 py-3'}><p className="text-sm whitespace-pre-wrap break-words">{message.body}</p><time className={message.sender_id===userId ? 'block text-[10px] text-gray-300 mt-2' : 'block text-[10px] text-gray-500 mt-2'}>{new Date(message.created_at).toLocaleString()}</time></div></div>)}
            {!messagesLoading && conversationMessages.length===0 && <p className="text-sm text-gray-500">{pt?'Ainda não há mensagens nesta conversa.':'No messages in this conversation yet.'}</p>}
          </div>
          {conversations.find((item)=>item.id===selectedConversationId)?.status==='open' ? <form onSubmit={sendConversationReply} className="mt-4 pt-4 border-t border-gray-100 flex gap-2 items-end"><textarea value={messageDraft} onChange={(e)=>setMessageDraft(e.target.value)} required minLength={1} maxLength={5000} rows={2} placeholder={pt?'Escreva uma resposta…':'Write a reply…'} className="flex-1 rounded-xl border border-gray-200 px-3 py-2.5 text-sm resize-y"/><button type="submit" disabled={sendingMessage || !messageDraft.trim()} className={buttonClass}>{sendingMessage?(pt?'A enviar…':'Sending…'):(pt?'Enviar':'Send')}</button></form> : <p className="mt-4 border-t border-gray-100 pt-4 text-xs text-gray-500">{pt?'Esta conversa está encerrada.':'This conversation is closed.'}</p>}
        </> : <div className="flex-1 flex items-center justify-center text-sm text-gray-400">{pt?'Seleccione uma conversa para consultar as mensagens.':'Select a conversation to view messages.'}</div>}
      </section>
    </div> : <>
    <div className="flex flex-wrap gap-2 mb-5">
      {([{id:'leads',label:pt?'Leads':'Leads'},{id:'customers',label:pt?'Clientes':'Customers'},{id:'catalog',label:pt?'Produtos & Serviços':'Products & Services'},{id:'requests',label:pt?'Pedidos de clientes':'Customer requests'},{id:'messages',label:pt?'Mensagens':'Messages'}] as const).map((item) => <button key={item.id} onClick={() => setSection(item.id)} className={section===item.id ? 'rounded-xl bg-[#D4AF37] px-4 py-2 text-sm font-bold text-[#0A192F]' : 'rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-600'}>{item.label}</button>)}
    </div>
    {loading ? <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-500">{pt?'A carregar dados…':'Loading data…'}</div> : !businessId ? null : <>
      {section==='leads' && <div className="space-y-3">{leads.length===0 ? <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">{pt?'Ainda não existem contactos recebidos.':'No incoming leads yet.'}</div> : leads.map((lead) => <article key={lead.id} className="rounded-2xl border border-gray-200 bg-white p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-bold text-[#0A192F]">{lead.contact_name}</h3><p className="text-xs text-gray-500 mt-1">{lead.contact_email || lead.contact_phone || lead.country || '—'} · {new Date(lead.created_at).toLocaleDateString()}</p></div><select aria-label={pt?'Estado do lead':'Lead status'} className="rounded-lg border border-gray-200 px-3 py-2 text-xs" value={lead.status} onChange={(e)=>void updateLead(lead.id,e.target.value as Lead['status'])}><option value="new">Novo</option><option value="contacted">Contactado</option><option value="qualified">Qualificado</option><option value="closed">Concluído</option><option value="spam">Spam</option></select></div>{lead.subject && <p className="text-sm font-semibold mt-3">{lead.subject}</p>}<p className="text-sm text-gray-600 mt-2 whitespace-pre-wrap">{lead.message}</p><p className="text-[11px] uppercase tracking-wide text-gray-400 mt-3">{lead.source} · {pt?'Prioridade':'Priority'}: {lead.priority}</p></article>)}</div>}
      {section==='customers' && <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-5"><div className="space-y-3">{customers.length===0 ? <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">{pt?'Ainda não existem clientes registados.':'No customers registered yet.'}</div> : customers.map((customer)=><article key={customer.id} className="rounded-2xl border border-gray-200 bg-white p-4"><div className="flex justify-between gap-3"><div><h3 className="font-bold text-[#0A192F]">{customer.full_name}</h3><p className="text-xs text-gray-500 mt-1">{customer.company_name || customer.email || customer.phone || '—'}</p></div><span className="text-[11px] rounded-full bg-emerald-50 text-emerald-700 px-3 py-1 h-fit">{customer.segment}</span></div></article>)}</div><form onSubmit={addCustomer} className="rounded-2xl border border-gray-200 bg-white p-5 space-y-3 h-fit"><h3 className="font-bold text-[#0A192F]">{pt?'Adicionar cliente':'Add customer'}</h3><input className={inputClass} required minLength={2} maxLength={160} value={customerName} onChange={(e)=>setCustomerName(e.target.value)} placeholder={pt?'Nome completo *':'Full name *'}/><input className={inputClass} type="email" value={customerEmail} onChange={(e)=>setCustomerEmail(e.target.value)} placeholder="Email"/><input className={inputClass} value={customerPhone} onChange={(e)=>setCustomerPhone(e.target.value)} placeholder={pt?'Telefone':'Phone'}/><button className={buttonClass+' w-full'} disabled={saving}>{saving?(pt?'A guardar…':'Saving…'):(pt?'Registar cliente':'Save customer')}</button></form></div>}
      {section==='requests' && <div className="space-y-4">
        {serviceRequests.length===0 ? <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">{pt?'Ainda não existem pedidos de clientes. Os pedidos enviados no perfil público aparecerão aqui.':'No customer requests yet. Requests sent from the public profile will appear here.'}</div> :
          serviceRequests.map((request)=><article key={request.id} className="rounded-2xl border border-gray-200 bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-widest text-[#B18B22]">{request.request_type==='purchase'?(pt?'Pedido de compra':'Purchase request'):request.request_type==='booking'?(pt?'Pedido de reserva':'Booking request'):(pt?'Pedido de informação':'Information request')}</p><h3 className="font-bold text-[#0A192F] mt-1">{request.customer_name_snapshot || (pt?'Cliente':'Customer')}</h3><p className="text-xs text-gray-500 mt-1">{request.item_name_snapshot || (pt?'Pedido geral':'General enquiry')} · {new Date(request.created_at).toLocaleString()}</p></div><span className="rounded-full bg-amber-50 text-amber-800 px-3 py-1 text-xs font-semibold">{request.status}</span></div>
            <p className="text-sm text-gray-700 whitespace-pre-wrap">{request.customer_message}</p>
            <div className="flex flex-wrap gap-3 text-xs text-gray-500">{request.customer_email_snapshot && <span>{request.customer_email_snapshot}</span>}{request.customer_phone_snapshot && <span>{request.customer_phone_snapshot}</span>}{request.quantity>1 && <span>{pt?'Quantidade':'Quantity'}: {request.quantity}</span>}</div>
            <textarea className={inputClass} rows={3} maxLength={4000} value={requestResponses[request.id] ?? request.business_response ?? ''} onChange={(e)=>setRequestResponses((current)=>({...current,[request.id]:e.target.value}))} placeholder={pt?'Escreva a resposta que o cliente poderá consultar…':'Write a response the customer can view…'} />
            <div className="flex flex-wrap items-center justify-between gap-3"><select className="rounded-lg border border-gray-200 px-3 py-2 text-sm" value={request.status} onChange={(e)=>setServiceRequests((current)=>current.map((item)=>item.id===request.id?{...item,status:e.target.value as ServiceRequest['status']}:item))}><option value="pending">{pt?'Pendente':'Pending'}</option><option value="confirmed">{pt?'Confirmado':'Confirmed'}</option><option value="rejected">{pt?'Recusado':'Rejected'}</option><option value="cancelled">{pt?'Cancelado':'Cancelled'}</option><option value="completed">{pt?'Concluído':'Completed'}</option></select><button type="button" className={buttonClass} disabled={saving} onClick={()=>void updateServiceRequest(request.id,request.status)}>{saving?(pt?'A guardar…':'Saving…'):(pt?'Guardar resposta':'Save response')}</button></div>
          </article>)}
      </div>}
      {section==='messages' && <div className="grid grid-cols-1 lg:grid-cols-[340px_minmax(0,1fr)] gap-5">
        <aside className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
          <div className="p-4 border-b border-gray-100"><h3 className="font-bold text-[#0A192F]">{pt?'Caixa de entrada':'Inbox'}</h3><p className="text-xs text-gray-500 mt-1">{conversations.length} {pt?'conversas':'conversations'}</p></div>
          {conversations.length===0 ? <p className="p-6 text-sm text-gray-500">{pt?'Ainda não recebeu mensagens. As mensagens enviadas pelo perfil público aparecerão aqui.':'No messages yet. Messages sent from the public profile will appear here.'}</p> : conversations.map((conversation)=><button key={conversation.id} type="button" onClick={()=>setActiveConversationId(conversation.id)} className={activeConversationId===conversation.id?'w-full text-left p-4 border-b border-gray-100 bg-[#D4AF37]/10':'w-full text-left p-4 border-b border-gray-100 hover:bg-gray-50'}>
            <p className="font-semibold text-sm text-[#0A192F]">{conversation.customer_name || (pt?'Cliente':'Customer')}</p><p className="text-xs text-gray-600 mt-1">{conversation.subject}</p><p className="text-[10px] text-gray-400 mt-2">{new Date(conversation.last_message_at || conversation.created_at).toLocaleString()}</p>
          </button>)}
        </aside>
        <div className="rounded-2xl border border-gray-200 bg-white min-h-[420px] flex flex-col">
          {!activeConversationId ? <div className="m-auto p-8 text-center text-sm text-gray-500">{pt?'Seleccione uma conversa para responder.':'Select a conversation to reply.'}</div> : <>
            <div className="p-4 border-b border-gray-100"><h3 className="font-bold text-[#0A192F]">{conversations.find(c=>c.id===activeConversationId)?.subject || (pt?'Conversa':'Conversation')}</h3><p className="text-xs text-gray-500 mt-1">{conversations.find(c=>c.id===activeConversationId)?.customer_name || (pt?'Cliente':'Customer')}</p></div>
            <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[460px]">
              {chatLoading ? <p className="text-sm text-gray-500">{pt?'A carregar mensagens…':'Loading messages…'}</p> : chatMessages.length===0 ? <p className="text-sm text-gray-500">{pt?'Ainda sem mensagens nesta conversa.':'No messages in this conversation yet.'}</p> : chatMessages.map((message)=><div key={message.id} className={message.sender_id===userId?'ml-auto max-w-[85%] rounded-2xl bg-[#0A192F] text-white p-3':'mr-auto max-w-[85%] rounded-2xl bg-gray-100 text-gray-800 p-3'}><p className="text-sm whitespace-pre-wrap">{message.body}</p><p className="text-[10px] opacity-60 mt-2">{new Date(message.created_at).toLocaleString()}</p></div>)}
            </div>
            <form onSubmit={sendReply} className="p-4 border-t border-gray-100 flex gap-2"><textarea value={replyText} onChange={(e)=>setReplyText(e.target.value)} rows={2} maxLength={4000} required placeholder={pt?'Escreva uma resposta…':'Write a reply…'} className={inputClass+' resize-y'}/><button type="submit" disabled={saving||!replyText.trim()} className={buttonClass}>{saving?(pt?'A enviar…':'Sending…'):(pt?'Enviar':'Send')}</button></form>
          </>}
        </div>
      </div>}
      {section==='catalog' && <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-5"><div className="space-y-3">{catalog.length===0 ? <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">{pt?'O catálogo ainda está vazio.':'The catalog is empty.'}</div> : catalog.map((item)=><article key={item.id} className="rounded-2xl border border-gray-200 bg-white p-4"><div className="flex justify-between gap-3"><div><span className="text-[10px] uppercase tracking-widest text-[#B18B22]">{item.item_type==='product'?(pt?'Produto':'Product'):(pt?'Serviço':'Service')}</span><h3 className="font-bold text-[#0A192F] mt-1">{item.name}</h3><p className="text-sm text-gray-600 mt-1">{item.description}</p></div><span className="text-[11px] rounded-full bg-blue-50 text-blue-700 px-3 py-1 h-fit">{item.availability}</span></div></article>)}</div><form onSubmit={addCatalogItem} className="rounded-2xl border border-gray-200 bg-white p-5 space-y-3 h-fit"><h3 className="font-bold text-[#0A192F]">{pt?'Adicionar ao catálogo':'Add catalog item'}</h3><select className={inputClass} value={itemType} onChange={(e)=>setItemType(e.target.value as 'product'|'service')}><option value="service">{pt?'Serviço':'Service'}</option><option value="product">{pt?'Produto':'Product'}</option></select><input className={inputClass} required minLength={2} maxLength={160} value={itemName} onChange={(e)=>setItemName(e.target.value)} placeholder={pt?'Nome *':'Name *'}/><textarea className={inputClass} required minLength={2} maxLength={3000} rows={4} value={itemDescription} onChange={(e)=>setItemDescription(e.target.value)} placeholder={pt?'Descrição *':'Description *'}/><p className="text-xs text-gray-500">{pt?'Preço sob consulta e disponibilidade mediante pedido por defeito.':'Quote-based pricing and on-request availability by default.'}</p><button className={buttonClass+' w-full'} disabled={saving}>{saving?(pt?'A guardar…':'Saving…'):(pt?'Adicionar item':'Add item')}</button></form></div>}
    </>}
    </>}
  </section>;
};
