-- Make the commercial license number optional for businesses that do not yet have one.
-- Tax ID remains required. Uploaded evidence remains optional at initial registration.
ALTER TABLE public.business_private
  ALTER COLUMN license_number DROP NOT NULL;

-- Harden business registration: enforce active countries server-side and retry slug collisions.
CREATE OR REPLACE FUNCTION public.register_business_with_private(
  p_public jsonb,
  p_private jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_owner_id uuid := auth.uid();
  v_business_id uuid;
  v_country_code text := COALESCE(NULLIF(btrim(p_public->>'country_code'), ''), 'AO');
  v_base_slug text := btrim(p_public->>'slug');
  v_slug text;
  v_attempt integer;
BEGIN
  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'Sessão autenticada obrigatória.' USING ERRCODE = '28000';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = v_owner_id AND p.role = 'business_owner'
  ) THEN
    RAISE EXCEPTION 'Apenas perfis business_owner podem registar empresas.' USING ERRCODE = '42501';
  END IF;

  IF p_public IS NULL OR p_private IS NULL
     OR NULLIF(btrim(p_public->>'name'), '') IS NULL
     OR NULLIF(v_base_slug, '') IS NULL
     OR NULLIF(btrim(p_public->>'category'), '') IS NULL
     OR NULLIF(btrim(p_public->>'province'), '') IS NULL
     OR NULLIF(btrim(p_public->>'description'), '') IS NULL
     OR NULLIF(btrim(p_private->>'nif'), '') IS NULL
 THEN
    RAISE EXCEPTION 'Campos obrigatórios do registo empresarial em falta.' USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.countries c
    WHERE c.code = v_country_code AND c.is_active = true
  ) THEN
    RAISE EXCEPTION 'O país seleccionado não está activo para novos registos.' USING ERRCODE = '22023';
  END IF;

  -- First attempt preserves the client-generated slug. A unique collision gets
  -- up to four fresh server-generated suffixes without exposing a partial row.
  FOR v_attempt IN 1..5 LOOP
    IF v_attempt = 1 THEN
      v_slug := v_base_slug;
    ELSE
      v_slug := left(v_base_slug, 54) || '-' ||
        substr(md5(random()::text || clock_timestamp()::text), 1, 8);
    END IF;

    BEGIN
      INSERT INTO public.businesses (
        owner_id, name, slug, country_code, province, municipality, address,
        category, subcategory, description, description_en, whatsapp, phone,
        email, website, services, languages, status, verification_status,
        plan, is_featured
      ) VALUES (
        v_owner_id,
        btrim(p_public->>'name'),
        v_slug,
        v_country_code,
        btrim(p_public->>'province'),
        NULLIF(btrim(p_public->>'municipality'), ''),
        NULLIF(btrim(p_public->>'address'), ''),
        btrim(p_public->>'category'),
        NULLIF(btrim(p_public->>'subcategory'), ''),
        btrim(p_public->>'description'),
        NULLIF(btrim(p_public->>'description_en'), ''),
        NULLIF(btrim(p_public->>'whatsapp'), ''),
        NULLIF(btrim(p_public->>'phone'), ''),
        NULLIF(btrim(p_public->>'email'), ''),
        NULLIF(btrim(p_public->>'website'), ''),
        ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_public->'services', '[]'::jsonb))),
        CASE
          WHEN jsonb_typeof(p_public->'languages') = 'array'
               AND jsonb_array_length(p_public->'languages') > 0
            THEN ARRAY(SELECT jsonb_array_elements_text(p_public->'languages'))
          ELSE ARRAY['pt']::text[]
        END,
        'pending', 'unverified', 'free', false
      )
      RETURNING id INTO v_business_id;

      EXIT;
    EXCEPTION WHEN unique_violation THEN
      IF v_attempt = 5 THEN
        RAISE EXCEPTION 'Não foi possível reservar um endereço público único para a empresa. Tente novamente.' USING ERRCODE = '23505';
      END IF;
    END;
  END LOOP;

  INSERT INTO public.business_private (
    business_id, nif, license_number, owner_notes, updated_at
  ) VALUES (
    v_business_id,
    NULLIF(btrim(p_private->>'nif'), ''),
    NULLIF(btrim(p_private->>'license_number'), ''),
    NULLIF(btrim(p_private->>'owner_notes'), ''),
    now()
  );

  RETURN v_business_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.register_business_with_private(jsonb, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.register_business_with_private(jsonb, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.register_business_with_private(jsonb, jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.update_business_registration_with_private(
  p_business_id uuid,
  p_public jsonb,
  p_private jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_owner_id uuid := auth.uid();
  v_current public.businesses%ROWTYPE;
  v_country_code text;
BEGIN
  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'Sessão autenticada obrigatória.' USING ERRCODE = '28000';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = v_owner_id AND p.role = 'business_owner'
  ) THEN
    RAISE EXCEPTION 'Apenas perfis business_owner podem editar o registo empresarial.' USING ERRCODE = '42501';
  END IF;

  IF p_business_id IS NULL OR p_public IS NULL OR p_private IS NULL THEN
    RAISE EXCEPTION 'Dados de actualização incompletos.' USING ERRCODE = '22023';
  END IF;

  SELECT b.* INTO v_current
  FROM public.businesses b
  WHERE b.id = p_business_id AND b.owner_id = v_owner_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Empresa não encontrada ou não pertence ao utilizador autenticado.' USING ERRCODE = '42501';
  END IF;

  IF v_current.status NOT IN ('pending', 'rejected')
     OR v_current.verification_status NOT IN ('unverified', 'rejected') THEN
    RAISE EXCEPTION 'Só é possível editar empresas pendentes ou rejeitadas ainda não verificadas.' USING ERRCODE = '42501';
  END IF;

  IF NULLIF(btrim(p_public->>'name'), '') IS NULL
     OR NULLIF(btrim(p_public->>'category'), '') IS NULL
     OR NULLIF(btrim(p_public->>'province'), '') IS NULL
     OR NULLIF(btrim(p_public->>'description'), '') IS NULL
     OR NULLIF(btrim(p_private->>'nif'), '') IS NULL
 THEN
    RAISE EXCEPTION 'Campos obrigatórios do registo empresarial em falta.' USING ERRCODE = '22023';
  END IF;

  v_country_code := COALESCE(NULLIF(btrim(p_public->>'country_code'), ''), v_current.country_code);

  -- Keep an existing country if it has since been deactivated; moving to a
  -- different country is allowed only when that destination is active.
  IF v_country_code IS DISTINCT FROM v_current.country_code AND NOT EXISTS (
    SELECT 1 FROM public.countries c
    WHERE c.code = v_country_code AND c.is_active = true
  ) THEN
    RAISE EXCEPTION 'O novo país seleccionado não está activo para registos.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.businesses
  SET
    name = btrim(p_public->>'name'),
    country_code = v_country_code,
    province = btrim(p_public->>'province'),
    municipality = NULLIF(btrim(p_public->>'municipality'), ''),
    address = NULLIF(btrim(p_public->>'address'), ''),
    category = btrim(p_public->>'category'),
    subcategory = NULLIF(btrim(p_public->>'subcategory'), ''),
    description = btrim(p_public->>'description'),
    description_en = NULLIF(btrim(p_public->>'description_en'), ''),
    whatsapp = NULLIF(btrim(p_public->>'whatsapp'), ''),
    phone = NULLIF(btrim(p_public->>'phone'), ''),
    email = NULLIF(btrim(p_public->>'email'), ''),
    website = NULLIF(btrim(p_public->>'website'), ''),
    services = ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_public->'services', '[]'::jsonb))),
    languages = CASE
      WHEN jsonb_typeof(p_public->'languages') = 'array'
           AND jsonb_array_length(p_public->'languages') > 0
        THEN ARRAY(SELECT jsonb_array_elements_text(p_public->'languages'))
      ELSE ARRAY['pt']::text[]
    END
  WHERE id = p_business_id AND owner_id = v_owner_id;

  INSERT INTO public.business_private (
    business_id, nif, license_number, owner_notes, updated_at
  ) VALUES (
    p_business_id,
    NULLIF(btrim(p_private->>'nif'), ''),
    NULLIF(btrim(p_private->>'license_number'), ''),
    NULLIF(btrim(p_private->>'owner_notes'), ''),
    now()
  )
  ON CONFLICT (business_id) DO UPDATE SET
    nif = EXCLUDED.nif,
    license_number = EXCLUDED.license_number,
    owner_notes = EXCLUDED.owner_notes,
    updated_at = now();

  RETURN p_business_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.update_business_registration_with_private(uuid, jsonb, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_business_registration_with_private(uuid, jsonb, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.update_business_registration_with_private(uuid, jsonb, jsonb) TO authenticated;
