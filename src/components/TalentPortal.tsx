import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';

type TalentProfile = {
  id: string;
  user_id: string;
  country_code: string;
  full_name: string;
  professional_title: string;
  biography: string;
  years_experience: number;
  languages: string[];
  availability: 'open' | 'selective' | 'unavailable';
  visibility: 'private' | 'public';
  verification_status: 'pending' | 'verified' | 'rejected';
  created_at: string;
  updated_at: string;
};

type TalentSkill = {
  id: string;
  talent_profile_id: string;
  skill_name: string;
  proficiency: 'beginner' | 'intermediate' | 'advanced' | 'expert';
  years_experience: number | null;
};

const TALENT_WRITES_ENABLED = (import.meta.env as Record<string,string|undefined>).VITE_TALENT_WRITE_ENABLED === 'true';
const SAFE_PROFILE_FIELDS = 'id,user_id,country_code,full_name,professional_title,biography,years_experience,languages,availability,visibility,verification_status,created_at,updated_at';
const countries = [
  ['AO','Angola'],['CD','RDC'],['ZM','Zâmbia'],['NA','Namíbia'],['ZA','África do Sul'],
  ['MZ','Moçambique'],['NG','Nigéria'],['KE','Quénia'],['GH','Gana'],['CM','Camarões']
];

