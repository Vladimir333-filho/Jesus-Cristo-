-- Rollback P14 function definitions only.
-- No payment, subscription, reservation or audit rows are deleted or rewritten.
-- Apply only if P14 must be reverted; this restores the P08/P11 RPC behavior.

BEGIN;

CREATE OR REPLACE FUNCTION public.apply_facipay_payment_event(
  p_external_transaction_id text,
  p_reference_number text,
  p_amount integer,
  p_payment_status text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO ''
AS $function$
DECLARE
  v_payment public.payments%ROWTYPE;
  v_next_status text;
BEGIN
  IF current_user <> 'service_role' THEN
    RAISE EXCEPTION 'Apenas o serviço de pagamentos pode processar eventos FaciPay'
      USING ERRCODE = '42501';
  END IF;

  IF p_external_transaction_id IS NULL
     OR char_length(btrim(p_external_transaction_id)) NOT BETWEEN 1 AND 200
     OR p_reference_number IS NULL
     OR char_length(btrim(p_reference_number)) NOT BETWEEN 1 AND 200
     OR p_amount IS NULL OR p_amount <= 0
     OR p_payment_status IS NULL
     OR p_payment_status NOT IN ('PEN', 'CON', 'CAN') THEN
    RAISE EXCEPTION 'Evento FaciPay inválido'
      USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_payment
    FROM public.payments
   WHERE provider = 'facipay'
     AND external_transaction_id = p_external_transaction_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('received', true, 'processed', false, 'reason', 'unknown_transaction');
  END IF;

  IF v_payment.amount_aoa <> p_amount
     OR v_payment.provider_reference IS DISTINCT FROM p_reference_number THEN
    RETURN pg_catalog.jsonb_build_object('received', true, 'processed', false, 'reason', 'payment_mismatch');
  END IF;

  IF v_payment.status <> 'pending'
     OR v_payment.provider_status IN ('CON', 'CAN') THEN
    RETURN pg_catalog.jsonb_build_object('received', true, 'processed', false, 'reason', 'terminal_or_already_processed');
  END IF;

  IF v_payment.provider_status IS NOT DISTINCT FROM p_payment_status THEN
    RETURN pg_catalog.jsonb_build_object('received', true, 'processed', false, 'reason', 'duplicate_event');
  END IF;

  v_next_status := CASE p_payment_status
    WHEN 'CON' THEN 'confirmed'
    WHEN 'CAN' THEN 'rejected'
    ELSE 'pending'
  END;

  PERFORM pg_catalog.set_config('app.payment_audit_source', 'facipay_webhook', true);

  UPDATE public.payments
     SET provider_status = p_payment_status,
         status = v_next_status
   WHERE id = v_payment.id;

  RETURN pg_catalog.jsonb_build_object('received', true, 'processed', true);
END;
$function$;

CREATE OR REPLACE FUNCTION public.finalize_facipay_premium_checkout(
  p_reservation_id uuid,
  p_reference_number text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO ''
AS $function$
DECLARE
  v_reservation public.facipay_checkout_reservations%ROWTYPE;
  v_payment_id uuid;
BEGIN
  IF current_user <> 'service_role' THEN
    RAISE EXCEPTION 'Apenas o servidor pode finalizar o checkout Premium'
      USING ERRCODE = '42501';
  END IF;

  IF p_reservation_id IS NULL OR p_reference_number IS NULL
     OR char_length(btrim(p_reference_number)) NOT BETWEEN 1 AND 200
     OR p_reference_number <> btrim(p_reference_number) THEN
    RAISE EXCEPTION 'Referência FaciPay inválida' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_reservation
    FROM public.facipay_checkout_reservations
   WHERE id = p_reservation_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Reserva de checkout não encontrada' USING ERRCODE = 'P0002';
  END IF;

  IF v_reservation.status = 'ready' THEN
    RETURN pg_catalog.jsonb_build_object(
      'payment_id', v_reservation.payment_id,
      'reference_number', v_reservation.reference_number,
      'already_ready', true
    );
  END IF;

  IF v_reservation.status <> 'creating' OR v_reservation.expires_at <= now() THEN
    RAISE EXCEPTION 'A reserva de checkout expirou ou já foi finalizada'
      USING ERRCODE = '23514';
  END IF;

  INSERT INTO public.payments (
    business_id, amount_aoa, method, status, period_start, period_end,
    provider, external_transaction_id, provider_reference
  ) VALUES (
    v_reservation.business_id, v_reservation.amount_aoa, 'facipay', 'pending',
    v_reservation.period_start, v_reservation.period_end,
    'facipay', v_reservation.external_transaction_id, p_reference_number
  )
  RETURNING id INTO v_payment_id;

  UPDATE public.facipay_checkout_reservations
     SET status = 'ready',
         reference_number = p_reference_number,
         payment_id = v_payment_id,
         expires_at = now() + interval '24 hours',
         updated_at = now()
   WHERE id = p_reservation_id;

  RETURN pg_catalog.jsonb_build_object(
    'payment_id', v_payment_id,
    'reference_number', p_reference_number,
    'already_ready', false
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.apply_facipay_payment_event(text, text, integer, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_facipay_payment_event(text, text, integer, text)
  TO service_role;

REVOKE ALL ON FUNCTION public.finalize_facipay_premium_checkout(uuid, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_facipay_premium_checkout(uuid, text)
  TO service_role;

COMMIT;
