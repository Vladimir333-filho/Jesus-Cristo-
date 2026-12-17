import React, { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

type Conversation = { id: string; business_id: string; customer_id: string; subject: string; status: string; customer_name: string | null; last_message_at: string; created_at: string };
type Message = { id: string; conversation_id: string; sender_id: string; body: string; read_at: string | null; created_at: string };
type BusinessLabel = { id: string; name: string };
type ServiceRequest = { id: string; business_id: string; request_type: 'inquiry'|'booking'|'purchase'; item_name_snapshot: string|null; quantity: number; customer_message: string; status: string; business_response: string|null; quoted_amount_aoa: number|null; created_at: string; updated_at: string };

const fieldClass = 'w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#123B66]/20';

export const CustomerMessagesPortal: React.FC<{ userId: string; lang: 'pt' | 'en' }> = ({ userId, lang }) => {
  const pt = lang === 'pt';
  const dateLocale = pt ? 'pt-AO' : 'en-GB';
  const [role, setRole] = useState('');
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [businessNames, setBusinessNames] = useState<Record<string, string>>({});
  const [activeId, setActiveId] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [reply, setReply] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadConversations = useCallback(async () => {
    if (!userId) { setLoading(false); return; }
    setLoading(true); setError('');
    const [profileRes, conversationRes, requestsRes] = await Promise.all([
      supabase.from('profiles').select('role').eq('id', userId).maybeSingle(),
      supabase.from('conversations').select('id,business_id,customer_id,subject,status,customer_name,last_message_at,created_at').eq('customer_id', userId).order('last_message_at', { ascending: false }),
      supabase.from('customer_service_requests').select('id,business_id,request_type,item_name_snapshot,quantity,customer_message,status,business_response,quoted_amount_aoa,created_at,updated_at').eq('customer_id', userId).order('created_at', { ascending: false })
    ]);
    if (profileRes.error || conversationRes.error || requestsRes.error) {
      setError((profileRes.error || conversationRes.error || requestsRes.error)?.message || (pt ? 'Falha ao carregar mensagens.' : 'Could not load messages.'));
      setLoading(false); return;
    }
    setRole(profileRes.data?.role || '');
    const rows = (conversationRes.data || []) as Conversation[];
    setConversations(rows);
    const requestRows = (requestsRes.data || []) as ServiceRequest[];
    setRequests(requestRows);
    setActiveId(current => rows.some(row => row.id === current) ? current : (rows[0]?.id || ''));
    const ids = Array.from(new Set([...rows.map(row => row.business_id), ...requestRows.map(row => row.business_id)]));
    if (ids.length) {
      const { data } = await supabase.from('businesses').select('id,name').in('id', ids);
      const map: Record<string,string> = {};
      ((data || []) as BusinessLabel[]).forEach(b => { map[b.id] = b.name; });
      setBusinessNames(map);
    } else setBusinessNames({});
    setLoading(false);
  }, [userId, pt]);

  const loadMessages = useCallback(async (conversationId: string) => {
    if (!conversationId) { setMessages([]); return; }
    const { data, error: messageError } = await supabase.from('conversation_messages')
      .select('id,conversation_id,sender_id,body,read_at,created_at')
      .eq('conversation_id', conversationId).order('created_at', { ascending: true });
    if (messageError) { setError(messageError.message); return; }
    const rows = (data || []) as Message[];
    setMessages(rows);
    const unreadIds = rows.filter(row => row.sender_id !== userId && !row.read_at).map(row => row.id);
    if (unreadIds.length) {
      const { error: readError } = await supabase.from('conversation_messages').update({ read_at: new Date().toISOString() }).in('id', unreadIds);
      if (readError) setError(readError.message);
    }
  }, [userId]);

  useEffect(() => { void loadConversations(); }, [loadConversations]);
  useEffect(() => { void loadMessages(activeId); }, [activeId, loadMessages]);

  useEffect(() => {
    if (!userId) return;
    const channel = supabase.channel(`customer-inbox-${userId}`)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'conversations',
        filter: `customer_id=eq.${userId}`
      }, () => { void loadConversations(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [userId, loadConversations]);

  // Keep the customer's request tracker in sync when a business updates a request.
  useEffect(() => {
    if (!userId || role !== 'customer') return;
    const channel = supabase.channel(`customer-requests-${userId}`)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'customer_service_requests',
        filter: `customer_id=eq.${userId}`
      }, () => { void loadConversations(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [userId, role, loadConversations]);

  useEffect(() => {
    if (!activeId) return;
    const channel = supabase.channel(`customer-messages-${userId}-${activeId}`)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'conversation_messages',
        filter: `conversation_id=eq.${activeId}`
      }, () => { void loadMessages(activeId); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [userId, activeId, loadMessages]);

  const refreshInbox = async () => {
    await loadConversations();
    if (activeId) await loadMessages(activeId);
  };

  const sendReply = async (event: React.FormEvent) => {
    event.preventDefault();
    const activeConversation = conversations.find(conversation => conversation.id === activeId);
    if (!activeId || activeConversation?.status !== 'open' || !reply.trim()) return;
    setSending(true); setError(''); setNotice('');
    const { error: sendError } = await supabase.from('conversation_messages').insert({ conversation_id: activeId, sender_id: userId, body: reply.trim() });
    setSending(false);
    if (sendError) { setError(sendError.message); return; }
    setReply('');
    setNotice(pt ? 'Mensagem enviada.' : 'Message sent.');
    await loadMessages(activeId);
    await loadConversations();
  };

  if (!userId) return <section className="max-w-6xl mx-auto px-4 py-16 text-center"><h1 className="text-2xl font-serif font-bold text-[#08234A]">{pt ? 'As minhas mensagens' : 'My messages'}</h1><p className="text-sm text-gray-600 mt-2">{pt ? 'Inicie sessão para consultar as suas conversas.' : 'Sign in to view your conversations.'}</p></section>;
  if (loading) return <section className="max-w-6xl mx-auto px-4 py-16 text-center text-sm text-gray-500">{pt ? 'A carregar conversas…' : 'Loading conversations…'}</section>;
  if (role !== 'customer') return <section className="max-w-6xl mx-auto px-4 py-16"><div className="rounded-2xl border border-amber-200 bg-amber-50 p-6"><h1 className="text-xl font-bold text-[#08234A]">{pt ? 'Mensagens de clientes' : 'Customer messages'}</h1><p className="text-sm text-gray-700 mt-2">{pt ? 'Esta caixa é destinada a contas Cliente. Se representa uma empresa, abra o CRM Empresarial e utilize o separador Mensagens para responder aos contactos recebidos.' : 'This inbox is for Customer accounts. If you represent a business, open Business CRM and use the Messages tab to reply to incoming contacts.'}</p></div></section>;

  return <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
    <div className="mb-7"><p className="text-xs font-bold uppercase tracking-widest text-[#C88700]">Angola Connect Africa Business</p><h1 className="text-3xl font-serif font-bold text-[#08234A] mt-1">{pt ? 'As minhas mensagens' : 'My messages'}</h1><p className="text-sm text-gray-500 mt-2">{pt ? 'Comunicação privada com empresas verificadas.' : 'Private communication with verified businesses.'}</p></div>
    {error && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
    {notice && <div role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</div>}
    <section className="mb-7">
      <h2 className="text-lg font-serif font-bold text-[#08234A] mb-3">{pt ? 'Pedidos comerciais e respostas' : 'Business requests and replies'}</h2>
      {requests.length === 0 ? <div className="rounded-xl border border-dashed border-gray-300 bg-white p-5 text-sm text-gray-500">{pt ? 'Ainda não enviou pedidos de informação, reserva ou compra.' : 'You have not submitted information, booking or purchase requests yet.'}</div> :
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">{requests.map(request => <article key={request.id} className="rounded-2xl border border-gray-200 bg-white p-4">
          <div className="flex items-start justify-between gap-3"><div><p className="text-[10px] uppercase tracking-wider font-bold text-[#C88700]">{request.request_type==='purchase'?(pt?'Pedido de compra':'Purchase request'):request.request_type==='booking'?(pt?'Pedido de reserva':'Booking request'):(pt?'Pedido de informação':'Information request')}</p><h3 className="font-bold text-[#08234A] mt-1">{businessNames[request.business_id] || (pt?'Empresa':'Business')}</h3><p className="text-xs text-gray-500 mt-1">{request.item_name_snapshot || (pt?'Pedido geral':'General request')} · {pt?'Quantidade':'Quantity'}: {request.quantity}</p></div><span className="text-[11px] rounded-full bg-amber-50 text-amber-800 px-2.5 py-1">{{pending:pt?'Pendente':'Pending',confirmed:pt?'Confirmado':'Confirmed',rejected:pt?'Recusado':'Rejected',cancelled:pt?'Cancelado':'Cancelled',completed:pt?'Concluído':'Completed'}[request.status as 'pending'|'confirmed'|'rejected'|'cancelled'|'completed'] || request.status}</span></div>
          <p className="text-sm text-gray-700 mt-3 whitespace-pre-wrap">{request.customer_message}</p>
          {request.business_response && <div className="mt-3 rounded-xl bg-emerald-50 border border-emerald-100 p-3"><p className="text-[10px] uppercase font-bold text-emerald-800">{pt?'Resposta da empresa':'Business response'}</p><p className="text-sm text-emerald-900 mt-1 whitespace-pre-wrap">{request.business_response}</p></div>}
          {request.quoted_amount_aoa != null && <p className="text-sm font-bold text-[#123B66] mt-3">{pt?'Orçamento':'Quote'}: {Number(request.quoted_amount_aoa).toLocaleString(dateLocale)} Kz</p>}
          <p className="text-[10px] text-gray-400 mt-3">{new Date(request.updated_at || request.created_at).toLocaleString(dateLocale)}</p>
        </article>)}</div>}
    </section>
    <div className="grid grid-cols-1 xl:grid-cols-[320px_minmax(0,1fr)] gap-5">
      <aside className="rounded-2xl border border-gray-200 bg-white max-h-72 overflow-y-auto xl:max-h-none">
        <div className="p-4 border-b border-gray-100 flex items-center justify-between gap-2"><span className="font-bold text-[#08234A]">{pt ? 'Conversas' : 'Conversations'} ({conversations.length})</span><button type="button" disabled={loading||sending} onClick={()=>void refreshInbox()} className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-[#08234A] disabled:opacity-50">{pt?'Actualizar':'Refresh'}</button></div>
        {conversations.length === 0 ? <p className="p-6 text-sm text-gray-500">{pt ? 'Ainda não iniciou nenhuma conversa. Visite o Directório e contacte uma empresa verificada.' : 'No conversations yet. Visit the Directory and contact a verified business.'}</p> : conversations.map(c => <button type="button" key={c.id} onClick={() => setActiveId(c.id)} className={activeId===c.id ? 'w-full text-left p-4 border-b border-gray-100 bg-[#F2A900]/10' : 'w-full text-left p-4 border-b border-gray-100 hover:bg-gray-50'}><p className="font-semibold text-sm text-[#08234A]">{businessNames[c.business_id] || (pt ? 'Empresa' : 'Business')}</p><p className="text-xs text-gray-600 mt-1">{c.subject}</p><p className="text-[10px] text-gray-400 mt-2">{new Date(c.last_message_at || c.created_at).toLocaleString(dateLocale)}</p></button>)}
      </aside>
      <div className="rounded-2xl border border-gray-200 bg-white min-h-[430px] flex flex-col">
        {!activeId ? <div className="m-auto p-8 text-center text-sm text-gray-500">{pt ? 'Seleccione uma conversa para consultar as mensagens.' : 'Select a conversation to view messages.'}</div> : <>
          <div className="p-4 border-b border-gray-100"><h2 className="font-bold text-[#08234A]">{businessNames[conversations.find(c=>c.id===activeId)?.business_id || ''] || (pt ? 'Empresa' : 'Business')}</h2><p className="text-xs text-gray-500 mt-1">{conversations.find(c=>c.id===activeId)?.subject}</p></div>
          <div className="flex-1 p-4 space-y-3 max-h-[480px] overflow-y-auto">
            {messages.length===0 ? <p className="text-sm text-gray-500">{pt ? 'Ainda sem mensagens.' : 'No messages yet.'}</p> : messages.map(m=><div key={m.id} className={m.sender_id===userId?'ml-auto max-w-[85%] rounded-2xl bg-[#08234A] text-white p-3':'mr-auto max-w-[85%] rounded-2xl bg-gray-100 text-gray-800 p-3'}><p className="text-sm whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{m.body}</p><p className="text-[10px] opacity-60 mt-2">{new Date(m.created_at).toLocaleString(dateLocale)}</p></div>)}
          </div>
          {conversations.find(c=>c.id===activeId)?.status === 'open'
            ? <form onSubmit={sendReply} className="p-4 border-t border-gray-100 flex flex-col sm:flex-row gap-2"><textarea className={fieldClass+' resize-y min-w-0 flex-1'} rows={2} required maxLength={4000} value={reply} onChange={e=>setReply(e.target.value)} placeholder={pt ? 'Escreva uma mensagem…' : 'Write a message…'} /><button type="submit" disabled={sending||!reply.trim()} className="w-full sm:w-auto shrink-0 rounded-xl bg-[#08234A] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">{sending ? (pt?'A enviar…':'Sending…') : (pt?'Enviar':'Send')}</button></form>
            : <p className="p-4 border-t border-gray-100 text-xs text-gray-500">{pt ? 'Esta conversa está arquivada ou bloqueada. Não é possível enviar novas mensagens.' : 'This conversation is archived or blocked. New messages cannot be sent.'}</p>}
        </>}
      </div>
    </div>
  </section>;
};