export const TalentPortal: React.FC<{userId:string;lang:'pt'|'en';onOpenAuth:()=>void}> = ({userId,lang,onOpenAuth}) => {
  const pt = lang === 'pt';
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const [mine,setMine] = useState<TalentProfile|null>(null);
  const [profiles,setProfiles] = useState<TalentProfile[]>([]);
  const [skills,setSkills] = useState<TalentSkill[]>([]);
  const [privateReady,setPrivateReady] = useState(false);
  const [privateEmail,setPrivateEmail] = useState('');
  const [query,setQuery] = useState('');
  const [name,setName] = useState('');
  const [country,setCountry] = useState('AO');
  const [title,setTitle] = useState('');
  const [bio,setBio] = useState('');
  const [experience,setExperience] = useState('0');
  const [languages,setLanguages] = useState('Português, Inglês');
  const [availability,setAvailability] = useState<'open'|'selective'|'unavailable'>('open');
  const [visibility,setVisibility] = useState<'private'|'public'>('private');
  const [skillName,setSkillName] = useState('');
  const [skillLevel,setSkillLevel] = useState<TalentSkill['proficiency']>('intermediate');
  const [skillYears,setSkillYears] = useState('');

  const fail = (message:string) => { setError(message); setNotice(''); };
  const ok = (message:string) => { setNotice(message); setError(''); };

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const [ownResult,publicResult] = await Promise.all([
      userId
        ? supabase.from('talent_profiles').select(SAFE_PROFILE_FIELDS).eq('user_id',userId).maybeSingle()
        : Promise.resolve({data:null,error:null} as any),
      supabase.from('talent_profiles').select(SAFE_PROFILE_FIELDS)
        .eq('visibility','public').eq('verification_status','verified')
        .order('updated_at',{ascending:false}).limit(60)
    ]);
    if (ownResult.error) fail(ownResult.error.message);
    if (publicResult.error) fail(publicResult.error.message);
    const own = (ownResult.data || null) as TalentProfile|null;
    const directory = (publicResult.data || []) as TalentProfile[];
    setMine(own);
    setProfiles(directory);
    if (own) {
      setName(own.full_name);
      setCountry(own.country_code);
      setTitle(own.professional_title);
      setBio(own.biography);
      setExperience(String(own.years_experience));
      setLanguages((own.languages || []).join(', '));
      setAvailability(own.availability);
      setVisibility(own.visibility);
    }
    const ids = Array.from(new Set([...directory.map(p=>p.id),...(own?[own.id]:[])]));
    if (ids.length) {
      const skillResult = await supabase.from('talent_skills')
        .select('id,talent_profile_id,skill_name,proficiency,years_experience')
        .in('talent_profile_id',ids).order('skill_name');
      if (skillResult.error) fail(skillResult.error.message);
      setSkills((skillResult.data || []) as TalentSkill[]);
    } else setSkills([]);
    if (own) {
      const privateResult = await supabase.from('talent_profile_private')
        .select('contact_email').eq('talent_profile_id',own.id).maybeSingle();
      if (!privateResult.error) {
        setPrivateReady(true);
        setPrivateEmail(privateResult.data?.contact_email || '');
      } else {
        // P21 is deliberately not applied to Production/Preview until staging validation.
        setPrivateReady(false);
        setPrivateEmail('');
      }
    } else {
      setPrivateReady(false);
      setPrivateEmail('');
    }
    setLoading(false);
  },[userId]);

  useEffect(()=>{ void load(); },[load]);

  const filtered = useMemo(()=>profiles.filter(p =>
    !query.trim() ||
    p.full_name.toLowerCase().includes(query.toLowerCase()) ||
    p.professional_title.toLowerCase().includes(query.toLowerCase()) ||
    p.biography.toLowerCase().includes(query.toLowerCase()) ||
    p.country_code.toLowerCase().includes(query.toLowerCase()) ||
    skills.some(s=>s.talent_profile_id===p.id && s.skill_name.toLowerCase().includes(query.toLowerCase()))
  ),[profiles,query,skills]);

  const saveProfile = async (e:React.FormEvent) => {
    e.preventDefault();
    if (!userId) { onOpenAuth(); return; }
    if (!TALENT_WRITES_ENABLED) { fail(pt?'Edição desactivada neste Preview para proteger os dados reais.':'Editing is disabled in this Preview to protect live data.'); return; }
    const years = Number(experience);
    const langs = languages.split(',').map(x=>x.trim()).filter(Boolean).slice(0,12);
    if (name.trim().length<2 || title.trim().length<2 || bio.trim().length<30 || bio.trim().length>3000 || !Number.isInteger(years) || years<0 || years>60 || !langs.length) {
      fail(pt?'Verifique nome, título, biografia (30–3000 caracteres), experiência e idiomas.':'Check name, title, biography (30–3000 characters), experience and languages.');
      return;
    }
    setBusy(true);
    const payload = {
      user_id:userId,country_code:country,full_name:name.trim(),professional_title:title.trim(),
      biography:bio.trim(),years_experience:years,languages:langs,availability,visibility
    };
    const result = mine
      ? await supabase.from('talent_profiles').update(payload).eq('id',mine.id).eq('user_id',userId).select(SAFE_PROFILE_FIELDS).single()
      : await supabase.from('talent_profiles').insert(payload).select(SAFE_PROFILE_FIELDS).single();
    setBusy(false);
    if (result.error) { fail(result.error.message); return; }
    ok(pt?'Perfil profissional guardado.':'Professional profile saved.');
    await load();
  };

  const savePrivateEmail = async (e:React.FormEvent) => {
    e.preventDefault();
    if (!mine || !privateReady || !TALENT_WRITES_ENABLED) return;
    const email = privateEmail.trim();
    if (email && !/^\\S+@\\S+\\.\\S+$/.test(email)) { fail(pt?'Indique um email válido.':'Enter a valid email.'); return; }
    setBusy(true);
    const result = await supabase.from('talent_profile_private')
      .upsert({talent_profile_id:mine.id,user_id:userId,contact_email:email||null},{onConflict:'talent_profile_id'})
      .select('contact_email').single();
    setBusy(false);
    if (result.error) { fail(result.error.message); return; }
    ok(pt?'Contacto privado actualizado.':'Private contact updated.');
  };

  const addSkill = async (e:React.FormEvent) => {
    e.preventDefault();
    if (!TALENT_WRITES_ENABLED) { fail(pt?'A gestão de competências está desactivada neste Preview.':'Skill editing is disabled in this Preview.'); return; }
    if (!mine) { fail(pt?'Guarde primeiro o seu perfil.':'Save your profile first.'); return; }
    if (skillName.trim().length<2 || skillName.trim().length>100) { fail(pt?'A competência deve ter entre 2 e 100 caracteres.':'Skill must be 2–100 characters.'); return; }
    const years = skillYears.trim()?Number(skillYears):null;
    if (years!==null && (!Number.isFinite(years)||years<0||years>60)) { fail(pt?'Experiência da competência inválida.':'Invalid skill experience.'); return; }
    setBusy(true);
    const result = await supabase.from('talent_skills').insert({
      talent_profile_id:mine.id,skill_name:skillName.trim(),proficiency:skillLevel,years_experience:years
    });
    setBusy(false);
    if (result.error) { fail(result.error.message); return; }
    setSkillName(''); setSkillYears('');
    ok(pt?'Competência adicionada.':'Skill added.');
    await load();
  };

  const removeSkill = async (skill:TalentSkill) => {
    if (!TALENT_WRITES_ENABLED) return;
    const result = await supabase.from('talent_skills').delete().eq('id',skill.id).eq('talent_profile_id',mine?.id || '');
    if (result.error) { fail(result.error.message); return; }
    ok(pt?'Competência removida.':'Skill removed.');
    await load();
  };

  const skillLabel = (value:string) => ({beginner:pt?'Iniciante':'Beginner',intermediate:pt?'Intermédio':'Intermediate',advanced:pt?'Avançado':'Advanced',expert:pt?'Especialista':'Expert'} as Record<string,string>)[value] || value;

  return <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
    <header className="mb-7">
      <p className="text-xs font-bold uppercase tracking-widest text-[#B08D36]">Angola Connect Africa Business</p>
      <h1 className="mt-2 text-3xl font-serif font-bold text-[#0A192F]">{pt?'Talentos & Competências':'Talent & Skills'}</h1>
      <p className="mt-2 text-sm text-gray-600">{pt?'Perfis profissionais, competências e disponibilidade para oportunidades em África.':'Professional profiles, skills and availability for opportunities across Africa.'}</p>
    </header>
    {error && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
    {notice && <div role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</div>}
    <div className="grid lg:grid-cols-[.9fr_1.1fr] gap-6">
      <section className="rounded-2xl border bg-white p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-bold text-[#0A192F]">{pt?'O meu perfil profissional':'My professional profile'}</h2>
          {mine && <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">{mine.verification_status}</span>}
        </div>
        {!userId ? <div className="rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
          <p>{pt?'Inicie sessão para consultar e gerir o seu perfil profissional.':'Sign in to view and manage your professional profile.'}</p>
          <button onClick={onOpenAuth} className="mt-3 rounded-xl bg-[#0F4C5C] px-4 py-2 text-sm font-semibold text-white">{pt?'Entrar / Registar':'Sign in / Register'}</button>
        </div> : loading ? <p className="py-8 text-center text-sm text-gray-500">{pt?'A carregar perfil...':'Loading profile...'}</p> : !TALENT_WRITES_ENABLED ? <div className="space-y-4">
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">{pt?'Modo Preview: criação e edição estão bloqueadas para não alterar a base de dados real. Serão activadas após a preparação de um ambiente de testes isolado.':'Preview mode: profile creation and editing are locked to avoid changing the live database. They will be enabled after an isolated test environment is prepared.'}</p>
          {mine ? <div className="space-y-2 rounded-xl bg-gray-50 p-4">
            <h3 className="font-bold text-[#0A192F]">{mine.full_name}</h3><p className="text-sm text-[#0F4C5C]">{mine.professional_title}</p><p className="text-sm text-gray-600">{mine.biography}</p><p className="text-xs text-gray-500">{mine.country_code} · {mine.years_experience} {pt?'anos de experiência':'years experience'} · {mine.availability} · {mine.visibility}</p>
            <div className="flex flex-wrap gap-2">{skills.filter(s=>s.talent_profile_id===mine.id).map(s=><span key={s.id} className="rounded-full bg-white px-3 py-1 text-xs text-gray-700">{s.skill_name} · {skillLabel(s.proficiency)}</span>)}</div>
          </div> : <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-600">{pt?'Ainda não existe um perfil profissional associado a esta conta.':'There is no professional profile associated with this account yet.'}</p>}
        </div> : <>
          <form onSubmit={saveProfile} className="space-y-3">
            <input className="w-full rounded-xl border p-3 text-sm" required minLength={2} maxLength={160} placeholder={pt?'Nome completo':'Full name'} value={name} onChange={e=>setName(e.target.value)}/>
            <input className="w-full rounded-xl border p-3 text-sm" required minLength={2} maxLength={160} placeholder={pt?'Título profissional':'Professional title'} value={title} onChange={e=>setTitle(e.target.value)}/>
            <select className="w-full rounded-xl border p-3 text-sm" value={country} onChange={e=>setCountry(e.target.value)}>{countries.map(c=><option key={c[0]} value={c[0]}>{c[1]}</option>)}</select>
            <textarea className="w-full rounded-xl border p-3 text-sm" required minLength={30} maxLength={3000} rows={5} placeholder={pt?'Biografia profissional (mínimo 30 caracteres)':'Professional biography (minimum 30 characters)'} value={bio} onChange={e=>setBio(e.target.value)}/>
            <input className="w-full rounded-xl border p-3 text-sm" type="number" min="0" max="60" step="1" required placeholder={pt?'Anos de experiência':'Years of experience'} value={experience} onChange={e=>setExperience(e.target.value)}/>
            <input className="w-full rounded-xl border p-3 text-sm" placeholder={pt?'Idiomas separados por vírgulas':'Languages separated by commas'} value={languages} onChange={e=>setLanguages(e.target.value)}/>
            <div className="grid grid-cols-2 gap-2">
              <select className="w-full rounded-xl border p-3 text-sm" value={availability} onChange={e=>setAvailability(e.target.value as any)}>
                <option value="open">{pt?'Disponível':'Open'}</option><option value="selective">{pt?'Selectivo':'Selective'}</option><option value="unavailable">{pt?'Indisponível':'Unavailable'}</option>
              </select>
              <select className="w-full rounded-xl border p-3 text-sm" value={visibility} onChange={e=>setVisibility(e.target.value as any)}>
                <option value="private">{pt?'Privado':'Private'}</option><option value="public">{pt?'Público':'Public'}</option>
              </select>
            </div>
            <button disabled={busy} className="w-full rounded-xl bg-[#0A192F] px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{busy?(pt?'A guardar...':'Saving...'):(mine?(pt?'Actualizar perfil':'Update profile'):(pt?'Criar perfil':'Create profile'))}</button>
          </form>
          {mine && <div className="border-t pt-4 space-y-3">
            <h3 className="font-semibold text-[#0A192F]">{pt?'Competências':'Skills'}</h3>
            {TALENT_WRITES_ENABLED && <form onSubmit={addSkill} className="grid grid-cols-2 gap-2">
              <input className="col-span-2 w-full rounded-xl border p-3 text-sm" required minLength={2} maxLength={100} placeholder={pt?'Nova competência':'New skill'} value={skillName} onChange={e=>setSkillName(e.target.value)}/>
              <select className="w-full rounded-xl border p-3 text-sm" value={skillLevel} onChange={e=>setSkillLevel(e.target.value as TalentSkill['proficiency'])}>
                <option value="beginner">{pt?'Iniciante':'Beginner'}</option><option value="intermediate">{pt?'Intermédio':'Intermediate'}</option><option value="advanced">{pt?'Avançado':'Advanced'}</option><option value="expert">{pt?'Especialista':'Expert'}</option>
              </select>
              <input className="w-full rounded-xl border p-3 text-sm" type="number" min="0" max="60" step="0.5" placeholder={pt?'Anos (opcional)':'Years (optional)'} value={skillYears} onChange={e=>setSkillYears(e.target.value)}/>
              <button disabled={busy} className="col-span-2 rounded-xl border border-[#0F4C5C] px-4 py-2.5 text-sm font-semibold text-[#0F4C5C] disabled:opacity-50">{pt?'Adicionar competência':'Add skill'}</button>
            </form>}
            <div className="flex flex-wrap gap-2">{skills.filter(s=>s.talent_profile_id===mine.id).map(s=><span key={s.id} className="inline-flex items-center gap-2 rounded-full bg-gray-100 px-3 py-1.5 text-xs text-gray-700">{s.skill_name} · {skillLabel(s.proficiency)}{TALENT_WRITES_ENABLED&&<button type="button" onClick={()=>void removeSkill(s)} aria-label={pt?'Remover competência':'Remove skill'} className="font-bold text-red-600">×</button>}</span>)}</div>
            {privateReady && TALENT_WRITES_ENABLED ? <form onSubmit={savePrivateEmail} className="border-t pt-3 space-y-2">
              <h3 className="font-semibold text-[#0A192F]">{pt?'Contacto privado':'Private contact'}</h3>
              <input className="w-full rounded-xl border p-3 text-sm" type="email" placeholder={pt?'Email de contacto privado':'Private contact email'} value={privateEmail} onChange={e=>setPrivateEmail(e.target.value)}/>
              <p className="text-xs text-gray-500">{pt?'Este contacto não aparece no directório público.':'This contact is not shown in the public directory.'}</p>
              <button disabled={busy} className="rounded-xl border px-4 py-2 text-sm font-semibold">{pt?'Guardar contacto':'Save contact'}</button>
            </form> : <p className="border-t pt-3 text-xs text-gray-500">{pt?'A gestão de contactos privados será activada depois da validação e aplicação da migração de segurança.':'Private contact management will be enabled after the security migration is validated and applied.'}</p>}
            <p className="text-xs text-gray-500">{pt?'O estado de verificação é controlado pela administração. Um perfil só aparece no directório quando estiver verificado e definido como público.':'Verification is controlled by administrators. A profile appears in the directory only when verified and set to public.'}</p>
          </div>}
        </>}
      </section>
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-[#0A192F]">{pt?'Directório de talentos verificados':'Verified talent directory'}</h2>
          <input className="w-full sm:max-w-xs rounded-xl border bg-white p-3 text-sm" placeholder={pt?'Pesquisar nome, competência ou país':'Search name, skill or country'} value={query} onChange={e=>setQuery(e.target.value)}/>
        </div>
        {loading ? <p className="rounded-xl border bg-white p-6 text-center text-sm text-gray-500">{pt?'A carregar directório...':'Loading directory...'}</p> : filtered.length===0 ? <div className="rounded-2xl border bg-white p-8 text-center text-sm text-gray-500">{pt?'Ainda não existem perfis públicos verificados.':'There are no verified public profiles yet.'}</div> : <div className="space-y-3">
          {filtered.map(p=><article key={p.id} className="rounded-2xl border bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div><h3 className="text-lg font-bold text-[#0A192F]">{p.full_name}</h3><p className="text-sm text-[#0F4C5C]">{p.professional_title}</p></div>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">{pt?'Verificado':'Verified'}</span>
            </div>
            <p className="mt-2 text-sm text-gray-600 whitespace-pre-wrap">{p.biography}</p>
            <p className="mt-3 text-xs text-gray-500">{countries.find(c=>c[0]===p.country_code)?.[1]||p.country_code} · {p.years_experience} {pt?'anos de experiência':'years experience'} · {p.availability}</p>
            <div className="mt-3 flex flex-wrap gap-2">{skills.filter(s=>s.talent_profile_id===p.id).map(s=><span key={s.id} className="rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-700">{s.skill_name}</span>)}</div>
          </article>)}
        </div>}
      </section>
    </div>
  </main>;
};
