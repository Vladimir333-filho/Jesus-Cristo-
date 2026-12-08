-- Keep the platform administrator outside commercial CRM records and private customer conversations.
-- Business owners retain access to their own CRM; customers and business owners retain
-- access to their own conversations and messages. Public active catalogue reads remain public.
-- Platform administrators govern the marketplace; commercial CRM and private
-- customer conversations remain accessible only to the customer/business participants.
drop policy if exists business_catalog_owner_admin_read on public.business_catalog_items;
create policy business_catalog_owner_admin_read
on public.business_catalog_items
for select to authenticated
using (
  exists (
    select 1 from public.businesses b
    where b.id = business_catalog_items.business_id
      and b.owner_id = (select auth.uid())
  )
);

drop policy if exists business_customers_owner_read on public.business_customers;
create policy business_customers_owner_read
on public.business_customers
for select to authenticated
using (
  exists (
    select 1 from public.businesses b
    where b.id = business_customers.business_id
      and b.owner_id = (select auth.uid())
  )
);

drop policy if exists business_customer_interactions_owner_read on public.business_customer_interactions;
create policy business_customer_interactions_owner_read
on public.business_customer_interactions
for select to authenticated
using (
  exists (
    select 1 from public.businesses b
    where b.id = business_customer_interactions.business_id
      and b.owner_id = (select auth.uid())
  )
);

drop policy if exists business_customer_tasks_owner_read on public.business_customer_tasks;
create policy business_customer_tasks_owner_read
on public.business_customer_tasks
for select to authenticated
using (
  exists (
    select 1 from public.businesses b
    where b.id = business_customer_tasks.business_id
      and b.owner_id = (select auth.uid())
  )
);

drop policy if exists business_customer_orders_owner_read on public.business_customer_orders;
create policy business_customer_orders_owner_read
on public.business_customer_orders
for select to authenticated
using (
  exists (
    select 1 from public.businesses b
    where b.id = business_customer_orders.business_id
      and b.owner_id = (select auth.uid())
  )
);

drop policy if exists business_customer_orders_owner_insert on public.business_customer_orders;
create policy business_customer_orders_owner_insert
on public.business_customer_orders
for insert to authenticated
with check (
  created_by = (select auth.uid())
  and exists (
    select 1 from public.businesses b
    where b.id = business_customer_orders.business_id
      and b.owner_id = (select auth.uid())
  )
);

drop policy if exists business_customer_orders_owner_update on public.business_customer_orders;
create policy business_customer_orders_owner_update
on public.business_customer_orders
for update to authenticated
using (
  exists (
    select 1 from public.businesses b
    where b.id = business_customer_orders.business_id
      and b.owner_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.businesses b
    where b.id = business_customer_orders.business_id
      and b.owner_id = (select auth.uid())
  )
);

drop policy if exists business_customer_orders_owner_delete on public.business_customer_orders;
create policy business_customer_orders_owner_delete
on public.business_customer_orders
for delete to authenticated
using (
  exists (
    select 1 from public.businesses b
    where b.id = business_customer_orders.business_id
      and b.owner_id = (select auth.uid())
  )
);

drop policy if exists business_lead_interactions_owner_read on public.business_lead_interactions;
create policy business_lead_interactions_owner_read
on public.business_lead_interactions
for select to authenticated
using (
  exists (
    select 1 from public.businesses b
    where b.id = business_lead_interactions.business_id
      and b.owner_id = (select auth.uid())
  )
);

drop policy if exists leads_owner_admin_read_update on public.leads;
create policy leads_owner_admin_read_update
on public.leads
for select to authenticated
using (
  exists (
    select 1 from public.businesses b
    where b.id = leads.business_id
      and b.owner_id = (select auth.uid())
  )
);

drop policy if exists conversations_participant_read on public.conversations;
create policy conversations_participant_read
on public.conversations
for select to authenticated
using (
  customer_id = (select auth.uid())
  or exists (
    select 1 from public.businesses b
    where b.id = conversations.business_id
      and b.owner_id = (select auth.uid())
  )
);

drop policy if exists conversations_owner_admin_update on public.conversations;
create policy conversations_owner_admin_update
on public.conversations
for update to authenticated
using (
  exists (
    select 1 from public.businesses b
    where b.id = conversations.business_id
      and b.owner_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.businesses b
    where b.id = conversations.business_id
      and b.owner_id = (select auth.uid())
  )
);

drop policy if exists conversation_messages_participant_read on public.conversation_messages;
create policy conversation_messages_participant_read
on public.conversation_messages
for select to authenticated
using (
  exists (
    select 1 from public.conversations c
    where c.id = conversation_messages.conversation_id
      and (
        c.customer_id = (select auth.uid())
        or exists (
          select 1 from public.businesses b
          where b.id = c.business_id
            and b.owner_id = (select auth.uid())
        )
      )
  )
);

drop policy if exists conversation_messages_participant_send on public.conversation_messages;
create policy conversation_messages_participant_send
on public.conversation_messages
for insert to authenticated
with check (
  sender_id = (select auth.uid())
  and exists (
    select 1 from public.conversations c
    where c.id = conversation_messages.conversation_id
      and c.status = 'open'
      and (
        c.customer_id = (select auth.uid())
        or exists (
          select 1 from public.businesses b
          where b.id = c.business_id
            and b.owner_id = (select auth.uid())
        )
      )
  )
);

drop policy if exists conversation_messages_recipient_mark_read on public.conversation_messages;
create policy conversation_messages_recipient_mark_read
on public.conversation_messages
for update to authenticated
using (
  sender_id <> (select auth.uid())
  and exists (
    select 1 from public.conversations c
    where c.id = conversation_messages.conversation_id
      and (
        c.customer_id = (select auth.uid())
        or exists (
          select 1 from public.businesses b
          where b.id = c.business_id
            and b.owner_id = (select auth.uid())
        )
      )
  )
)
with check (
  sender_id <> (select auth.uid())
  and exists (
    select 1 from public.conversations c
    where c.id = conversation_messages.conversation_id
      and (
        c.customer_id = (select auth.uid())
        or exists (
          select 1 from public.businesses b
          where b.id = c.business_id
            and b.owner_id = (select auth.uid())
        )
      )
  )
);
