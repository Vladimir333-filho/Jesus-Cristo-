-- Publish customer-owned request changes so the customer portal can refresh in real time.
-- Row visibility remains governed by the table's existing RLS policies.
ALTER PUBLICATION supabase_realtime ADD TABLE public.customer_service_requests;
