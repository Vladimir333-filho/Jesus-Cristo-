ALTER TABLE public.business_private ALTER COLUMN license_number DROP NOT NULL;

-- Retry only public slug collisions. Other unique violations must surface immediately.
-- This preserves the optional-license registration contract and existing security model.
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
     OR NULLIF(btrim(p_private->>'nif'), '') IS NULL THEN
    RAISE EXCEPTION 'Campos obrigatórios do registo empresarial em falta.' USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.countries c
    WHERE c.code = v_country_code AND c.is_active = true
  ) THEN
    RAISE EXCEPTION 'O país seleccionado não está activo para novos registos.' USING ERRCODE = '22023';
  END IF;

  FOR v_attempt IN 1..5 LOOP
    IF v_attempt = 1 THEN
      v_slug := v_base_slug;
    ELSE
      v_slug := left(v_base_slug, 54) || '-' ||
        substr(md5(random()::text || clock_timestamp()::text), 1, 8);
    END IF;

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
    ON CONFLICT (slug) DO NOTHING
    RETURNING id INTO v_business_id;

    IF FOUND THEN
      EXIT;
    END IF;

    IF v_attempt = 5 THEN
      RAISE EXCEPTION 'Não foi possível reservar um endereço público único para a empresa. Tente novamente.'
        USING ERRCODE = '23505';
    END IF;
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
