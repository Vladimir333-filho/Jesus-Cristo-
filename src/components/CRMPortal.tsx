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
type Conversation = { id: string; business_id: string; customer_id: string; customer_name: string | null; subject: string; status: 'open' | 'archived' | 'blocked'; last_message_at: string; created_at: string };
type ChatMessage = { id: string; conversation_id: string; sender_id: string; body: string; read_at: string | null; created_at: string };
type ServiceRequest = { id: string; business_id: string; customer_id: string; catalog_item_id: string | null; request_type: 'inquiry' | 'booking' | 'purchase'; item_name_snapshot: string | null; quantity: number; customer_message: string; status: 'pending' | 'confirmed' | 'rejected' | 'cancelled' | 'completed'; business_response: string | null; quoted_amount_aoa: number | null; customer_name_snapshot: string | null; customer_phone_snapshot: string | null; customer_email_snapshot: string | null; created_at: string; updated_at: string };
type CatalogItem = {
  id: string; business_id: string; item_type: 'product' | 'service'; name: string;
  description: string; category: string | null; price_aoa: number | null;
  price_mode: 'fixed' | 'from' | 'quote'; availability: 'available' | 'unavailable' | 'on_request';
  created_at: string;
};
type CRMInteraction = { id: string; business_id: string; customer_id?: string; lead_id?: string; interaction_type: string; summary: string; next_action: string | null; interaction_at?: string; follow_up_at?: string | null; created_at: string; };
type CustomerTask = {
  id: string; business_id: string; customer_id: string | null; title: string;
  description: string | null; task_type: 'call' | 'email' | 'whatsapp' | 'meeting' | 'follow_up' | 'renewal' | 'other';
  priority: 'low' | 'normal' | 'high' | 'urgent'; status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  due_at: string; completed_at: string | null; created_at: string;
};

const inputClass = 'w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#123B66]/20 focus:border-[#123B66]';
const buttonClass = 'rounded-xl bg-[#08234A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#123B66] disabled:opacity-50';

