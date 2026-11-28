-- Preserve country context in the transactional audit trail for child records.
-- No business rows are rewritten; only the SECURITY DEFINER audit trigger body changes.
-- Empty search_path prevents object shadowing; all application objects are schema-qualified.

CREATE OR REPLACE FUNCTION public.audit_connect_africa_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_row jsonb;
  v_country text;
  v_id text;
  v_parent_id text;
  v_action text;
BEGIN
  v_row := CASE WHEN TG_OP = 'DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  v_country := COALESCE(
    v_row->>'country_code',
    v_row->>'origin_country_code',
    v_row->>'destination_country_code'
  );
  v_id := v_row->>'id';

  -- Child tables do not carry a country code; resolve it from the parent row.
  IF v_country IS NULL AND TG_TABLE_NAME = 'event_registrations' THEN
    v_parent_id := v_row->>'event_id';
    SELECT e.country_code INTO v_country
    FROM public.events AS e
    WHERE e.id = (v_parent_id)::uuid;
  ELSIF v_country IS NULL AND TG_TABLE_NAME IN (
    'delegation_members', 'delegation_agenda', 'delegation_outcomes'
  ) THEN
    v_parent_id := v_row->>'delegation_id';
    SELECT COALESCE(d.origin_country_code, d.destination_country_code)
      INTO v_country
    FROM public.trade_delegations AS d
    WHERE d.id = (v_parent_id)::uuid;
  END IF;

  v_action := 'connect_africa.' || pg_catalog.lower(TG_OP);

  INSERT INTO public.access_audit(
    actor_id, action, resource, resource_id, country_code, metadata
  )
  VALUES (
    auth.uid(),
    v_action,
    TG_TABLE_NAME,
    v_id,
    v_country,
    pg_catalog.jsonb_build_object(
      'operation', TG_OP,
      'parent_id', v_parent_id
    )
  );

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$function$;

ALTER FUNCTION public.audit_connect_africa_change() SET search_path = '';
