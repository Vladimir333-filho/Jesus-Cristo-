CREATE OR REPLACE FUNCTION public.can_manage_connect_country(p_country_code text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  SELECT public.is_platform_admin_only() OR EXISTS (
    SELECT 1 FROM public.connect_manager_assignments a
    JOIN public.profiles p ON p.id = a.user_id
    WHERE a.user_id = (SELECT auth.uid())
      AND p.role = 'moderator'
      AND a.country_code = p_country_code
      AND a.status = 'active'
      AND a.manager_role IN ('national_admin', 'connect_manager')
  );
$function$;

DROP POLICY IF EXISTS businesses_manager_country_scope ON public.businesses;
CREATE POLICY businesses_manager_country_scope ON public.businesses
FOR SELECT TO authenticated
USING (public.is_platform_admin_only() OR owner_id = (SELECT auth.uid()) OR public.can_manage_connect_country(country_code));

CREATE OR REPLACE FUNCTION public.guard_connect_manager_assignment_role()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
BEGIN
  IF NEW.status = 'active' AND NOT EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = NEW.user_id AND p.role = 'moderator'
  ) THEN
    RAISE EXCEPTION 'Only moderator profiles can hold active country manager assignments.' USING errcode = '42501';
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS connect_manager_assignment_role_guard ON public.connect_manager_assignments;
CREATE TRIGGER connect_manager_assignment_role_guard
BEFORE INSERT OR UPDATE OF user_id, manager_role, status ON public.connect_manager_assignments
FOR EACH ROW EXECUTE FUNCTION public.guard_connect_manager_assignment_role();
REVOKE EXECUTE ON FUNCTION public.guard_connect_manager_assignment_role() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.accept_connect_manager_invitation(p_token text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_email text := lower(trim(coalesce(auth.jwt() ->> 'email','')));
  v_inv public.connect_manager_invitations%rowtype;
  v_assignment_id uuid;
BEGIN
  IF v_uid IS NULL OR v_email = '' THEN RAISE EXCEPTION 'É necessário iniciar sessão para aceitar o convite.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = v_uid AND u.email_confirmed_at IS NOT NULL AND lower(u.email) = v_email) THEN
    RAISE EXCEPTION 'Confirme o email da sua conta antes de aceitar o convite.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = v_uid AND p.role = 'moderator') THEN
    RAISE EXCEPTION 'A conta precisa do perfil de Moderador autorizado pela administração antes de aceitar um convite de gestão territorial.';
  END IF;
  IF p_token IS NULL OR length(p_token) < 32 OR length(p_token) > 256 THEN RAISE EXCEPTION 'Convite inválido ou expirado.'; END IF;
  SELECT * INTO v_inv FROM public.connect_manager_invitations
  WHERE token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') FOR UPDATE;
  IF NOT FOUND OR v_inv.status <> 'pending' OR v_inv.expires_at <= now() OR lower(v_inv.invited_email) <> v_email THEN
    RAISE EXCEPTION 'Convite inválido, expirado, já utilizado ou destinado a outro email.';
  END IF;
  UPDATE public.connect_manager_invitations SET status='accepted', accepted_by=v_uid, accepted_at=now(), activated_at=now(), updated_at=now() WHERE id=v_inv.id;
  SELECT id INTO v_assignment_id FROM public.connect_manager_assignments
  WHERE user_id=v_uid AND country_code=v_inv.country_code AND manager_role=v_inv.invited_role
  ORDER BY assigned_at DESC LIMIT 1 FOR UPDATE;
  IF v_assignment_id IS NULL THEN
    INSERT INTO public.connect_manager_assignments(user_id,country_code,manager_role,status,assigned_by)
    VALUES(v_uid,v_inv.country_code,v_inv.invited_role,'active',v_inv.invited_by) RETURNING id INTO v_assignment_id;
  ELSE
    UPDATE public.connect_manager_assignments SET status='active',assigned_by=v_inv.invited_by,updated_at=now() WHERE id=v_assignment_id;
  END IF;
  INSERT INTO public.access_audit(actor_id,action,resource,resource_id,country_code,metadata)
  VALUES(v_uid,'connect_manager_invitation_accepted','connect_manager_invitations',v_inv.id::text,v_inv.country_code,
    jsonb_build_object('role',v_inv.invited_role,'email',v_email,'assignment_id',v_assignment_id));
  RETURN jsonb_build_object('ok',true,'country_code',v_inv.country_code,'role',v_inv.invited_role,'assignment_id',v_assignment_id);
END;
$function$;