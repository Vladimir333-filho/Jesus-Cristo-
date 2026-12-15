import React, { useEffect, useState } from 'react';
import { ArrowLeft, BadgeCheck, Building2, Globe, Mail, MapPin, MessageCircle, Phone, Send, ShieldCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Business, BusinessCatalogItem } from '../types';

type PublicCatalogItem = Pick<BusinessCatalogItem,
  'id' | 'business_id' | 'item_type' | 'name' | 'description' | 'category' |
  'price_aoa' | 'price_mode' | 'availability' | 'image_url'
>;
type PublicRoute = { id: string; title: string; description: string; province: string | null; duration_days: number | null; price_aoa: number | null };

interface BusinessPublicProfileProps {
  business: Business;
  userId: string;
  userEmail?: string;
  lang: 'pt' | 'en';
  onClose: () => void;
  onOpenAuth: () => void;
  onOpenCRM: () => void;
  onOpenMessages: () => void;
}

export const BusinessPublicProfile: React.FC<BusinessPublicProfileProps> = ({
  business, userId, userEmail = '', lang, onClose, onOpenAuth, onOpenCRM, onOpenMessages,
}) => {
  const pt = lang === 'pt';
  const [catalog, setCatalog] = useState<PublicCatalogItem[]>([]);
  const [routes, setRoutes] = useState<PublicRoute[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [profileRole, setProfileRole] = useState<string | null>(null);
  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [isOwner, setIsOwner] = useState(false);
  const [requestType, setRequestType] = useState<'inquiry' | 'booking' | 'purchase'>('inquiry');
  const [requestItemId, setRequestItemId] = useState('');
  const [requestQuantity, setRequestQuantity] = useState(1);
  const [requestMessage, setRequestMessage] = useState('');
  const [requestBusy, setRequestBusy] = useState(false);
  const [requestFeedback, setRequestFeedback] = useState('');
  const [requestSuccess, setRequestSuccess] = useState(false);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [conversationStatus, setConversationStatus] = useState<'open' | 'archived' | 'blocked' | null>(null);

  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      setLoadingCatalog(true);
      const [catalogResult, routesResult] = await Promise.all([
        supabase.from('business_catalog_items')
          .select('id,business_id,item_type,name,description,category,price_aoa,price_mode,availability,image_url')
          .eq('business_id', business.id).neq('availability', 'unavailable')
          .order('is_featured', { ascending: false }).order('display_order', { ascending: true }),
        supabase.from('itinerary_businesses')
          .select('itineraries(id,title,description,province,duration_days,price_aoa,status)')
          .eq('business_id', business.id).order('day_number', { ascending: true }),
      ]);
      if (!active) return;
      if (catalogResult.error) setError(pt ? 'Não foi possível carregar o catálogo público.' : 'Could not load the public catalogue.');
      setCatalog((catalogResult.data || []) as PublicCatalogItem[]);
      if (routesResult.error) {
        setError(pt ? 'Não foi possível carregar os roteiros publicados.' : 'Could not load published itineraries.');
        setRoutes([]);
      } else {
        setRoutes((routesResult.data || []).map((row: any) => row.itineraries).filter((route: any) => route && route.status === 'published') as PublicRoute[]);
      }
      setLoadingCatalog(false);

      if (!userId) return;
      const [profileRes, ownerRes, conversationRes] = await Promise.all([
        supabase.from('profiles').select('role,full_name,phone').eq('id', userId).maybeSingle(),
        supabase.from('businesses').select('id').eq('id', business.id).eq('owner_id', userId).maybeSingle(),
        supabase.from('conversations').select('id,status').eq('business_id', business.id).eq('customer_id', userId).maybeSingle(),
      ]);
      if (!active) return;
      if (!profileRes.error && profileRes.data) {
        setProfileRole(profileRes.data.role || null);
        setProfileName(profileRes.data.full_name || '');
        setProfilePhone(profileRes.data.phone || '');
      }
      setIsOwner(Boolean(ownerRes.data?.id));
      if (!conversationRes.error && conversationRes.data?.id) { setConversationId(conversationRes.data.id); setConversationStatus(conversationRes.data.status); }
    };
    void loadProfile();
    return () => { active = false; };
  }, [business.id, userId, pt]);

  const submitServiceRequest = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!userId) { onOpenAuth(); return; }
    if (profileRole !== 'customer') {
      setRequestSuccess(false);
      setRequestFeedback(pt ? 'Apenas contas Cliente podem enviar pedidos comerciais.' : 'Only Customer accounts can submit business requests.');
      return;
    }
    const body = requestMessage.trim();
    if (body.length < 3 || body.length > 4000) {
      setRequestSuccess(false);
      setRequestFeedback(pt ? 'Escreva uma mensagem entre 3 e 4.000 caracteres.' : 'Enter a message between 3 and 4,000 characters.');
      return;
    }
    const item = catalog.find((entry) => entry.id === requestItemId);
    if (requestItemId && !item) {
      setRequestSuccess(false);
      setRequestFeedback(pt ? 'O produto ou serviço seleccionado já não está disponível.' : 'The selected product or service is no longer available.');
      return;
    }
    setRequestBusy(true); setRequestFeedback(''); setRequestSuccess(false);
    try {
      const { data: profile, error: profileError } = await supabase.from('profiles')
        .select('role,full_name,phone').eq('id', userId).maybeSingle();
      if (profileError) throw profileError;
      if (profile?.role !== 'customer') throw new Error(pt ? 'A sua conta não tem o perfil Cliente necessário.' : 'Your account does not have the required Customer role.');
      const { error: requestError } = await supabase.from('customer_service_requests').insert({
        customer_id: userId,
        business_id: business.id,
        catalog_item_id: item?.id || null,
        request_type: requestType,
        item_name_snapshot: item?.name || null,
        quantity: Math.max(1, Math.min(10000, Number(requestQuantity) || 1)),
        customer_message: body,
        customer_name_snapshot: profile.full_name || profileName || null,
        customer_phone_snapshot: profile.phone || profilePhone || null,
        customer_email_snapshot: userEmail || null,
      });
      if (requestError) throw requestError;

      // Link the commercial request to the private inbox so the business can reply in one place.
      const requestSummary = [
        pt ? 'NOVO PEDIDO COMERCIAL' : 'NEW BUSINESS REQUEST',
        pt ? 'Tipo' : 'Type',
        requestType === 'purchase' ? (pt ? 'Compra' : 'Purchase') : requestType === 'booking' ? (pt ? 'Reserva' : 'Booking') : (pt ? 'Informação' : 'Information'),
        item?.name ? (pt ? 'Item' : 'Item') + ': ' + item.name : '',
        (pt ? 'Quantidade' : 'Quantity') + ': ' + Math.max(1, Math.min(10000, Number(requestQuantity) || 1)),
        body,
      ].filter(Boolean).join('\n');
      let linkedConversationId = conversationId;
      let linkedConversationStatus = conversationStatus;
      let inboxLinked = false;
      try {
        if (!linkedConversationId) {
          const { data: existingConversation, error: lookupError } = await supabase
            .from('conversations').select('id,status')
            .eq('business_id', business.id).eq('customer_id', userId).maybeSingle();
          if (lookupError) throw lookupError;
          linkedConversationId = existingConversation?.id || null;
          linkedConversationStatus = existingConversation?.status || null;
        }
        if (!linkedConversationId) {
          const { data: createdConversation, error: createError } = await supabase
            .from('conversations').insert({
              business_id: business.id,
              customer_id: userId,
              customer_name: profile.full_name || profileName || null,
              subject: (item?.name ? (pt ? 'Pedido: ' : 'Request: ') + item.name : (pt ? 'Pedido comercial' : 'Business request')).slice(0, 150),
              status: 'open',
            }).select('id').single();
          if (createError) {
            if (createError.code !== '23505') throw createError;
            const { data: raced, error: raceError } = await supabase
              .from('conversations').select('id,status')
              .eq('business_id', business.id).eq('customer_id', userId).single();
            if (raceError) throw raceError;
            linkedConversationId = raced.id;
            linkedConversationStatus = raced.status;
          } else {
            linkedConversationId = createdConversation.id;
            linkedConversationStatus = 'open';
          }
        }
        if (linkedConversationId && linkedConversationStatus === 'open') {
          const { error: messageError } = await supabase.from('conversation_messages').insert({
            conversation_id: linkedConversationId,
            sender_id: userId,
            body: requestSummary.slice(0, 4000),
          });
          if (messageError) throw messageError;
          setConversationId(linkedConversationId);
          setConversationStatus('open');
          inboxLinked = true;
        }
      } catch (linkError) {
        console.error('Request-to-inbox linking failed:', linkError);
      }

      setRequestMessage('');
      setRequestItemId('');
      setRequestQuantity(1);
      setRequestSuccess(true);
      setRequestFeedback(linkedConversationId && linkedConversationStatus !== 'open'
        ? (pt ? 'Pedido registado. A conversa anterior está arquivada ou bloqueada; a empresa terá de a reabrir para continuar a comunicação. O pedido continua visível no seu painel.' : 'Request recorded. The previous conversation is archived or blocked; the business must reopen it to continue messaging. The request remains visible in your account.')
        : inboxLinked
          ? (pt ? 'Pedido enviado e encaminhado para a caixa de entrada da empresa. A resposta ficará disponível nas suas mensagens.' : 'Request sent and forwarded to the business inbox. The reply will appear in your messages.')
          : (pt ? 'Pedido registado, mas não foi possível encaminhá-lo para a conversa. Pode consultar o pedido e a empresa poderá responder pelo painel de pedidos.' : 'Request recorded, but it could not be forwarded to the conversation. You can track it here and the business can reply from its requests panel.'));
    } catch (requestError: any) {
      setRequestSuccess(false);
      setRequestFeedback(requestError?.message || (pt ? 'Não foi possível enviar o pedido.' : 'Could not submit the request.'));
    } finally {
      setRequestBusy(false);
    }
  };

  const sendMessage = async (event: React.FormEvent) => {
    event.preventDefault();
    const body = message.trim();
    if (!userId) { onOpenAuth(); return; }
    if (profileRole !== 'customer') {
      setError(pt
        ? 'A comunicação interna está disponível para contas com perfil Cliente. A sua conta não tem esse perfil.'
        : 'In-platform messaging is available to Customer accounts. Your account does not have that role.');
      return;
    }
    if (body.length < 2 || body.length > 4000) {
      setError(pt ? 'Escreva uma mensagem entre 2 e 4.000 caracteres.' : 'Enter a message between 2 and 4,000 characters.');
      return;
    }

    setSending(true); setError(''); setNotice('');
    try {
      let activeConversationId = conversationId;
      let activeConversationStatus = conversationStatus;
      if (!activeConversationId) {
        const { data: existing, error: lookupError } = await supabase
          .from('conversations').select('id,status')
          .eq('business_id', business.id).eq('customer_id', userId).maybeSingle();
        if (lookupError) throw lookupError;
        activeConversationId = existing?.id || null;
        activeConversationStatus = existing?.status || null;
        if (activeConversationStatus) setConversationStatus(activeConversationStatus);
      }
      if (activeConversationStatus && activeConversationStatus !== 'open') {
        throw new Error(pt ? 'Esta conversa está arquivada ou bloqueada. Peça à empresa para a reabrir no seu painel.' : 'This conversation is archived or blocked. Ask the business to reopen it in its workspace.');
      }
      if (!activeConversationId) {
        const { data: created, error: createError } = await supabase
          .from('conversations')
          .insert({
            business_id: business.id,
            customer_id: userId,
            customer_name: profileName || null,
            subject: (body.slice(0, 150) || (pt ? 'Contacto comercial' : 'Business enquiry')),
            status: 'open',
          })
          .select('id').single();
        if (createError) {
          if (createError.code === '23505') {
            const { data: raced, error: raceError } = await supabase
              .from('conversations').select('id,status')
              .eq('business_id', business.id).eq('customer_id', userId).single();
            if (raceError) throw raceError;
            if (raced.status !== 'open') throw new Error(pt ? 'Esta conversa está arquivada ou bloqueada.' : 'This conversation is archived or blocked.');
            activeConversationId = raced.id;
          } else throw createError;
        } else activeConversationId = created.id;
      }

      const { error: messageError } = await supabase.from('conversation_messages').insert({
        conversation_id: activeConversationId,
        sender_id: userId,
        body,
      });
      if (messageError) throw messageError;

      setConversationId(activeConversationId);
      setConversationStatus('open');
      setMessage('');
      setNotice(pt ? 'Mensagem enviada à empresa. Pode continuar a conversa nesta plataforma.' : 'Message sent to the business. You can continue the conversation on this platform.');
    } catch (sendError: any) {
      setError(sendError?.message || (pt ? 'Não foi possível enviar a mensagem.' : 'Could not send the message.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <main className="fixed inset-0 z-[60] bg-[#F5F7FA] overflow-y-auto">
      <div className="max-w-7xl mx-auto min-h-screen bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-[#08234A] text-white px-4 sm:px-8 py-4">
          <button onClick={onClose} className="inline-flex items-center gap-2 text-sm font-semibold hover:text-[#F2A900]">
            <ArrowLeft className="w-4 h-4" /> {pt ? 'Voltar ao directório' : 'Back to directory'}
          </button>
          {isOwner && <button onClick={onOpenCRM} className="rounded-lg bg-[#F2A900] text-[#08234A] px-4 py-2 text-xs font-bold">{pt ? 'Gerir a minha empresa' : 'Manage my business'}</button>}
        </div>

        <section className="relative min-h-[230px] bg-gradient-to-r from-[#08234A] to-[#123B66]">
          {business.cover_url && <img src={business.cover_url} alt="" className="absolute inset-0 w-full h-full object-cover opacity-35" />}
          <div className="relative max-w-6xl mx-auto px-5 sm:px-10 py-10 flex flex-col sm:flex-row items-start sm:items-end gap-5">
            <div className="w-24 h-24 rounded-2xl bg-white border-4 border-white shadow-xl overflow-hidden flex items-center justify-center text-3xl font-bold text-[#123B66]">
              {business.logo_url ? <img src={business.logo_url} alt={business.name} className="w-full h-full object-cover" /> : business.name.slice(0,1)}
            </div>
            <div className="text-white">
              <div className="flex flex-wrap gap-2 mb-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 px-3 py-1 text-[11px] font-bold"><BadgeCheck className="w-3.5 h-3.5" /> {pt ? 'Empresa verificada' : 'Verified business'}</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold"><MapPin className="w-3 h-3" /> {[business.municipality,business.province,business.country_code].filter(Boolean).join(', ')}</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-serif font-bold">{business.name}</h1>
              <p className="text-sm text-[#F2A900] font-semibold mt-1">{business.category}{business.subcategory ? ` · ${business.subcategory}` : ''}</p>
            </div>
          </div>
        </section>

        <div className="max-w-6xl mx-auto px-5 sm:px-10 py-9 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-8">
          <div className="space-y-8">
            <section>
              <h2 className="text-lg font-bold text-[#08234A] mb-3">{pt ? 'Sobre a empresa' : 'About the business'}</h2>
              <p className="text-sm text-gray-700 leading-7 whitespace-pre-wrap">{(pt ? business.description : (business.description_en || business.description)) || (pt ? 'A empresa ainda não publicou uma descrição institucional.' : 'The business has not published an institutional description yet.')}</p>
              {business.address && <p className="mt-3 text-sm text-gray-500"><MapPin className="inline w-4 h-4 mr-1" />{business.address}</p>}
            </section>

            {business.languages?.length > 0 && <section>
              <h2 className="text-lg font-bold text-[#08234A] mb-3">{pt ? 'Idiomas de atendimento' : 'Service languages'}</h2>
              <div className="flex flex-wrap gap-2">{business.languages.map((language, index) => <span key={index} className="rounded-full bg-gray-100 px-3 py-1.5 text-xs text-gray-700">{language}</span>)}</div>
            </section>}
            {business.gallery_urls?.length > 0 && <section>
              <h2 className="text-lg font-bold text-[#08234A] mb-3">{pt ? 'Galeria da empresa' : 'Business gallery'}</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">{business.gallery_urls.filter(Boolean).map((imageUrl, index) => <img key={index} src={imageUrl} alt={`${business.name} ${index + 1}`} loading="lazy" className="w-full h-36 sm:h-44 rounded-xl object-cover border border-gray-200" />)}</div>
            </section>}
            <section>
              <h2 className="text-lg font-bold text-[#08234A] mb-3">{pt ? 'Produtos e serviços' : 'Products and services'}</h2>
              {business.services?.length > 0 && <div className="flex flex-wrap gap-2 mb-4">{business.services.map((service,index)=><span key={index} className="rounded-full bg-[#123B66]/10 text-[#123B66] px-3 py-1.5 text-xs font-semibold">{service}</span>)}</div>}
              {loadingCatalog ? <p className="text-sm text-gray-500">{pt ? 'A carregar catálogo…' : 'Loading catalogue…'}</p> :
                catalog.length === 0 ? <p className="rounded-xl border border-dashed border-gray-300 p-5 text-sm text-gray-500">{pt ? 'A empresa ainda não publicou produtos ou serviços no catálogo.' : 'The business has not published products or services in its catalogue yet.'}</p> :
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">{catalog.map(item=><article key={item.id} className="rounded-2xl border border-gray-200 overflow-hidden">
                  {item.image_url && <img src={item.image_url} alt={item.name} className="w-full h-36 object-cover" />}
                  <div className="p-4"><p className="text-[10px] font-bold uppercase tracking-widest text-[#C88700]">{item.item_type==='product'?(pt?'Produto':'Product'):(pt?'Serviço':'Service')}</p><h3 className="font-bold text-[#08234A] mt-1">{item.name}</h3><p className="text-sm text-gray-600 mt-2 whitespace-pre-wrap">{item.description}</p>
                    {item.price_aoa !== null && item.price_aoa !== undefined && <p className="text-sm font-bold text-[#123B66] mt-3">{Number(item.price_aoa).toLocaleString('pt-AO')} Kz</p>}
                    {item.price_mode==='quote' && <p className="text-xs text-gray-500 mt-2">{pt?'Preço sob consulta':'Price on request'}</p>}
                    <button type="button" onClick={() => { setRequestItemId(item.id); setRequestType('inquiry'); document.getElementById('business-request-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }} className="mt-4 w-full rounded-lg bg-[#123B66] text-white px-3 py-2 text-xs font-bold hover:bg-[#08234A]">{pt ? 'Pedir este item' : 'Request this item'}</button>
                  </div></article>)}</div>}
            </section>

            <section>
              <h2 className="text-lg font-bold text-[#08234A] mb-3">{pt ? 'Rotas e roteiros comerciais' : 'Business routes and itineraries'}</h2>
              {routes.length === 0 ? <p className="rounded-xl border border-dashed border-gray-300 p-5 text-sm text-gray-500">{pt ? 'Esta empresa ainda não tem rotas ou roteiros publicados.' : 'This business has no published routes or itineraries yet.'}</p> :
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">{routes.map(route => <article key={route.id} className="rounded-2xl border border-gray-200 bg-white p-4">
                  <h3 className="font-bold text-[#08234A]">{route.title}</h3>
                  <p className="text-sm text-gray-600 mt-2 whitespace-pre-wrap">{route.description}</p>
                  <div className="flex flex-wrap gap-3 mt-3 text-xs text-gray-500">{route.province && <span>{route.province}</span>}<span>{route.duration_days} {pt ? 'dia(s)' : 'day(s)'}</span></div>
                  {route.price_aoa != null && <p className="text-sm font-bold text-[#123B66] mt-3">{Number(route.price_aoa).toLocaleString('pt-AO')} Kz</p>}
                </article>)}</div>}
            </section>

            <section className="rounded-2xl border border-[#F2A900]/40 bg-white p-5 sm:p-6">
              <div className="flex items-center gap-2 mb-2"><Building2 className="w-5 h-5 text-[#C88700]" /><h2 className="text-lg font-bold text-[#08234A]">{pt ? 'Pedir informação, reserva ou compra' : 'Request information, booking or purchase'}</h2></div>
              <p className="text-sm text-gray-600 mb-4">{pt ? 'Envie um pedido comercial associado a um produto, serviço ou à empresa. A empresa poderá responder e apresentar um orçamento.' : 'Send a business request for a product, service or the business in general. The business can reply and provide a quote.'}</p>
              {requestFeedback && <div role="status" className={requestSuccess ? 'mb-3 rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800' : 'mb-3 rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-700'}>{requestFeedback}
                {requestSuccess && <button type="button" onClick={onOpenMessages} className="block mt-2 font-bold underline">{pt ? 'Ver os meus pedidos e respostas' : 'View my requests and replies'}</button>}
              </div>}
              {isOwner ? <p className="rounded-xl bg-blue-50 border border-blue-100 p-3 text-xs text-blue-800">{pt ? 'Esta é a sua empresa. Utilize o painel empresarial para gerir pedidos recebidos.' : 'This is your business. Use the business workspace to manage incoming requests.'}</p>
                : !userId ? <button type="button" onClick={onOpenAuth} className="rounded-xl bg-[#08234A] text-white px-5 py-3 text-sm font-bold">{pt ? 'Iniciar sessão para enviar pedido' : 'Sign in to submit a request'}</button>
                : profileRole !== 'customer' ? <p className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">{pt ? 'Os pedidos comerciais estão disponíveis para contas Cliente.' : 'Business requests are available to Customer accounts.'}</p>
                : <form id="business-request-form" onSubmit={submitServiceRequest} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <select value={requestType} onChange={(event)=>setRequestType(event.target.value as 'inquiry'|'booking'|'purchase')} className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm">
                      <option value="inquiry">{pt ? 'Pedido de informação' : 'Information request'}</option>
                      <option value="booking">{pt ? 'Pedido de reserva' : 'Booking request'}</option>
                      <option value="purchase">{pt ? 'Pedido de compra' : 'Purchase request'}</option>
                    </select>
                    <select value={requestItemId} onChange={(event)=>setRequestItemId(event.target.value)} className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm">
                      <option value="">{pt ? 'Empresa / pedido geral' : 'Business / general request'}</option>
                      {catalog.map((item)=><option key={item.id} value={item.id}>{item.item_type==='product'?(pt?'Produto':'Product'):(pt?'Serviço':'Service')} · {item.name}</option>)}
                    </select>
                  </div>
                  <div className="sm:w-40"><label className="block text-xs font-semibold text-gray-600 mb-1">{pt ? 'Quantidade' : 'Quantity'}</label><input type="number" min={1} max={10000} step={1} value={requestQuantity} onChange={(event)=>setRequestQuantity(Math.max(1,Math.min(10000,Number(event.target.value)||1)))} className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm" /></div>
                  <textarea value={requestMessage} onChange={(event)=>setRequestMessage(event.target.value)} required minLength={3} maxLength={4000} rows={4} placeholder={pt ? 'Descreva o que pretende, quantidades, datas ou condições…' : 'Describe what you need, quantities, dates or requirements…'} className="w-full rounded-xl border border-gray-300 p-3 text-sm" />
                  <div className="flex justify-end"><button type="submit" disabled={requestBusy || requestMessage.trim().length<3} className="rounded-xl bg-[#08234A] text-white px-5 py-3 text-sm font-bold disabled:opacity-50">{requestBusy ? (pt?'A enviar…':'Sending…') : (pt?'Enviar pedido comercial':'Submit business request')}</button></div>
                </form>}
            </section>

            <section className="rounded-2xl bg-[#F5F7FA] border border-gray-200 p-5 sm:p-6">
              <div className="flex items-center gap-2 mb-2"><MessageCircle className="w-5 h-5 text-[#123B66]" /><h2 className="text-lg font-bold text-[#08234A]">{pt ? 'Falar com esta empresa' : 'Contact this business'}</h2></div>
              <p className="text-sm text-gray-600 mb-4">{pt ? 'Envie uma mensagem privada. A conversa ficará disponível para si e para a empresa na plataforma.' : 'Send a private message. The conversation will be available to you and the business on the platform.'}</p>
              {error && <div role="alert" className="mb-3 rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-700">{error}</div>}
              {notice && <div role="status" className="mb-3 rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800">{notice}<button type="button" onClick={onOpenMessages} className="block mt-2 font-bold underline">{pt ? 'Abrir as minhas mensagens' : 'Open my messages'}</button></div>}
              {conversationStatus && conversationStatus !== 'open' && <p className="mb-3 rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">{pt ? 'A conversa está arquivada ou bloqueada. A empresa precisa de a reabrir para receber novas mensagens.' : 'This conversation is archived or blocked. The business must reopen it to receive new messages.'}</p>}
              {isOwner ? <p className="rounded-xl bg-blue-50 border border-blue-100 p-3 text-xs text-blue-800">{pt ? 'Esta é a sua empresa. Utilize o painel empresarial para responder às mensagens recebidas.' : 'This is your business. Use the business workspace to reply to incoming messages.'}</p>
                : !userId ? <button onClick={onOpenAuth} className="rounded-xl bg-[#08234A] text-white px-5 py-3 text-sm font-bold">{pt ? 'Iniciar sessão para enviar mensagem' : 'Sign in to send a message'}</button> :
                profileRole !== 'customer' ? <p className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">{pt ? 'O envio de mensagens está reservado às contas com perfil Cliente. A sua conta actual não tem esse papel.' : 'Messaging is reserved for accounts with the Customer role. Your current account does not have that role.'}</p> :
                <form id="business-contact-form" onSubmit={sendMessage} className="space-y-3">
                  <textarea value={message} onChange={e=>setMessage(e.target.value)} maxLength={4000} rows={4} required minLength={2} placeholder={pt ? 'Escreva a sua mensagem para a empresa…' : 'Write your message to the business…'} className="w-full rounded-xl border border-gray-300 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#123B66]/20" />
                  <div className="flex justify-between items-center gap-3"><span className="text-[11px] text-gray-400">{message.length}/4000</span><button disabled={sending || message.trim().length<2} className="inline-flex items-center gap-2 rounded-xl bg-[#08234A] text-white px-5 py-3 text-sm font-bold disabled:opacity-50"><Send className="w-4 h-4" />{sending?(pt?'A enviar…':'Sending…'):(pt?'Enviar mensagem':'Send message')}</button></div>
                </form>}
            </section>
          </div>

          <aside className="space-y-5">
            <section className="rounded-2xl border border-gray-200 p-5">
              <h2 className="font-bold text-[#08234A] mb-4">{pt ? 'Contactos da empresa' : 'Business contacts'}</h2>
              <div className="space-y-3 text-sm">
                {business.phone && <a href={`tel:${business.phone}`} className="flex items-center gap-3 text-gray-700 hover:text-[#123B66]"><Phone className="w-4 h-4" />{business.phone}</a>}
                {business.whatsapp && <a href={`https://wa.me/${business.whatsapp.replace(/\\D/g,'')}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 text-emerald-700 hover:underline"><MessageCircle className="w-4 h-4" />WhatsApp</a>}
                {business.email && <a href={`mailto:${business.email}`} className="flex items-center gap-3 text-gray-700 hover:text-[#123B66] break-all"><Mail className="w-4 h-4" />{business.email}</a>}
                {business.website && <a href={business.website.startsWith('http')?business.website:`https://${business.website}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 text-gray-700 hover:text-[#123B66] break-all"><Globe className="w-4 h-4" />{business.website}</a>}
                {!business.phone && !business.whatsapp && !business.email && !business.website && <p className="text-xs text-gray-500">{pt ? 'A empresa ainda não divulgou contactos públicos.' : 'The business has not published public contact details.'}</p>}
              </div>
            </section>
            <section className="rounded-2xl bg-[#08234A] text-white p-5">
              <div className="flex items-center gap-2 mb-2"><ShieldCheck className="w-5 h-5 text-[#F2A900]" /><h3 className="font-bold">{pt ? 'Empresa verificada' : 'Verified business'}</h3></div>
              <p className="text-xs text-gray-300 leading-6">{pt ? 'Esta empresa está aprovada e verificada no directório Angola Connect Africa Business.' : 'This business is approved and verified in the Angola Connect Africa Business directory.'}</p>
            </section>
            {isOwner && <button onClick={onOpenCRM} className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#F2A900] text-[#08234A] p-4 font-bold text-sm"><Building2 className="w-4 h-4" />{pt ? 'Abrir painel empresarial' : 'Open business workspace'}</button>}
          </aside>
        </div>
      </div>
    </main>
  );
};
