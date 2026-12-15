-- Grant the SQL privileges required by the existing participant-scoped RLS policies.
-- RLS remains the authority for which customer/business may insert or update each row.
GRANT INSERT ON TABLE public.conversations TO authenticated;
GRANT UPDATE ON TABLE public.conversations TO authenticated;
GRANT INSERT ON TABLE public.conversation_messages TO authenticated;
GRANT UPDATE ON TABLE public.conversation_messages TO authenticated;