export const CRMPortal: React.FC<{ userId: string; lang: 'pt' | 'en'; onOpenAuth: () => void }> = ({ userId, lang, onOpenAuth }) => {
  const pt = lang === 'pt';
  const dateLocale = pt ? 'pt-AO' : 'en-GB';
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [businessId, setBusinessId] = useState('');
  const [profileRole, setProfileRole] = useState<string | null>(null);
  const [businessNames, setBusinessNames] = useState<Record<string, string>>({});
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>([]);
  const [tasks, setTasks] = useState<CustomerTask[]>([]);
  const [customerInteractions, setCustomerInteractions] = useState<CRMInteraction[]>([]);
  const [leadInteractions, setLeadInteractions] = useState<CRMInteraction[]>([]);
  const [customerInteractionDrafts, setCustomerInteractionDrafts] = useState<Record<string,string>>({});
  const [leadInteractionDrafts, setLeadInteractionDrafts] = useState<Record<string,string>>({});
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDescription, setTaskDescription] = useState('');
  const [taskDueAt, setTaskDueAt] = useState('');
  const [taskCustomerId, setTaskCustomerId] = useState('');
  const [taskType, setTaskType] = useState<CustomerTask['task_type']>('follow_up');
  const [taskPriority, setTaskPriority] = useState<CustomerTask['priority']>('normal');
  const [requestResponses, setRequestResponses] = useState<Record<string, string>>({});
  const [requestQuotes, setRequestQuotes] = useState<Record<string, string>>({});
  const [activeConversationId, setActiveConversationId] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [replyText, setReplyText] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [section, setSection] = useState<'leads' | 'customers' | 'catalog' | 'requests' | 'messages' | 'tasks'>('leads');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEdits, setCustomerEdits] = useState<Record<string, Partial<Pick<Customer,'full_name'|'email'|'phone'>>>>({});
  const [catalogEdits, setCatalogEdits] = useState<Record<string, Partial<Pick<CatalogItem,'name'|'description'|'price_aoa'|'price_mode'>>>>({});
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
    if (role !== 'business_owner') {
      setBusinesses([]); setBusinessId(''); setLoading(false); return;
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
    if (!id) {
      setCustomers([]);
      setLeads([]);
      setCatalog([]);
      setServiceRequests([]);
      setTasks([]);
      setCustomerInteractions([]); setLeadInteractions([]);
      if (profileRole === 'customer') {
        setLoading(true);
        setError('');
        const [conversationResult, requestResult] = await Promise.all([
          supabase.from('conversations')
            .select('id,business_id,customer_id,customer_name,subject,status,last_message_at,created_at')
            .eq('customer_id', userId)
            .order('last_message_at', { ascending: false }),
          supabase.from('customer_service_requests')
            .select('id,business_id,customer_id,catalog_item_id,request_type,item_name_snapshot,quantity,customer_message,status,business_response,quoted_amount_aoa,customer_name_snapshot,customer_phone_snapshot,customer_email_snapshot,created_at,updated_at')
            .eq('customer_id', userId)
            .order('created_at', { ascending: false }),
        ]);
        if (conversationResult.error) setError(conversationResult.error.message);
        if (requestResult.error) setError(requestResult.error.message);
        const conversationRows = (conversationResult.data || []) as Conversation[];
        const requestRows = (requestResult.data || []) as ServiceRequest[];
        setConversations(conversationRows);
        setServiceRequests(requestRows);
        const businessIds = Array.from(new Set([
          ...conversationRows.map((conversation) => conversation.business_id),
          ...requestRows.map((request) => request.business_id),
        ]));
        if (businessIds.length) {
          const { data: publicBusinesses, error: businessNamesError } = await supabase
            .from('businesses').select('id,name').in('id', businessIds);
          if (businessNamesError) setError(businessNamesError.message);
          setBusinessNames(Object.fromEntries(
            (publicBusinesses || []).map((business: { id: string; name: string }) => [business.id, business.name])
          ));
        } else {
          setBusinessNames({});
        }
        setActiveConversationId((current) =>
          conversationRows.some((conversation) => conversation.id === current)
            ? current
            : (conversationRows[0]?.id || '')
        );
      } else {
        setConversations([]);
        setActiveConversationId('');
        setBusinessNames({});
      }
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    const [customerRes, leadRes, catalogRes, conversationsRes, requestsRes, tasksRes, customerInteractionsRes, leadInteractionsRes] = await Promise.all([
      supabase.from('business_customers')
        .select('id,business_id,full_name,company_name,email,phone,country,status,segment,created_at')
        .eq('business_id', id).order('created_at', { ascending: false }),
      supabase.from('leads')
        .select('id,business_id,contact_name,contact_email,contact_phone,country,subject,message,source,status,priority,follow_up_at,created_at')
        .eq('business_id', id).order('created_at', { ascending: false }),
      supabase.from('business_catalog_items')
        .select('id,business_id,item_type,name,description,category,price_aoa,price_mode,availability,created_at')
        .eq('business_id', id).order('created_at', { ascending: false }),
      supabase.from('conversations')
        .select('id,business_id,customer_id,customer_name,subject,status,last_message_at,created_at')
        .eq('business_id', id).order('last_message_at', { ascending: false }),
      supabase.from('customer_service_requests')
        .select('id,business_id,customer_id,catalog_item_id,request_type,item_name_snapshot,quantity,customer_message,status,business_response,quoted_amount_aoa,customer_name_snapshot,customer_phone_snapshot,customer_email_snapshot,created_at,updated_at')
        .eq('business_id', id).order('created_at', { ascending: false }),
      supabase.from('business_customer_tasks')
        .select('id,business_id,customer_id,title,description,task_type,priority,status,due_at,completed_at,created_at')
        .eq('business_id', id).order('due_at', { ascending: true }),
      supabase.from('business_customer_interactions').select('id,business_id,customer_id,interaction_type,summary,next_action,interaction_at,created_at').eq('business_id', id).order('interaction_at', { ascending: false }),
      supabase.from('business_lead_interactions').select('id,business_id,lead_id,interaction_type,summary,next_action,follow_up_at,created_at').eq('business_id', id).order('created_at', { ascending: false }),
    ]);
    const firstError = customerRes.error || leadRes.error || catalogRes.error || conversationsRes.error || requestsRes.error || tasksRes.error || customerInteractionsRes.error || leadInteractionsRes.error;
    if (firstError) setError(firstError.message);
    setCustomers((customerRes.data || []) as Customer[]);
    setLeads((leadRes.data || []) as Lead[]);
    setCatalog((catalogRes.data || []) as CatalogItem[]);
    const conversationRows = (conversationsRes.data || []) as Conversation[];
    const requestRows = (requestsRes.data || []) as ServiceRequest[];
    setConversations(conversationRows);
    setServiceRequests(requestRows);
    setTasks((tasksRes.data || []) as CustomerTask[]);
    setCustomerInteractions((customerInteractionsRes.data || []) as CRMInteraction[]);
    setLeadInteractions((leadInteractionsRes.data || []) as CRMInteraction[]);
    setRequestResponses(Object.fromEntries(requestRows.map((request) => [request.id, request.business_response || ''])));
    setRequestQuotes(Object.fromEntries(requestRows.map((request) => [request.id, request.quoted_amount_aoa == null ? '' : String(request.quoted_amount_aoa)])));
    setActiveConversationId((current) =>
      conversationRows.some((conversation) => conversation.id === current)
        ? current
        : (conversationRows[0]?.id || '')
    );
    setLoading(false);
  }, [profileRole, userId]);

  useEffect(() => { void loadBusinesses(); }, [loadBusinesses]);
  useEffect(() => { void loadCRM(businessId); }, [businessId, profileRole, loadCRM]);


  const activeCount = useMemo(() => customers.filter((c) => c.status === 'active').length, [customers]);
  const serviceRequestStatusLabel = (status: ServiceRequest['status']) => ({
    pending: pt ? 'Pendente' : 'Pending',
    confirmed: pt ? 'Confirmado' : 'Confirmed',
    rejected: pt ? 'Recusado' : 'Rejected',
    cancelled: pt ? 'Cancelado' : 'Cancelled',
    completed: pt ? 'Concluído' : 'Completed',
  }[status]);

  const loadMessages = useCallback(async (conversationId: string) => {
    if (!conversationId) { setChatMessages([]); return; }
    setChatLoading(true);
    const { data, error: messageError } = await supabase.from('conversation_messages')
      .select('id,conversation_id,sender_id,body,read_at,created_at')
      .eq('conversation_id', conversationId).order('created_at', { ascending: true });
    if (messageError) { setError(messageError.message); setChatMessages([]); setChatLoading(false); return; }
    const rows = (data || []) as ChatMessage[];
    setChatMessages(rows);
    const unreadIds = rows.filter((message) => message.sender_id !== userId && !message.read_at).map((message) => message.id);
    if (unreadIds.length) {
      const { error: readError } = await supabase.from('conversation_messages')
        .update({ read_at: new Date().toISOString() }).in('id', unreadIds);
      if (readError) setError(readError.message);
    }
    setChatLoading(false);
  }, [userId]);

  useEffect(() => { void loadMessages(activeConversationId); }, [activeConversationId, loadMessages]);

  useEffect(() => {
    if (!userId || (profileRole !== 'customer' && !businessId)) return;
    const channel = supabase.channel(`crm-inbox-${userId}-${businessId || 'customer'}`)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'conversations',
        filter: profileRole === 'customer' ? `customer_id=eq.${userId}` : `business_id=eq.${businessId}`
      }, () => { void loadCRM(businessId); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [userId, profileRole, businessId, loadCRM]);

  useEffect(() => {
    if (!activeConversationId) return;
    const channel = supabase.channel(`crm-messages-${userId}-${activeConversationId}`)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'conversation_messages',
        filter: `conversation_id=eq.${activeConversationId}`
      }, () => { void loadMessages(activeConversationId); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [userId, activeConversationId, loadMessages]);

  const refreshInbox = async () => {
    await loadCRM(businessId);
    if (activeConversationId) await loadMessages(activeConversationId);
  };

  const sendReply = async (event: React.FormEvent) => {
    event.preventDefault();
    const activeConversation = conversations.find((conversation) => conversation.id === activeConversationId);
    if (!activeConversationId || activeConversation?.status !== 'open' || replyText.trim().length < 1) return;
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

  const reopenConversation = async (conversationId: string) => {
    setSaving(true); setError(''); setNotice('');
    const { data: updatedConversation, error: updateError } = await supabase.from('conversations')
      .update({ status: 'open', updated_at: new Date().toISOString() })
      .eq('id', conversationId).eq('business_id', businessId).select('id').maybeSingle();
    setSaving(false);
    if (updateError) { setError(updateError.message); return; }
    if (!updatedConversation) { setError(pt ? 'Não foi possível reabrir esta conversa.' : 'This conversation could not be reopened.'); return; }
    setNotice(pt ? 'Conversa reaberta. Já pode responder ao cliente.' : 'Conversation reopened. You can now reply to the customer.');
    await loadCRM(businessId);
  };

  const archiveConversation = async (conversationId: string) => {
    setSaving(true); setError(''); setNotice('');
    const { data: updatedConversation, error: updateError } = await supabase.from('conversations')
      .update({ status: 'archived', updated_at: new Date().toISOString() })
      .eq('id', conversationId).eq('business_id', businessId).select('id').maybeSingle();
    setSaving(false);
    if (updateError) { setError(updateError.message); return; }
    if (!updatedConversation) { setError(pt ? 'Não foi possível arquivar esta conversa.' : 'This conversation could not be archived.'); return; }
    setReplyText('');
    setNotice(pt ? 'Conversa arquivada. Pode reabri-la quando necessário.' : 'Conversation archived. You can reopen it when needed.');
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

  const addCustomerInteraction = async (customerId: string) => {
    const summary = (customerInteractionDrafts[customerId] || '').trim();
    if (!businessId || summary.length < 2) return;
    setSaving(true); setError(''); setNotice('');
    const { error: insertError } = await supabase.from('business_customer_interactions').insert({ business_id: businessId, customer_id: customerId, interaction_type: 'note', summary });
    setSaving(false);
    if (insertError) { setError(insertError.message); return; }
    setCustomerInteractionDrafts((current)=>({...current,[customerId]:''}));
    setNotice(pt ? 'Interacção registada no histórico.' : 'Interaction added to history.');
    await loadCRM(businessId);
  };

  const addLeadInteraction = async (leadId: string) => {
    const summary = (leadInteractionDrafts[leadId] || '').trim();
    if (!businessId || summary.length < 2) return;
    setSaving(true); setError(''); setNotice('');
    const { error: insertError } = await supabase.from('business_lead_interactions').insert({ business_id: businessId, lead_id: leadId, interaction_type: 'note', summary });
    setSaving(false);
    if (insertError) { setError(insertError.message); return; }
    setLeadInteractionDrafts((current)=>({...current,[leadId]:''}));
    setNotice(pt ? 'Interacção registada no histórico do lead.' : 'Interaction added to lead history.');
    await loadCRM(businessId);
  };

  const addTask = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!businessId || taskTitle.trim().length < 2 || !taskDueAt) return;
    setSaving(true); setError(''); setNotice('');
    const { error: insertError } = await supabase.from('business_customer_tasks').insert({
      business_id: businessId,
      customer_id: taskCustomerId || null,
      title: taskTitle.trim(),
      description: taskDescription.trim() || null,
      task_type: taskType,
      priority: taskPriority,
      status: 'pending',
      due_at: new Date(taskDueAt).toISOString(),
    });
    setSaving(false);
    if (insertError) { setError(insertError.message); return; }
    setTaskTitle(''); setTaskDescription(''); setTaskDueAt(''); setTaskCustomerId('');
    setTaskType('follow_up'); setTaskPriority('normal');
    setNotice(pt ? 'Tarefa criada com sucesso.' : 'Task created successfully.');
    await loadCRM(businessId);
  };

  const updateTaskStatus = async (taskId: string, status: CustomerTask['status']) => {
    setSaving(true); setError(''); setNotice('');
    const { data: updatedTask, error: updateError } = await supabase.from('business_customer_tasks')
      .update({ status, completed_at: status === 'completed' ? new Date().toISOString() : null, updated_at: new Date().toISOString() })
      .eq('id', taskId).eq('business_id', businessId).select('id').maybeSingle();
    setSaving(false);
    if (updateError) { setError(updateError.message); return; }
    if (!updatedTask) { setError(pt ? 'Não foi possível actualizar a tarefa.' : 'The task could not be updated.'); return; }
    setNotice(pt ? 'Estado da tarefa actualizado.' : 'Task status updated.');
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

  const updateServiceRequest = async (requestId: string, status: ServiceRequest['status']) => {
    setSaving(true); setError(''); setNotice('');
    const rawQuote = (requestQuotes[requestId] || '').trim();
    const quoteValue = rawQuote === '' ? null : Number(rawQuote);
    if (quoteValue !== null && (!Number.isFinite(quoteValue) || quoteValue < 0)) {
      setError(pt ? 'Indique um orçamento válido em Kz.' : 'Enter a valid quote amount in AOA.');
      setSaving(false); return;
    }
    const responseText = (requestResponses[requestId] || '').trim();
    const currentRequest = serviceRequests.find((request) => request.id === requestId);
    const responseChanged = responseText !== (currentRequest?.business_response || '');
    const quoteChanged = quoteValue !== (currentRequest?.quoted_amount_aoa ?? null);
    const { data: updatedRequest, error: updateError } = await supabase.from('customer_service_requests').update({
      status,
      business_response: responseText || null,
      quoted_amount_aoa: quoteValue,
      updated_at: new Date().toISOString()
    }).eq('id', requestId).eq('business_id', businessId).select('id').maybeSingle();
    if (updateError) { setSaving(false); setError(updateError.message); return; }
    if (!updatedRequest) { setSaving(false); setError(pt ? 'Não foi possível actualizar o pedido. Verifique as permissões da empresa.' : 'The request was not updated. Check the business permissions.'); return; }

    // Mirror a changed customer-facing reply/quote into the same private conversation.
    let inboxSynced = true;
    const hasCustomerFacingReply = Boolean(responseText || quoteValue !== null);
    if ((responseChanged || quoteChanged) && hasCustomerFacingReply) {
      try {
        const { data: conversation, error: conversationError } = await supabase.from('conversations')
          .select('id,status').eq('business_id', businessId).eq('customer_id', currentRequest?.customer_id || '').maybeSingle();
        if (conversationError) throw conversationError;
        if (conversation?.id && conversation.status === 'open') {
          const replyParts = [
            responseText,
            quoteValue !== null ? (pt ? 'Orçamento: ' : 'Quote: ') + Number(quoteValue).toLocaleString(pt ? 'pt-AO' : 'en-GB') + ' Kz' : '',
          ].filter(Boolean);
          const { error: messageError } = await supabase.from('conversation_messages').insert({
            conversation_id: conversation.id,
            sender_id: userId,
            body: (pt ? 'Resposta ao pedido comercial:\n\n' : 'Reply to your business request:\n\n') + replyParts.join('\n\n'),
          });
          if (messageError) throw messageError;
        } else {
          inboxSynced = false;
        }
      } catch (syncError) {
        inboxSynced = false;
        console.error('Business response inbox sync failed:', syncError);
      }
    }
    setSaving(false);
    setNotice(responseChanged || quoteChanged
      ? (!hasCustomerFacingReply
        ? (pt ? 'Pedido actualizado. A resposta/orçamento foi removido; o cliente verá a alteração no acompanhamento do pedido.' : 'Request updated. The reply/quote was cleared; the customer will see the change in the request tracker.')
        : inboxSynced
          ? (pt ? 'Pedido actualizado. A resposta e/ou o orçamento foram enviados para a conversa do cliente.' : 'Request updated. The changed reply and/or quote were sent to the customer conversation.')
          : (pt ? 'Pedido actualizado, mas a resposta não foi sincronizada com a conversa. O cliente continua a poder consultar a resposta no pedido.' : 'Request updated, but the reply could not be synced to the conversation. The customer can still view the response on the request.'))
      : (pt ? 'Estado do pedido actualizado.' : 'Request status updated.'));
    await loadCRM(businessId);
  };

  const updateCustomer = async (customerId: string, changes: Partial<Pick<Customer, 'status' | 'segment' | 'full_name' | 'email' | 'phone'>>) => {
    setSaving(true); setError(''); setNotice('');
    const { data: updatedCustomer, error: updateError } = await supabase.from('business_customers').update(changes)
      .eq('id', customerId).eq('business_id', businessId).select('id').maybeSingle();
    setSaving(false);
    if (updateError) { setError(updateError.message); return; }
    if (!updatedCustomer) { setError(pt ? 'Não foi possível actualizar este cliente.' : 'This customer could not be updated.'); return; }
    setNotice(pt ? 'Dados do cliente actualizados.' : 'Customer details updated.');
    await loadCRM(businessId);
  };

  const saveCustomerDetails = async (customer: Customer) => {
    const draft = customerEdits[customer.id] || {};
    const fullName = (draft.full_name ?? customer.full_name).trim();
    if (fullName.length < 2) { setError(pt?'O nome deve ter pelo menos 2 caracteres.':'Name must contain at least 2 characters.'); return; }
    const email = (draft.email ?? customer.email ?? '').trim();
    if (email && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) { setError(pt?'Indique um email válido.':'Enter a valid email.'); return; }
    await updateCustomer(customer.id,{full_name:fullName,email:email||null,phone:(draft.phone ?? customer.phone ?? '').trim()||null});
    setCustomerEdits((current)=>{const next={...current};delete next[customer.id];return next;});
  };

  const updateCatalogAvailability = async (itemId: string, availability: CatalogItem['availability']) => {
    setSaving(true); setError(''); setNotice('');
    const { data: updatedItem, error: updateError } = await supabase.from('business_catalog_items').update({ availability, updated_at: new Date().toISOString() })
      .eq('id', itemId).eq('business_id', businessId).select('id').maybeSingle();
    setSaving(false);
    if (updateError) { setError(updateError.message); return; }
    if (!updatedItem) { setError(pt ? 'Não foi possível actualizar este item do catálogo.' : 'This catalogue item could not be updated.'); return; }
    setNotice(pt ? 'Disponibilidade do catálogo actualizada.' : 'Catalogue availability updated.');
    await loadCRM(businessId);
  };

  const saveCatalogDetails = async (item: CatalogItem) => {
    const draft = catalogEdits[item.id] || {};
    const name = (draft.name ?? item.name).trim();
    const description = (draft.description ?? item.description).trim();
    const price = draft.price_aoa === undefined ? item.price_aoa : draft.price_aoa;
    if (name.length < 2 || description.length < 2 || (price !== null && (!Number.isFinite(Number(price)) || Number(price) < 0))) { setError(pt?'Verifique o nome, descrição e preço.':'Check the name, description and price.'); return; }
    setSaving(true); setError(''); setNotice('');
    const {data,error:updateError}=await supabase.from('business_catalog_items').update({name,description,price_aoa:price,price_mode:draft.price_mode ?? item.price_mode,updated_at:new Date().toISOString()}).eq('id',item.id).eq('business_id',businessId).select('id').maybeSingle();
    setSaving(false);
    if(updateError){setError(updateError.message);return;}
    if(!data){setError(pt?'Não foi possível guardar o item.':'The item could not be saved.');return;}
    setCatalogEdits((current)=>{const next={...current};delete next[item.id];return next;});
    setNotice(pt?'Item do catálogo actualizado.':'Catalog item updated.');
    await loadCRM(businessId);
  };

  const updateLead = async (leadId: string, status: Lead['status']) => {
    setSaving(true); setError(''); setNotice('');
    const { data: updatedLead, error: updateError } = await supabase.from('leads').update({ status }).eq('id', leadId).eq('business_id', businessId).select('id').maybeSingle();
    setSaving(false);
    if (updateError) { setError(updateError.message); return; }
    if (!updatedLead) { setError(pt ? 'Não foi possível actualizar este contacto.' : 'This lead could not be updated.'); return; }
    const { error: historyError } = await supabase.from('business_lead_interactions').insert({ business_id: businessId, lead_id: leadId, interaction_type: 'status_change', summary: pt ? `Estado alterado para ${status}.` : `Status changed to ${status}.` });
    if (historyError) setError(pt ? `Estado actualizado, mas o histórico não foi registado: ${historyError.message}` : `Status updated, but history could not be recorded: ${historyError.message}`);
    else setNotice(pt ? 'Estado e histórico do contacto actualizados.' : 'Lead status and history updated.');
    await loadCRM(businessId);
  };

  if (!userId) return <section className="max-w-6xl mx-auto px-4 py-16 text-center"><h2 className="text-2xl font-serif font-bold text-[#08234A] mb-3">CRM Empresarial</h2><p className="text-sm text-gray-600 mb-5">{pt ? 'Inicie sessão para gerir clientes, contactos e catálogo.' : 'Sign in to manage customers, leads and catalog.'}</p><button className={buttonClass} onClick={onOpenAuth}>{pt ? 'Iniciar sessão' : 'Sign in'}</button></section>;

  if (!loading && profileRole !== 'business_owner') {
    return <section className="max-w-5xl mx-auto px-4 py-16">
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-7">
        <h1 className="text-xl font-bold text-[#08234A]">{pt ? 'Acesso reservado ao gestor de empresas' : 'Business manager access only'}</h1>
        <p className="text-sm text-gray-700 mt-2">{pt ? 'O CRM Empresarial contém ferramentas internas de gestão de empresas, clientes, leads, catálogo e tarefas. A sua conta não tem permissões para esta área. Utilize o painel correspondente ao seu perfil.' : 'Business CRM contains internal tools for managing companies, customers, leads, catalogues and tasks. Your account is not authorised for this area. Please use the dashboard for your profile.'}</p>
      </div>
    </section>;
  }

  const isCustomer = false;
  const statusLabel = (status: ServiceRequest['status']) => {
    const labels: Record<ServiceRequest['status'], string> = {
      pending: pt ? 'Pendente' : 'Pending',
      confirmed: pt ? 'Confirmado' : 'Confirmed',
      rejected: pt ? 'Recusado' : 'Rejected',
      cancelled: pt ? 'Cancelado' : 'Cancelled',
      completed: pt ? 'Concluído' : 'Completed',
    };
    return labels[status];
  };

  return <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
    <div className="mb-8">
      <p className="text-xs font-bold uppercase tracking-widest text-[#C88700]">Angola Connect Africa Business</p>
      <h1 className="text-3xl font-serif font-bold text-[#08234A] mt-1">{isCustomer ? (pt ? 'As minhas conversas e pedidos' : 'My conversations and requests') : (pt ? 'CRM & Gestão Comercial' : 'CRM & Business Management')}</h1>
      <p className="text-sm text-gray-500 mt-2">{isCustomer ? (pt ? 'Consulte as conversas e acompanhe pedidos enviados às empresas.' : 'View conversations and track requests sent to businesses.') : (pt ? 'Dados limitados às empresas da sua conta, protegidos pelas políticas RLS.' : 'Data is limited to businesses owned by your account and protected by RLS.')}</p>
    </div>
    {error && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
    {notice && <div role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</div>}

    {!isCustomer && <div className="space-y-5 mb-6">
      <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
        <label className="block text-xs font-bold uppercase text-gray-500 mb-2">{pt ? 'Empresa em gestão' : 'Business workspace'}</label>
        <select className={inputClass} value={businessId} onChange={(e) => setBusinessId(e.target.value)} disabled={loading || businesses.length === 0}>
          {businesses.length === 0 && <option value="">{pt ? 'Nenhuma empresa associada à sua conta' : 'No business associated with your account'}</option>}
          {businesses.map((business) => <option key={business.id} value={business.id}>{business.name}</option>)}
        </select>
        {businesses.length === 0 && !loading && <p className="text-xs text-gray-500 mt-2">{pt ? 'Registe primeiro uma empresa no módulo Registo & Verificação.' : 'Register a business first in Registration & Verification.'}</p>}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[{label:pt?'Leads recebidos':'Incoming leads',value:leads.length},{label:pt?'Clientes activos':'Active customers',value:activeCount},{label:pt?'Itens no catálogo':'Catalog items',value:catalog.length}].map((item) => <div key={item.label} className="rounded-2xl bg-[#08234A] text-white p-5"><p className="text-xs text-gray-300">{item.label}</p><p className="text-3xl font-bold text-[#F2A900] mt-2">{item.value}</p></div>)}
      </div>
    </div>}

    <div className="flex flex-wrap gap-2 mb-5">
      {!isCustomer && <>
        {([{id:'leads',label:pt?'Leads':'Leads'},{id:'customers',label:pt?'Clientes':'Customers'},{id:'catalog',label:pt?'Produtos & Serviços':'Products & Services'},{id:'tasks',label:pt?'Tarefas & Seguimentos':'Tasks & Follow-ups'}] as const).map((item) => <button key={item.id} onClick={() => setSection(item.id)} className={section===item.id ? 'rounded-xl bg-[#F2A900] px-4 py-2 text-sm font-bold text-[#08234A]' : 'rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-600'}>{item.label}{item.id==='tasks' ? ` (${tasks.filter(task=>task.status!=='completed'&&task.status!=='cancelled').length})` : ''}</button>)}
      </>}
      <button onClick={() => setSection('requests')} className={section==='requests' ? 'rounded-xl bg-[#F2A900] px-4 py-2 text-sm font-bold text-[#08234A]' : 'rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-600'}>{isCustomer ? (pt?'Pedidos comerciais':'Business requests') : (pt?'Pedidos de clientes':'Customer requests')} ({serviceRequests.length})</button>
      <button onClick={() => setSection('messages')} className={section==='messages' ? 'rounded-xl bg-[#F2A900] px-4 py-2 text-sm font-bold text-[#08234A]' : 'rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-600'}>{pt?'Mensagens':'Messages'} ({conversations.length})</button>
    </div>

    {loading ? <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-500">{pt?'A carregar dados…':'Loading data…'}</div> : (!businessId && !isCustomer) ? null : <div className="space-y-5">
      {!isCustomer && section==='leads' && <div className="space-y-3">
        {leads.length===0 ? <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">{pt?'Ainda não existem contactos recebidos.':'No incoming leads yet.'}</div> : leads.map((lead) => <article key={lead.id} className="rounded-2xl border border-gray-200 bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-bold text-[#08234A]">{lead.contact_name}</h3><p className="text-xs text-gray-500 mt-1">{lead.contact_email || lead.contact_phone || lead.country || '—'} · {new Date(lead.created_at).toLocaleDateString(dateLocale)}</p></div>
            <select aria-label={pt?'Estado do lead':'Lead status'} disabled={saving} className="rounded-lg border border-gray-200 px-3 py-2 text-xs" value={lead.status} onChange={(e)=>void updateLead(lead.id,e.target.value as Lead['status'])}><option value="new">{pt ? "Novo" : "New"}</option><option value="contacted">{pt ? "Contactado" : "Contacted"}</option><option value="qualified">{pt ? "Qualificado" : "Qualified"}</option><option value="closed">{pt ? "Concluído" : "Completed"}</option><option value="spam">Spam</option></select>
          </div>
          {lead.subject && <p className="text-sm font-semibold mt-3">{lead.subject}</p>}<p className="text-sm text-gray-600 mt-2 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{lead.message}</p><details className="mt-4 border-t border-gray-100 pt-3"><summary className="cursor-pointer text-xs font-bold text-[#123B66]">{pt?'Histórico e notas':'History & notes'} ({leadInteractions.filter((entry)=>entry.lead_id===lead.id).length})</summary><div className="mt-3 space-y-2">{leadInteractions.filter((entry)=>entry.lead_id===lead.id).map((entry)=><div key={entry.id} className="rounded-lg bg-gray-50 p-3"><p className="text-xs text-gray-700 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{entry.summary}</p><p className="text-[10px] text-gray-400 mt-1">{entry.interaction_type} · {new Date(entry.created_at).toLocaleString(dateLocale)}</p>{entry.next_action && <p className="text-xs text-gray-500 mt-1">{pt?'Próxima acção':'Next action'}: {entry.next_action}</p>}</div>)}<div className="flex gap-2"><input className={inputClass} maxLength={3000} minLength={2} value={leadInteractionDrafts[lead.id]||''} onChange={(e)=>setLeadInteractionDrafts((current)=>({...current,[lead.id]:e.target.value}))} placeholder={pt?'Registar chamada, email ou nota…':'Log a call, email or note…'}/><button type="button" className={buttonClass} disabled={saving||(leadInteractionDrafts[lead.id]||'').trim().length<2} onClick={()=>void addLeadInteraction(lead.id)}>{pt?'Guardar':'Save'}</button></div></div></details><p className="text-[11px] uppercase tracking-wide text-gray-400 mt-3">{({website:pt?'Site': 'Website', whatsapp_click:'WhatsApp', phone_click:pt?'Clique no telefone':'Phone click'} as Record<string,string>)[lead.source] || lead.source} · {pt?'Prioridade':'Priority'}: {({low:pt?'Baixa':'Low',normal:pt?'Normal':'Normal',high:pt?'Alta':'High',urgent:pt?'Urgente':'Urgent'} as Record<string,string>)[lead.priority] || lead.priority}</p>
        </article>)}
      </div>}

      {!isCustomer && section==='tasks' && <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-5">
        <div className="space-y-3">
          {tasks.length===0 ? <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">{pt?'Ainda não existem tarefas ou seguimentos.':'No tasks or follow-ups yet.'}</div> : tasks.map((task)=><article key={task.id} className="rounded-2xl border border-gray-200 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h3 className="font-bold text-[#08234A]">{task.title}</h3><p className="text-xs text-gray-500 mt-1">{task.customer_id ? customers.find(customer=>customer.id===task.customer_id)?.full_name || (pt?'Cliente associado':'Linked customer') : (pt?'Tarefa geral':'General task')} · {new Date(task.due_at).toLocaleString(dateLocale)}</p>{task.description && <p className="text-sm text-gray-600 mt-2 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{task.description}</p>}<p className="text-[10px] uppercase tracking-wide text-gray-400 mt-2">{task.task_type.replace('_',' ')} · {pt?'Prioridade':'Priority'}: {task.priority}</p></div><select aria-label={pt?'Estado da tarefa':'Task status'} className="rounded-lg border border-gray-200 px-2 py-1.5 text-xs" value={task.status} disabled={saving} onChange={(e)=>void updateTaskStatus(task.id,e.target.value as CustomerTask['status'])}><option value="pending">{pt?'Pendente':'Pending'}</option><option value="in_progress">{pt?'Em curso':'In progress'}</option><option value="completed">{pt?'Concluída':'Completed'}</option><option value="cancelled">{pt?'Cancelada':'Cancelled'}</option></select></div>
          </article>)}
        </div>
        <form onSubmit={addTask} className="rounded-2xl border border-gray-200 bg-white p-5 space-y-3 h-fit"><h3 className="font-bold text-[#08234A]">{pt?'Criar tarefa / seguimento':'Create task / follow-up'}</h3><input className={inputClass} required minLength={2} maxLength={180} value={taskTitle} onChange={(e)=>setTaskTitle(e.target.value)} placeholder={pt?'Título da tarefa *':'Task title *'}/><textarea className={inputClass} rows={3} maxLength={3000} value={taskDescription} onChange={(e)=>setTaskDescription(e.target.value)} placeholder={pt?'Descrição ou próxima acção':'Description or next action'}/><select className={inputClass} value={taskCustomerId} onChange={(e)=>setTaskCustomerId(e.target.value)}><option value="">{pt?'Sem cliente associado':'No linked customer'}</option>{customers.map(customer=><option key={customer.id} value={customer.id}>{customer.full_name}</option>)}</select><select className={inputClass} value={taskType} onChange={(e)=>setTaskType(e.target.value as CustomerTask['task_type'])}><option value="follow_up">{pt?'Seguimento':'Follow-up'}</option><option value="call">{pt?'Chamada':'Call'}</option><option value="email">Email</option><option value="whatsapp">WhatsApp</option><option value="meeting">{pt?'Reunião':'Meeting'}</option><option value="renewal">{pt?'Renovação':'Renewal'}</option><option value="other">{pt?'Outro':'Other'}</option></select><select className={inputClass} value={taskPriority} onChange={(e)=>setTaskPriority(e.target.value as CustomerTask['priority'])}><option value="low">{pt?'Baixa':'Low'}</option><option value="normal">{pt?'Normal':'Normal'}</option><option value="high">{pt?'Alta':'High'}</option><option value="urgent">{pt?'Urgente':'Urgent'}</option></select><label className="block text-xs font-semibold text-gray-600">{pt?'Data e hora de vencimento *':'Due date and time *'}<input type="datetime-local" required value={taskDueAt} onChange={(e)=>setTaskDueAt(e.target.value)} className={inputClass+' mt-1'}/></label><button className={buttonClass+' w-full'} disabled={saving}>{saving?(pt?'A guardar…':'Saving…'):(pt?'Criar tarefa':'Create task')}</button></form>
      </div>}

      {!isCustomer && section==='customers' && <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-5">
        <div className="space-y-3">{customers.length===0 ? <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">{pt?'Ainda não existem clientes registados.':'No customers registered yet.'}</div> : customers.map((customer)=><article key={customer.id} className="rounded-2xl border border-gray-200 bg-white p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1"><h3 className="font-bold text-[#08234A]">{customer.full_name}</h3><p className="text-xs text-gray-500 mt-1">{customer.company_name || customer.email || customer.phone || '—'}</p><div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-3"><input className={inputClass} maxLength={160} value={customerEdits[customer.id]?.full_name ?? customer.full_name} onChange={(e)=>setCustomerEdits((current)=>({...current,[customer.id]:{...current[customer.id],full_name:e.target.value}}))} aria-label={pt?'Nome do cliente':'Customer name'}/><input className={inputClass} type="email" maxLength={254} value={customerEdits[customer.id]?.email ?? customer.email ?? ''} onChange={(e)=>setCustomerEdits((current)=>({...current,[customer.id]:{...current[customer.id],email:e.target.value}}))} aria-label="Email" placeholder="Email"/><input className={inputClass} maxLength={40} value={customerEdits[customer.id]?.phone ?? customer.phone ?? ''} onChange={(e)=>setCustomerEdits((current)=>({...current,[customer.id]:{...current[customer.id],phone:e.target.value}}))} aria-label={pt?'Telefone':'Phone'} placeholder={pt?'Telefone':'Phone'}/></div><button type="button" className="mt-2 text-xs font-bold text-[#123B66] underline disabled:opacity-50" disabled={saving||!customerEdits[customer.id]} onClick={()=>void saveCustomerDetails(customer)}>{pt?'Guardar dados do cliente':'Save customer details'}</button></div><div className="flex flex-wrap items-center gap-2"><select aria-label={pt?'Segmento do cliente':'Customer segment'} className="rounded-lg border border-gray-200 px-2 py-1.5 text-[11px]" value={customer.segment} disabled={saving} onChange={(e)=>void updateCustomer(customer.id,{segment:e.target.value as Customer['segment']})}><option value="standard">{pt?'Padrão':'Standard'}</option><option value="vip">VIP</option><option value="at_risk">{pt?'Em risco':'At risk'}</option><option value="inactive">{pt?'Inactivo':'Inactive'}</option></select><select aria-label={pt?'Estado do cliente':'Customer status'} className="rounded-lg border border-gray-200 px-2 py-1.5 text-[11px]" value={customer.status} disabled={saving} onChange={(e)=>void updateCustomer(customer.id,{status:e.target.value as Customer['status']})}><option value="active">{pt?'Activo':'Active'}</option><option value="inactive">{pt?'Inactivo':'Inactive'}</option></select></div></div><details className="mt-4 border-t border-gray-100 pt-3"><summary className="cursor-pointer text-xs font-bold text-[#123B66]">{pt?'Histórico de interacções':'Interaction history'} ({customerInteractions.filter((entry)=>entry.customer_id===customer.id).length})</summary><div className="mt-3 space-y-2">{customerInteractions.filter((entry)=>entry.customer_id===customer.id).map((entry)=><div key={entry.id} className="rounded-lg bg-gray-50 p-3"><p className="text-xs text-gray-700 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{entry.summary}</p><p className="text-[10px] text-gray-400 mt-1">{entry.interaction_type} · {new Date(entry.interaction_at || entry.created_at).toLocaleString(dateLocale)}</p>{entry.next_action && <p className="text-xs text-gray-500 mt-1">{pt?'Próxima acção':'Next action'}: {entry.next_action}</p>}</div>)}<div className="flex gap-2"><input className={inputClass} maxLength={3000} minLength={2} value={customerInteractionDrafts[customer.id]||''} onChange={(e)=>setCustomerInteractionDrafts((current)=>({...current,[customer.id]:e.target.value}))} placeholder={pt?'Registar contacto, reunião ou nota…':'Log a contact, meeting or note…'}/><button type="button" className={buttonClass} disabled={saving||(customerInteractionDrafts[customer.id]||'').trim().length<2} onClick={()=>void addCustomerInteraction(customer.id)}>{pt?'Guardar':'Save'}</button></div></div></details></article>)}</div>
        <form onSubmit={addCustomer} className="rounded-2xl border border-gray-200 bg-white p-5 space-y-3 h-fit"><h3 className="font-bold text-[#08234A]">{pt?'Adicionar cliente':'Add customer'}</h3><input className={inputClass} required minLength={2} maxLength={160} value={customerName} onChange={(e)=>setCustomerName(e.target.value)} placeholder={pt?'Nome completo *':'Full name *'}/><input className={inputClass} type="email" value={customerEmail} onChange={(e)=>setCustomerEmail(e.target.value)} placeholder="Email"/><input className={inputClass} value={customerPhone} onChange={(e)=>setCustomerPhone(e.target.value)} placeholder={pt?'Telefone':'Phone'}/><button className={buttonClass+' w-full'} disabled={saving}>{saving?(pt?'A guardar…':'Saving…'):(pt?'Registar cliente':'Save customer')}</button></form>
      </div>}

      {section==='requests' && (isCustomer ? <div className="space-y-4">
        {serviceRequests.length===0 ? <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">{pt?'Ainda não enviou pedidos comerciais a empresas.':'You have not sent business requests yet.'}</div> : serviceRequests.map((request)=><article key={request.id} className="rounded-2xl border border-gray-200 bg-white p-5 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-widest text-[#C88700]">{request.request_type==='purchase'?(pt?'Pedido de compra':'Purchase request'):request.request_type==='booking'?(pt?'Pedido de reserva':'Booking request'):(pt?'Pedido de informação':'Information request')}</p><h3 className="font-bold text-[#08234A] mt-1">{businessNames[request.business_id] || (pt?'Empresa':'Business')}</h3><p className="text-xs text-gray-500 mt-1">{request.item_name_snapshot || (pt?'Pedido geral':'General request')} · {new Date(request.created_at).toLocaleString(dateLocale)}</p></div><span className="rounded-full bg-amber-50 text-amber-800 px-3 py-1 text-xs font-semibold">{statusLabel(request.status)}</span></div>
          <p className="text-sm text-gray-700 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{request.customer_message}</p>
          {request.business_response ? <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-4"><p className="text-[10px] uppercase tracking-widest font-bold text-emerald-800 mb-1">{pt?'Resposta da empresa':'Business response'}</p><p className="text-sm text-emerald-950 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{request.business_response}</p></div> : <p className="text-xs text-gray-500">{pt?'A empresa ainda não respondeu a este pedido.':'The business has not responded to this request yet.'}</p>}
          {request.quoted_amount_aoa !== null && <p className="text-sm font-bold text-[#123B66]">{pt?'Orçamento apresentado':'Quote received'}: {Number(request.quoted_amount_aoa).toLocaleString(dateLocale)} Kz</p>}
        </article>)}
      </div> : <div className="space-y-4">
        {serviceRequests.length===0 ? <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">{pt?'Ainda não existem pedidos de clientes. Os pedidos enviados no perfil público aparecerão aqui.':'No customer requests yet. Requests sent from the public profile will appear here.'}</div> : serviceRequests.map((request)=><article key={request.id} className="rounded-2xl border border-gray-200 bg-white p-5 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-widest text-[#C88700]">{request.request_type==='purchase'?(pt?'Pedido de compra':'Purchase request'):request.request_type==='booking'?(pt?'Pedido de reserva':'Booking request'):(pt?'Pedido de informação':'Information request')}</p><h3 className="font-bold text-[#08234A] mt-1">{request.customer_name_snapshot || (pt?'Cliente':'Customer')}</h3><p className="text-xs text-gray-500 mt-1">{request.item_name_snapshot || (pt?'Pedido geral':'General enquiry')} · {new Date(request.created_at).toLocaleString(dateLocale)}</p></div><span className="rounded-full bg-amber-50 text-amber-800 px-3 py-1 text-xs font-semibold">{statusLabel(request.status)}</span></div>
          <p className="text-sm text-gray-700 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{request.customer_message}</p>
          <div className="flex flex-wrap gap-3 text-xs text-gray-500">{request.customer_email_snapshot && <span>{request.customer_email_snapshot}</span>}{request.customer_phone_snapshot && <span>{request.customer_phone_snapshot}</span>}{request.quantity>1 && <span>{pt?'Quantidade':'Quantity'}: {request.quantity}</span>}</div>
          <textarea className={inputClass} rows={3} maxLength={4000} value={requestResponses[request.id] ?? request.business_response ?? ''} onChange={(e)=>setRequestResponses((current)=>({...current,[request.id]:e.target.value}))} placeholder={pt?'Escreva a resposta que o cliente poderá consultar…':'Write a response the customer can view…'} />
          <label className="block text-xs font-semibold text-gray-600">{pt?'Orçamento em Kz (opcional)':'Quote in AOA (optional)'}<input type="number" min="0" step="0.01" value={requestQuotes[request.id] ?? ''} onChange={(e)=>setRequestQuotes((current)=>({...current,[request.id]:e.target.value}))} className={inputClass+' mt-1'} placeholder="0.00" /></label>
          <div className="flex flex-wrap items-center justify-between gap-3"><select className="rounded-lg border border-gray-200 px-3 py-2 text-sm" value={request.status} onChange={(e)=>setServiceRequests((current)=>current.map((item)=>item.id===request.id?{...item,status:e.target.value as ServiceRequest['status']}:item))}><option value="pending">{pt?'Pendente':'Pending'}</option><option value="confirmed">{pt?'Confirmado':'Confirmed'}</option><option value="rejected">{pt?'Recusado':'Rejected'}</option><option value="cancelled">{pt?'Cancelado':'Cancelled'}</option><option value="completed">{pt?'Concluído':'Completed'}</option></select><button type="button" className={buttonClass} disabled={saving} onClick={()=>void updateServiceRequest(request.id,request.status)}>{saving?(pt?'A guardar…':'Saving…'):(pt?'Guardar resposta':'Save response')}</button></div>
        </article>)}
      </div>)}

      {section==='messages' && <div className="grid grid-cols-1 xl:grid-cols-[320px_minmax(0,1fr)] gap-5">
        <aside className="rounded-2xl border border-gray-200 bg-white max-h-72 overflow-y-auto xl:max-h-none">
          <div className="p-4 border-b border-gray-100 flex items-center justify-between gap-2"><div><h3 className="font-bold text-[#08234A]">{pt?'Caixa de entrada':'Inbox'}</h3><p className="text-xs text-gray-500 mt-1">{conversations.length} {pt?'conversas':'conversations'}</p></div><button type="button" disabled={loading||chatLoading||saving} onClick={()=>void refreshInbox()} className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-[#08234A] disabled:opacity-50">{pt?'Actualizar':'Refresh'}</button></div>
          {conversations.length===0 ? <p className="p-6 text-sm text-gray-500">{pt?'Ainda não recebeu mensagens. As mensagens enviadas pelo perfil público aparecerão aqui.':'No messages yet. Messages sent from the public profile will appear here.'}</p> : conversations.map((conversation)=><button key={conversation.id} type="button" onClick={()=>setActiveConversationId(conversation.id)} className={activeConversationId===conversation.id?'w-full text-left p-4 border-b border-gray-100 bg-[#F2A900]/10':'w-full text-left p-4 border-b border-gray-100 hover:bg-gray-50'}>
            <p className="font-semibold text-sm text-[#08234A]">{isCustomer ? (businessNames[conversation.business_id] || (pt?'Empresa':'Business')) : (conversation.customer_name || (pt?'Cliente':'Customer'))}</p><p className="text-xs text-gray-600 mt-1">{conversation.subject}</p><p className="text-[10px] text-gray-400 mt-2">{new Date(conversation.last_message_at || conversation.created_at).toLocaleString(dateLocale)}</p>
          </button>)}
        </aside>
        <div className="rounded-2xl border border-gray-200 bg-white min-h-[420px] flex flex-col">
          {!activeConversationId ? <div className="m-auto p-8 text-center text-sm text-gray-500">{pt?'Seleccione uma conversa para consultar as mensagens.':'Select a conversation to view messages.'}</div> : <div className="flex flex-col flex-1">
            <div className="p-4 border-b border-gray-100"><h3 className="font-bold text-[#08234A]">{conversations.find(c=>c.id===activeConversationId)?.subject || (pt?'Conversa':'Conversation')}</h3><p className="text-xs text-gray-500 mt-1">{isCustomer ? (businessNames[conversations.find(c=>c.id===activeConversationId)?.business_id || ''] || (pt?'Empresa':'Business')) : (conversations.find(c=>c.id===activeConversationId)?.customer_name || (pt?'Cliente':'Customer'))}</p></div>
            <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[460px]">
              {chatLoading ? <p className="text-sm text-gray-500">{pt?'A carregar mensagens…':'Loading messages…'}</p> : chatMessages.length===0 ? <p className="text-sm text-gray-500">{pt?'Ainda sem mensagens nesta conversa.':'No messages in this conversation yet.'}</p> : chatMessages.map((message)=><div key={message.id} className={message.sender_id===userId?'ml-auto max-w-[85%] rounded-2xl bg-[#08234A] text-white p-3':'mr-auto max-w-[85%] rounded-2xl bg-gray-100 text-gray-800 p-3'}><p className="text-sm whitespace-pre-wrap break-words [overflow-wrap:anywhere] break-words [overflow-wrap:anywhere]">{message.body}</p><p className="text-[10px] opacity-60 mt-2">{new Date(message.created_at).toLocaleString(dateLocale)}</p></div>)}
            </div>
            {conversations.find(c=>c.id===activeConversationId)?.status === 'open'
              ? <form onSubmit={sendReply} className="p-4 border-t border-gray-100 flex flex-wrap gap-2"><textarea value={replyText} onChange={(e)=>setReplyText(e.target.value)} rows={2} maxLength={4000} required placeholder={pt?'Escreva uma resposta…':'Write a reply…'} className={inputClass+' resize-y flex-1 min-w-0'}/><button type="submit" disabled={saving||!replyText.trim()} className={buttonClass}>{saving?(pt?'A enviar…':'Sending…'):(pt?'Enviar':'Send')}</button><button type="button" disabled={saving} onClick={()=>void archiveConversation(activeConversationId)} className="rounded-xl border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 disabled:opacity-50">{pt?'Arquivar':'Archive'}</button></form>
              : <div className="p-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-gray-500">{pt?'Esta conversa está arquivada ou bloqueada.':'This conversation is archived or blocked.'}</p><button type="button" disabled={saving} onClick={()=>void reopenConversation(activeConversationId)} className={buttonClass}>{saving?(pt?'A reabrir…':'Reopening…'):(pt?'Reabrir conversa':'Reopen conversation')}</button></div>}
          </div>}
        </div>
      </div>}

      {!isCustomer && section==='catalog' && <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-5">
        <div className="space-y-3">{catalog.length===0 ? <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">{pt?'O catálogo ainda está vazio.':'The catalog is empty.'}</div> : catalog.map((item)=><article key={item.id} className="rounded-2xl border border-gray-200 bg-white p-4"><div className="flex justify-between gap-3"><div><span className="text-[10px] uppercase tracking-widest text-[#C88700]">{item.item_type==='product'?(pt?'Produto':'Product'):(pt?'Serviço':'Service')}</span><h3 className="font-bold text-[#08234A] mt-1">{item.name}</h3><p className="text-sm text-gray-600 mt-1">{item.description}</p><details className="mt-3"><summary className="cursor-pointer text-xs font-bold text-[#123B66]">{pt?'Editar item':'Edit item'}</summary><div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3"><input className={inputClass} value={catalogEdits[item.id]?.name ?? item.name} maxLength={160} onChange={(e)=>setCatalogEdits((current)=>({...current,[item.id]:{...current[item.id],name:e.target.value}}))} aria-label={pt?'Nome do item':'Item name'}/><input className={inputClass} type="number" min="0" step="0.01" value={catalogEdits[item.id]?.price_aoa === undefined ? (item.price_aoa ?? '') : (catalogEdits[item.id]?.price_aoa ?? '')} onChange={(e)=>setCatalogEdits((current)=>({...current,[item.id]:{...current[item.id],price_aoa:e.target.value===''?null:Number(e.target.value)}}))} placeholder={pt?'Preço em Kz':'Price in AOA'}/><textarea className={inputClass+' sm:col-span-2'} rows={3} maxLength={3000} value={catalogEdits[item.id]?.description ?? item.description} onChange={(e)=>setCatalogEdits((current)=>({...current,[item.id]:{...current[item.id],description:e.target.value}}))}/><select className={inputClass} value={catalogEdits[item.id]?.price_mode ?? item.price_mode} onChange={(e)=>setCatalogEdits((current)=>({...current,[item.id]:{...current[item.id],price_mode:e.target.value as CatalogItem['price_mode']}}))}><option value="fixed">{pt?'Preço fixo':'Fixed price'}</option><option value="from">{pt?'A partir de':'From'}</option><option value="quote">{pt?'Sob consulta':'Quote'}</option></select><button type="button" className={buttonClass} disabled={saving||!catalogEdits[item.id]} onClick={()=>void saveCatalogDetails(item)}>{pt?'Guardar alterações':'Save changes'}</button></div></details></div><select aria-label={pt?'Disponibilidade do item':'Item availability'} className="rounded-lg border border-gray-200 px-2 py-1.5 text-[11px]" value={item.availability} disabled={saving} onChange={(e)=>void updateCatalogAvailability(item.id,e.target.value as CatalogItem['availability'])}><option value="available">{pt?'Disponível':'Available'}</option><option value="on_request">{pt?'Sob pedido':'On request'}</option><option value="unavailable">{pt?'Indisponível':'Unavailable'}</option></select></div></article>)}</div>
        <form onSubmit={addCatalogItem} className="rounded-2xl border border-gray-200 bg-white p-5 space-y-3 h-fit"><h3 className="font-bold text-[#08234A]">{pt?'Adicionar ao catálogo':'Add catalog item'}</h3><select className={inputClass} value={itemType} onChange={(e)=>setItemType(e.target.value as 'product'|'service')}><option value="service">{pt?'Serviço':'Service'}</option><option value="product">{pt?'Produto':'Product'}</option></select><input className={inputClass} required minLength={2} maxLength={160} value={itemName} onChange={(e)=>setItemName(e.target.value)} placeholder={pt?'Nome *':'Name *'}/><textarea className={inputClass} required minLength={2} maxLength={3000} rows={4} value={itemDescription} onChange={(e)=>setItemDescription(e.target.value)} placeholder={pt?'Descrição *':'Description *'}/><p className="text-xs text-gray-500">{pt?'Preço sob consulta e disponibilidade mediante pedido por defeito.':'Quote-based pricing and on-request availability by default.'}</p><button className={buttonClass+' w-full'} disabled={saving}>{saving?(pt?'A guardar…':'Saving…'):(pt?'Adicionar item':'Add item')}</button></form>
      </div>}
    </div>}
  </section>;
};
