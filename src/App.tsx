/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { HeroCinematic } from './components/HeroCinematic';
import { BusinessRegistrationPortal } from './components/BusinessRegistrationPortal';
import { CRMPortal } from './components/CRMPortal';
import { CustomerMessagesPortal } from './components/CustomerMessagesPortal';
import { InvestorConnectionsPortal } from './components/InvestorConnectionsPortal';
import { BusinessPublicProfile } from './components/BusinessPublicProfile';
import { supabase, supabaseConfigStatus } from './lib/supabase';
import { fetchActiveCountries, getBusinessSectorLabel, syncOwnProfileAfterSignup } from './services/businessRegistration';
import { Building2, Briefcase, TrendingUp, Calendar, ShieldCheck, Search, CheckCircle, ExternalLink, ArrowRight, Lock, User, Mail, Phone, Globe, Award, Inbox, MapPin, X, AlertTriangle } from 'lucide-react';
import { Business, Country } from './types';
import { HCaptchaWidget } from './components/HCaptchaWidget';
import { PlatformGovernanceOverview } from './components/PlatformGovernanceOverview';
import { BusinessOpportunitiesPortal } from './components/BusinessOpportunitiesPortal';
import { EventsPortal } from './components/EventsPortal';
import { TradeDelegationsPortal } from './components/TradeDelegationsPortal';
import { TalentProfilesPortal } from './components/TalentProfilesPortal';
import { InvestmentOpportunitiesPortal } from './components/InvestmentOpportunitiesPortal';
import { InvestorMfaGate } from './components/InvestorMfaGate';
import { AdminPaymentsPortal } from './components/AdminPaymentsPortal';
import { AdminReviewsPortal } from './components/AdminReviewsPortal';
import { AdminCommissionsPortal } from './components/AdminCommissionsPortal';

const SIGNUP_COUNTRY_OPTIONS_FALLBACK: Array<{ code: string; name_pt: string; name_en: string }> = [
  { code: 'AO', name_pt: 'Angola', name_en: 'Angola' },
  { code: 'ZA', name_pt: 'África do Sul', name_en: 'South Africa' },
  { code: 'MZ', name_pt: 'Moçambique', name_en: 'Mozambique' },
  { code: 'CV', name_pt: 'Cabo Verde', name_en: 'Cape Verde' },
  { code: 'NA', name_pt: 'Namíbia', name_en: 'Namibia' },
  { code: 'CD', name_pt: 'República Democrática do Congo', name_en: 'DR Congo' },
  { code: 'ZM', name_pt: 'Zâmbia', name_en: 'Zambia' },
  { code: 'NG', name_pt: 'Nigéria', name_en: 'Nigeria' },
  { code: 'KE', name_pt: 'Quénia', name_en: 'Kenya' },
  { code: 'PT', name_pt: 'Portugal', name_en: 'Portugal' },
  { code: 'BR', name_pt: 'Brasil', name_en: 'Brazil' },
];

export default function App() {
  const [currentTab, setCurrentTab] = useState('home');
  const [lang, setLang] = useState<'pt' | 'en'>('pt');
  const [user, setUser] = useState<any>(null);
  const [profileRole, setProfileRole] = useState<string | null>(null);
  const isPlatformAdmin = profileRole === 'admin';
  const isModerator = profileRole === 'moderator';
  const isCustomer = profileRole === 'customer';
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [fullNameInput, setFullNameInput] = useState('');
  const [signupCountryCode, setSignupCountryCode] = useState('AO');
  const [phoneInput, setPhoneInput] = useState('');
  const [activeCountries, setActiveCountries] = useState<Country[]>([]);
  const [authMode, setAuthMode] = useState<'signin' | 'signup' | 'recovery' | 'updatePassword'>('signin');
  const [authMessage, setAuthMessage] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const [isAuthSubmitting, setIsAuthSubmitting] = useState(false);
  const authSubmitInFlightRef = useRef(false);

  // Real data state from Supabase (strict allowlist of public fields)
  const [verifiedBusinesses, setVerifiedBusinesses] = useState<Business[]>([]);
  const [loadingBusinesses, setLoadingBusinesses] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCountry, setSelectedCountry] = useState<string>('ALL');
  const [selectedProvince, setSelectedProvince] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedBusiness, setSelectedBusiness] = useState<Business | null>(null);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
  const [businessMetrics, setBusinessMetrics] = useState({ leads: 0, customers: 0, requests: 0, documents: 0, loading: false, error: false });

  // Derived filter options
  const availableCountries = Array.from(new Set(verifiedBusinesses.map(b => b.country_code))).filter(Boolean);
  const availableProvinces = Array.from(new Set(verifiedBusinesses.map(b => b.province))).filter(Boolean);
  const availableCategories = Array.from(new Set(verifiedBusinesses.map(b => b.category))).filter(Boolean);

  const filteredBusinesses = verifiedBusinesses.filter(b => {
    const matchesSearch = searchQuery === '' || 
      b.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (b.description && b.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (b.services && b.services.some(s => s.toLowerCase().includes(searchQuery.toLowerCase())));
    
    const matchesCountry = selectedCountry === 'ALL' || b.country_code === selectedCountry;
    const matchesProvince = selectedProvince === 'ALL' || b.province === selectedProvince;
    const matchesCategory = selectedCategory === 'ALL' || b.category === selectedCategory;

    return matchesSearch && matchesCountry && matchesProvince && matchesCategory;
  });

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      if (event === 'PASSWORD_RECOVERY') {
        setAuthMode('updatePassword');
        setPasswordInput('');
        setAuthMessage(lang === 'pt' ? 'Defina uma nova palavra-passe para a sua conta.' : 'Set a new password for your account.');
        setAuthModalOpen(true);
      }
    });

    fetchVerifiedBusinesses();
    fetchActiveCountries().then(setActiveCountries).catch(() => setActiveCountries([]));

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    let active = true;
    if (!user?.id) {
      setProfileRole(null);
      return () => { active = false; };
    }
    supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
      .then(({ data, error }) => {
        if (active) setProfileRole(error ? null : (data?.role || null));
      });
    return () => { active = false; };
  }, [user?.id]);

  useEffect(() => {
    let active = true;
    const loadBusinessMetrics = async () => {
      if (profileRole !== 'business_owner' || !user?.id) {
        setBusinessMetrics({ leads: 0, customers: 0, requests: 0, documents: 0, loading: false, error: false });
        return;
      }
      setBusinessMetrics((current) => ({ ...current, loading: true, error: false }));
      const { data: ownedBusinesses, error: businessesError } = await supabase
        .from('businesses').select('id').eq('owner_id', user.id);
      if (!active) return;
      if (businessesError) {
        setBusinessMetrics({ leads: 0, customers: 0, requests: 0, documents: 0, loading: false, error: true });
        return;
      }
      const businessIds = (ownedBusinesses || []).map((business) => business.id);
      if (!businessIds.length) {
        setBusinessMetrics({ leads: 0, customers: 0, requests: 0, documents: 0, loading: false, error: false });
        return;
      }
      const [leadsResult, customersResult, requestsResult, documentsResult] = await Promise.all([
        supabase.from('leads').select('id', { count: 'exact', head: true }).in('business_id', businessIds),
        supabase.from('business_customers').select('id', { count: 'exact', head: true }).in('business_id', businessIds).eq('status', 'active'),
        supabase.from('customer_service_requests').select('id', { count: 'exact', head: true }).in('business_id', businessIds),
        supabase.from('business_documents').select('id', { count: 'exact', head: true }).in('business_id', businessIds),
      ]);
      if (!active) return;
      const failed = [leadsResult, customersResult, requestsResult, documentsResult].some((result) => result.error);
      setBusinessMetrics({
        leads: leadsResult.count ?? 0,
        customers: customersResult.count ?? 0,
        requests: requestsResult.count ?? 0,
        documents: documentsResult.count ?? 0,
        loading: false,
        error: failed,
      });
    };
    void loadBusinessMetrics();
    return () => { active = false; };
  }, [profileRole, user?.id]);

  useEffect(() => {
    if (isPlatformAdmin && ['crm', 'customer_messages'].includes(currentTab)) {
      setCurrentTab('dashboard');
      return;
    }
    if (isCustomer && ['registration', 'crm'].includes(currentTab)) {
      setCurrentTab('customer_messages');
      return;
    }
    if (isModerator && ['registration', 'crm', 'customer_messages'].includes(currentTab)) {
      setCurrentTab('dashboard');
      return;
    }
    if (!isCustomer && currentTab === 'customer_messages' && profileRole) {
      setCurrentTab(profileRole === 'business_owner' ? 'crm' : 'dashboard');
      return;
    }
    if (profileRole && profileRole !== 'business_owner' && !isPlatformAdmin && currentTab === 'crm') {
      setCurrentTab('dashboard');
    }
  }, [isPlatformAdmin, isCustomer, profileRole, currentTab]);

  const fetchVerifiedBusinesses = async () => {
    setLoadingBusinesses(true);
    try {
      // SECURITY: Query strictly public allowlist of fields. Never select('*') for public tables.
      // Explicitly excludes private columns like NIF, license numbers, or business_private table.
      const publicFields = 'id, name, slug, category, subcategory, description, province, municipality, address, whatsapp, phone, email, website, logo_url, cover_url, gallery_urls, services, languages, status, verification_status, plan, is_featured, approved_at, country_code';
      
      const { data, error } = await supabase
        .from('businesses')
        .select(publicFields)
        .eq('status', 'approved')
        .eq('verification_status', 'verified')
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('Supabase fetch notice:', error.message);
        setVerifiedBusinesses([]);
      } else {
        setVerifiedBusinesses((data as Business[]) || []);
      }
    } catch (err) {
      console.error('Error fetching businesses:', err);
      setVerifiedBusinesses([]);
    } finally {
      setLoadingBusinesses(false);
    }
  };



  const signupCountries = activeCountries.length > 0 ? activeCountries : SIGNUP_COUNTRY_OPTIONS_FALLBACK;

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authSubmitInFlightRef.current) return;
    setAuthMessage('');

    const requiresCaptcha = authMode !== 'updatePassword';
    if (requiresCaptcha && !captchaToken) {
      setAuthMessage(lang === 'pt' ? 'Conclua a verificação de segurança antes de continuar.' : 'Complete the security check before continuing.');
      return;
    }
    authSubmitInFlightRef.current = true;
    setIsAuthSubmitting(true);

    try {
      if (!supabaseConfigStatus.configured) {
        throw new Error(supabaseConfigStatus.reason || (lang === 'pt' ? 'Configuração Supabase em falta.' : 'Supabase configuration missing.'));
      }

      if (authMode === 'recovery') {
        const { error } = await supabase.auth.resetPasswordForEmail(emailInput.trim(), {
          redirectTo: window.location.origin,
          captchaToken,
        });
        if (error) throw error;
        setAuthMessage(lang === 'pt'
          ? 'Se existir uma conta com este email, receberá uma mensagem com o link para redefinir a palavra-passe. Verifique também o spam.'
          : 'If an account exists for this email, a password reset link will be sent. Please also check spam.');
      } else if (authMode === 'updatePassword') {
        if (passwordInput.length < 8) throw new Error(lang === 'pt' ? 'A nova palavra-passe deve ter pelo menos 8 caracteres.' : 'The new password must be at least 8 characters.');
        const { error } = await supabase.auth.updateUser({ password: passwordInput });
        if (error) throw error;
        setPasswordInput('');
        setAuthMessage(lang === 'pt' ? 'Palavra-passe actualizada. Já pode entrar na sua conta.' : 'Password updated. You can now sign in.');
        setAuthMode('signin');
      } else if (authMode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({
          email: emailInput.trim(),
          password: passwordInput,
          options: { captchaToken },
        });
        setCaptchaToken('');
        setCaptchaResetKey((current) => current + 1);
        if (error) throw error;
        setAuthMessage(lang === 'pt' ? 'Sessão iniciada com sucesso!' : 'Logged in successfully!');
        setAuthModalOpen(false);
      } else {
        const trimmedName = fullNameInput.trim();
        if (trimmedName.length < 2) {
          setAuthMessage(
            lang === 'pt'
              ? 'Indique o seu nome completo real para concluir o registo.'
              : 'Please enter your full name to complete registration.'
          );
          return;
        }

        const matchedCountry = signupCountries.find((c) => c.code === signupCountryCode);
        const countryName = matchedCountry?.name_pt || 'Angola';

        const { data, error } = await supabase.auth.signUp({
          email: emailInput.trim(),
          password: passwordInput,
          options: {
            captchaToken,
            data: {
              full_name: trimmedName,
              country: countryName,
              country_code: signupCountryCode,
              phone: phoneInput.trim() || undefined,
              account_type: 'business_owner',
            },
          },
        });
        setCaptchaToken('');
        setCaptchaResetKey((current) => current + 1);
        if (error) throw error;

        if (data.session?.user) {
          await syncOwnProfileAfterSignup({
            userId: data.session.user.id,
            fullName: trimmedName,
            countryName,
            countryCode: signupCountryCode,
            phone: phoneInput.trim() || undefined,
          });
        }

        setAuthMessage(
          lang === 'pt'
            ? 'Registo efectuado com os seus dados reais! Verifique o seu email se aplicável.'
            : 'Registration complete! Please verify your email if required.'
        );
        setFullNameInput('');
        setPhoneInput('');
        setPasswordInput('');
        setAuthModalOpen(false);
      }
    } catch (err: any) {
      setCaptchaToken('');
      setCaptchaResetKey((current) => current + 1);
      setAuthMessage(err.message || (lang === 'pt' ? 'Erro na autenticação' : 'Authentication error'));
    } finally {
      authSubmitInFlightRef.current = false;
      setIsAuthSubmitting(false);
    }
  };



  return (
    <div className="min-h-screen bg-[#FFFFFF] text-gray-900 flex flex-col font-sans">
      
      {/* Header */}
      <Header
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        lang={lang}
        setLang={setLang}
        user={user}
        onOpenAuth={() => setAuthModalOpen(true)}
        unreadNotificationsCount={unreadNotificationsCount}
      />

      {/* Main Content Area */}
      <main className="flex-grow">
        {!supabaseConfigStatus.configured && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs">
            <div className="max-w-7xl mx-auto flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                <strong>{lang === 'pt' ? 'Configuração Supabase pendente:' : 'Supabase configuration pending:'}</strong> {supabaseConfigStatus.reason}
              </span>
            </div>
          </div>
        )}
        {currentTab === 'home' && (
          <div>
            <HeroCinematic
              onExplore={() => setCurrentTab('directory')}
              onRegister={isCustomer || isModerator ? undefined : () => setCurrentTab('registration')}
              lang={lang}
            />

            {/* Verified Directory Preview Section (Real Supabase Data Only) */}
            <section className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="flex flex-col md:flex-row md:items-end justify-between mb-12">
                <div>
                  <span className="text-[#123B66] text-xs font-bold tracking-widest uppercase bg-[#123B66]/10 px-3 py-1 rounded-full">
                    {lang === 'pt' ? 'EXCELÊNCIA CORPORATIVA' : 'CORPORATE EXCELLENCE'}
                  </span>
                  <h2 className="text-3xl sm:text-4xl font-serif font-bold text-[#08234A] mt-3">
                    {lang === 'pt' ? 'Empresas Aprovadas & Verificadas' : 'Approved & Verified Businesses'}
                  </h2>
                  <p className="text-gray-600 text-sm mt-2 max-w-xl">
                    {lang === 'pt'
                      ? 'Dados reais obtidos em tempo real do directório oficial protegido por RLS (apenas campos públicos permitidos).'
                      : 'Real-time verified data retrieved directly from the official RLS-protected directory (public allowlist fields only).'}
                  </p>
                </div>
                <button
                  onClick={() => setCurrentTab('directory')}
                  className="mt-4 md:mt-0 inline-flex items-center gap-2 text-sm font-bold text-[#123B66] hover:text-[#08234A] transition-colors"
                >
                  {lang === 'pt' ? 'Ver Directório Completo' : 'View Full Directory'} <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {loadingBusinesses ? (
                <div className="text-center py-16 text-gray-400">
                  <div className="w-8 h-8 border-4 border-[#F2A900] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                  <p className="text-sm">{lang === 'pt' ? 'A carregar empresas verificadas...' : 'Loading verified businesses...'}</p>
                </div>
              ) : filteredBusinesses.length === 0 ? (
                <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center shadow-sm">
                  <Inbox className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <h3 className="text-base font-bold text-gray-800">
                    {lang === 'pt' ? 'Nenhuma empresa verificada encontrada' : 'No verified businesses found'}
                  </h3>
                  <p className="text-xs text-gray-500 mt-1 max-w-md mx-auto">
                    {lang === 'pt'
                      ? 'De acordo com as políticas RLS, apenas empresas aprovadas e com verificação activa são exibidas no directório público.'
                      : 'Per RLS policies, only approved businesses with active verification are displayed in the public directory.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  {filteredBusinesses.slice(0, 3).map((b) => (
                    <div key={b.id} className="bg-white rounded-2xl border border-gray-200/80 shadow-lg hover:shadow-xl transition-all p-6 flex flex-col justify-between group">
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                          <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                            <CheckCircle className="w-3.5 h-3.5" /> Verified
                          </span>
                          <span className="text-xs font-bold text-[#F2A900] bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                            {b.country_code} - {b.province}
                          </span>
                        </div>
                        <h3 className="text-xl font-bold font-serif text-[#08234A] group-hover:text-[#123B66] transition-colors">
                          {b.name}
                        </h3>
                        <p className="text-xs font-medium text-gray-500 mt-1">{getBusinessSectorLabel(b.category, lang)}</p>
                        <p className="text-sm text-gray-600 mt-3 line-clamp-3 leading-relaxed">
                          {b.description || (lang === 'pt' ? 'Sem descrição detalhada fornecida.' : 'No detailed description provided.')}
                        </p>
                      </div>

                      <div className="pt-6 mt-6 border-t border-gray-100 flex items-center justify-between">
                        <span className="text-xs font-semibold text-gray-400">ID: {b.id.slice(0, 8)}...</span>
                        <button
                          onClick={() => setCurrentTab('directory')}
                          className="text-xs font-bold text-[#123B66] hover:underline flex items-center gap-1"
                        >
                          {lang === 'pt' ? 'Ver Perfil' : 'View Profile'} <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Brand Identity & Logo Showcase Banner */}
            <section className="bg-[#08234A] text-white py-16 border-y border-[#F2A900]/30">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
                <div className="inline-block p-4 rounded-3xl bg-white/5 border border-[#F2A900]/40 mb-6 shadow-2xl">
                  <img src="/logo.png" alt="Official Logo" className="h-20 w-auto mx-auto object-contain" />
                </div>
                <h3 className="text-2xl sm:text-3xl font-serif font-bold mb-3">Angola Connect Africa Business</h3>
                <p className="text-sm text-gray-300 italic max-w-xl mx-auto mb-6">
                  "Conectando Mercados. Criando Oportunidades."
                </p>
                <div className="flex flex-wrap items-center justify-center gap-6 text-xs text-[#F2A900] font-semibold uppercase tracking-wider">
                  <span>• {lang === 'pt' ? 'Parcerias Estratégicas' : 'Strategic Partnerships'}</span>
                  <span>• {lang === 'pt' ? 'Negócios Transfronteiriços' : 'Cross-border Business'}</span>
                  <span>• {lang === 'pt' ? 'África Conectada' : 'Connected Africa'}</span>
                  <span>• {lang === 'pt' ? 'Crescimento Sustentável' : 'Sustainable Growth'}</span>
                </div>
              </div>
            </section>
          </div>
        )}

        {currentTab === 'directory' && (
          <div className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <span className="text-[#123B66] text-xs font-bold tracking-widest uppercase bg-[#123B66]/10 px-3 py-1 rounded-full">
                {lang === 'pt' ? 'MÓDULO OFICIAL' : 'OFFICIAL MODULE'}
              </span>
              <h1 className="text-3xl sm:text-4xl font-serif font-bold text-[#08234A] mt-3">
                {lang === 'pt' ? 'Directório de Empresas Verificadas' : 'Verified Business Directory'}
              </h1>
              <p className="text-gray-600 text-sm mt-3">
                {lang === 'pt'
                  ? 'Explore empresas aprovadas em Angola e nos corredores comerciais africanos com conformidade RLS e verificação rigorosa.'
                  : 'Explore approved businesses in Angola and African trade corridors with RLS compliance and rigorous verification.'}
              </p>
            </div>

            {/* Filter & Search Bar */}
            <div className="bg-white rounded-2xl shadow-xl p-6 sm:p-8 border border-gray-200 mb-8">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                {/* Search Text */}
                <div className="md:col-span-1 relative">
                  <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                    {lang === 'pt' ? 'Pesquisa Geral' : 'General Search'}
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={lang === 'pt' ? 'Nome, sector ou serviço...' : 'Name, sector or service...'}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#123B66]"
                    />
                  </div>
                </div>

                {/* Country Filter */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                    {lang === 'pt' ? 'País' : 'Country'}
                  </label>
                  <select
                    value={selectedCountry}
                    onChange={(e) => setSelectedCountry(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#123B66] bg-white"
                  >
                    <option value="ALL">{lang === 'pt' ? 'Todos os Países' : 'All Countries'}</option>
                    {availableCountries.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                {/* Province Filter */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                    {lang === 'pt' ? 'Província / Região' : 'Province / Region'}
                  </label>
                  <select
                    value={selectedProvince}
                    onChange={(e) => setSelectedProvince(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#123B66] bg-white"
                  >
                    <option value="ALL">{lang === 'pt' ? 'Todas as Províncias' : 'All Provinces'}</option>
                    {availableProvinces.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>

                {/* Category Filter */}
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                    {lang === 'pt' ? 'Sector de Actividade' : 'Activity Sector'}
                  </label>
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#123B66] bg-white"
                  >
                    <option value="ALL">{lang === 'pt' ? 'Todos os Sectores' : 'All Sectors'}</option>
                    {availableCategories.map((cat) => (
                      <option key={cat} value={cat}>{getBusinessSectorLabel(cat, lang)}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-gray-500 pt-4 border-t border-gray-100">
                <span>
                  {lang === 'pt' 
                    ? `A exibir ${filteredBusinesses.length} empresas verificadas (Directório RLS Seguro)`
                    : `Showing ${filteredBusinesses.length} verified businesses (Secure RLS Directory)`}
                </span>
                {(selectedCountry !== 'ALL' || selectedProvince !== 'ALL' || selectedCategory !== 'ALL' || searchQuery !== '') && (
                  <button
                    onClick={() => {
                      setSelectedCountry('ALL');
                      setSelectedProvince('ALL');
                      setSelectedCategory('ALL');
                      setSearchQuery('');
                    }}
                    className="text-[#123B66] font-bold hover:underline"
                  >
                    {lang === 'pt' ? 'Limpar Filtros' : 'Clear Filters'}
                  </button>
                )}
              </div>
            </div>

            {/* Results Grid / List */}
            {loadingBusinesses ? (
              <div className="text-center py-16 text-gray-400">
                <div className="w-8 h-8 border-4 border-[#F2A900] border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                <p className="text-xs">{lang === 'pt' ? 'A consultar base de dados Supabase...' : 'Loading Supabase data...'}</p>
              </div>
            ) : filteredBusinesses.length === 0 ? (
              <div className="bg-white rounded-2xl shadow-xl p-16 text-center border border-gray-200">
                <Inbox className="w-16 h-16 text-gray-300 mx-auto mb-3" />
                <h3 className="text-lg font-bold text-gray-800">
                  {lang === 'pt' ? 'Nenhuma empresa verificada encontrada' : 'No verified businesses found'}
                </h3>
                <p className="text-xs text-gray-500 mt-1 max-w-md mx-auto">
                  {lang === 'pt'
                    ? 'Tente ajustar os filtros de pesquisa ou remover os critérios seleccionados. Apenas empresas com estatuto aprovado e verificação activa são apresentadas.'
                    : 'Try adjusting your search filters or clearing criteria. Only approved and active-verified businesses are displayed.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredBusinesses.map((b) => (
                  <div 
                    key={b.id}
                    role="button"
                    tabIndex={0}
                    aria-label={lang === 'pt' ? `Abrir perfil de ${b.name}` : `Open profile for ${b.name}`}
                    onClick={() => setSelectedBusiness(b)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        setSelectedBusiness(b);
                      }
                    }}
                    className="bg-white rounded-2xl border border-gray-200 shadow-sm hover:shadow-xl transition-all p-6 flex flex-col justify-between cursor-pointer group focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F2A900]"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                        <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                          <CheckCircle className="w-3.5 h-3.5" /> Verified
                        </span>
                        <span className="text-xs font-bold text-[#F2A900] bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                          {b.country_code} • {b.province}
                        </span>
                      </div>

                      <div className="flex min-w-0 items-center gap-3 mb-3">
                        <div className="w-12 h-12 rounded-xl bg-gray-100 border border-gray-200 flex items-center justify-center font-bold text-[#123B66] text-lg shrink-0 overflow-hidden">
                          {b.logo_url ? (
                            <img src={b.logo_url} alt={b.name} className="w-full h-full object-cover" />
                          ) : (
                            b.name[0]
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="text-lg font-bold font-serif text-[#08234A] group-hover:text-[#123B66] transition-colors line-clamp-1">
                            {b.name}
                          </h3>
                          <p className="text-xs font-medium text-gray-500">{getBusinessSectorLabel(b.category, lang)}</p>
                        </div>
                      </div>

                      <p className="text-xs text-gray-600 line-clamp-3 leading-relaxed mt-3">
                        {b.description || (lang === 'pt' ? 'Sem descrição institucional detalhada.' : 'No detailed institutional description.')}
                      </p>

                      {b.services && b.services.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-4">
                          {b.services.slice(0, 3).map((srv, idx) => (
                            <span key={idx} className="text-[10px] bg-gray-100 text-gray-700 px-2 py-0.5 rounded-md font-medium">
                              {srv}
                            </span>
                          ))}
                          {b.services.length > 3 && (
                            <span className="text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded-md font-medium">
                              +{b.services.length - 3}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="pt-5 mt-5 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2">
                      <span className="min-w-0 text-[11px] text-gray-400 flex items-center gap-1 break-words">
                        <MapPin className="w-3 h-3" /> {b.municipality || b.province}
                      </span>
                      <span className="shrink-0 text-xs font-bold text-[#123B66] group-hover:underline flex items-center gap-1">
                        {lang === 'pt' ? 'Ver Perfil Completo' : 'View Full Profile'} <ExternalLink className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {currentTab === 'customer_messages' && (
          <CustomerMessagesPortal userId={user?.id || ''} lang={lang} />
        )}

        {currentTab === 'crm' && (
          <CRMPortal
            userId={user?.id || ''}
            lang={lang}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {currentTab === 'registration' && (
          <BusinessRegistrationPortal
            user={user}
            lang={lang}
            onOpenAuth={() => setAuthModalOpen(true)}
            onDirectoryRefresh={fetchVerifiedBusinesses}
            onNavigateToDirectory={() => setCurrentTab('directory')}
            onUnreadCountChange={setUnreadNotificationsCount}
          />
        )}

        {currentTab === 'opportunities' && (
          <BusinessOpportunitiesPortal
            userId={user?.id || ''}
            role={profileRole}
            lang={lang}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {currentTab === 'investors' && (
          <InvestorMfaGate userId={user?.id || ''} lang={lang}>
            <>
              <InvestorConnectionsPortal
                userId={user?.id || ''}
                lang={lang}
                onOpenAuth={() => setAuthModalOpen(true)}
              />
              <InvestmentOpportunitiesPortal
                userId={user?.id || ''}
                lang={lang}
                onOpenAuth={() => setAuthModalOpen(true)}
              />
            </>
          </InvestorMfaGate>
        )}

        {currentTab === 'events' && (
          <EventsPortal
            userId={user?.id || ''}
            email={user?.email || ''}
            lang={lang}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {currentTab === 'delegations' && (
          <TradeDelegationsPortal
            userId={user?.id || ''}
            lang={lang}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {currentTab === 'talents' && (
          <TalentProfilesPortal
            userId={user?.id || ''}
            role={profileRole}
            lang={lang}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {currentTab === 'dashboard' && (
          <div className="py-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="bg-[#08234A] text-white rounded-3xl p-8 sm:p-10 shadow-2xl border border-[#F2A900]/30">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8 pb-6 border-b border-gray-800">
                <div>
                  <span className="text-xs font-bold text-[#F2A900] uppercase tracking-wider">{isPlatformAdmin ? (lang === 'pt' ? 'Governação da plataforma' : 'Platform governance') : isCustomer ? (lang === 'pt' ? 'Área reservada ao cliente' : 'Customer area') : (lang === 'pt' ? 'Painel Executivo Empresarial' : 'Business Executive Dashboard')}</span>
                  <h2 className="text-2xl sm:text-3xl font-serif font-bold mt-1">{isPlatformAdmin ? (lang === 'pt' ? 'Administração & Controlo Operacional' : 'Administration & Operations Control') : isCustomer ? (lang === 'pt' ? 'A minha conta' : 'My account') : (lang === 'pt' ? 'Gestão de Negócio & CRM' : 'Business Management & CRM')}</h2>
                  <p className="text-sm text-gray-300 mt-2">{isPlatformAdmin ? (lang === 'pt' ? 'Supervisione o fluxo da plataforma, acompanhe áreas operacionais e consulte os módulos sem assumir a gestão comercial das empresas.' : 'Supervise platform workflows and operational areas without taking over business commercial management.') : isCustomer ? (lang === 'pt' ? 'Consulte empresas, acompanhe os seus pedidos e mantenha as suas conversas num espaço próprio. Não inclui ferramentas de gestão empresarial.' : 'Explore businesses, track your requests and manage conversations in your own space. Business-management tools are not included.') : (lang === 'pt' ? 'Acompanhe a actividade da sua empresa.' : 'Monitor your business activity.')}</p>
                </div>
                {user ? (
                  <span className="px-4 py-2 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-bold">
                    {lang === 'pt' ? 'Sessão Activa' : 'Active Session'}: {user.email}
                  </span>
                ) : (
                  <button onClick={() => setAuthModalOpen(true)} className="bg-[#F2A900] text-[#08234A] px-5 py-2.5 rounded-xl font-bold text-sm shadow-lg hover:brightness-110 transition-all">
                    {lang === 'pt' ? 'Iniciar Sessão no Painel' : 'Sign in to Dashboard'}
                  </button>
                )}
              </div>

              {isPlatformAdmin ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    {id:'directory',title:lang==='pt'?'Directório de Empresas':'Business Directory',description:lang==='pt'?'Consultar empresas aprovadas e verificadas, sem alterar a gestão comercial.':'Review approved and verified businesses without taking over commercial management.'},
                    {id:'registration',title:lang==='pt'?'Verificação de Empresas':'Business Verification',description:lang==='pt'?'Analisar candidaturas, documentos, decisões de aprovação e registos de auditoria.':'Review applications, documents, approval decisions and audit records.'},
                    {id:'investors',title:lang==='pt'?'Investidores & Conexões':'Investors & Connections',description:lang==='pt'?'Verificar perfis de investidores e acompanhar pedidos de conexão entre empresas e investidores.':'Verify investor profiles and oversee business-investor connection requests.'},
                  ].map((item)=>(
                    <article key={item.id} className="bg-white/5 border border-white/10 rounded-2xl p-5 flex flex-col">
                      <h3 className="font-bold text-[#F2A900]">{item.title}</h3>
                      <p className="text-sm text-gray-300 mt-2 flex-1">{item.description}</p>
                      <button onClick={()=>setCurrentTab(item.id)} className="mt-5 self-start rounded-lg bg-[#F2A900] text-[#08234A] px-4 py-2 text-xs font-bold hover:brightness-110">
                        {lang==='pt'?'Abrir área':'Open area'}
                      </button>
                    </article>
                  ))}
                  <div className="sm:col-span-2 lg:col-span-4 rounded-xl border border-white/10 bg-white/5 p-4 text-xs text-gray-300">
                    {lang==='pt'?'O ADM não cria empresas, não gere clientes de empresas e não envia mensagens em nome de empresas. As acções de governação e moderação serão disponibilizadas por permissões específicas e registadas na auditoria.':'The platform admin does not create businesses, manage business customers or send messages on behalf of businesses. Governance and moderation actions will be provided through scoped permissions and audit logging.'}
                  </div>
                  <div className="sm:col-span-2 lg:col-span-4"><PlatformGovernanceOverview lang={lang} /></div>
                  <div className="sm:col-span-2 lg:col-span-4"><AdminPaymentsPortal userId={user?.id || ''} role={profileRole} lang={lang} /></div>
                  <div className="sm:col-span-2 lg:col-span-4"><AdminReviewsPortal role={profileRole} lang={lang} /></div>
                  <div className="sm:col-span-2 lg:col-span-4"><AdminCommissionsPortal role={profileRole} lang={lang} /></div>
                </div>
              ) : isModerator ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[
                    {id:'directory',title:lang==='pt'?'Directório público':'Public directory',description:lang==='pt'?'Consultar empresas aprovadas e verificadas, sem alterar os seus registos.':'Review approved and verified businesses without changing their records.'},
                    {id:'opportunities',title:lang==='pt'?'Oportunidades':'Opportunities',description:lang==='pt'?'Consultar oportunidades disponíveis na plataforma.':'Review opportunities available on the platform.'},
                    {id:'events',title:lang==='pt'?'Eventos e actividades':'Events and activities',description:lang==='pt'?'Consultar eventos e actividades publicados.':'Review published events and activities.'},
                  ].map((item)=>(
                    <article key={item.id} className="bg-white/5 border border-white/10 rounded-2xl p-5 flex flex-col">
                      <h3 className="font-bold text-[#F2A900]">{item.title}</h3>
                      <p className="text-sm text-gray-300 mt-2 flex-1">{item.description}</p>
                      <button onClick={()=>setCurrentTab(item.id)} className="mt-5 self-start rounded-lg bg-[#F2A900] text-[#08234A] px-4 py-2 text-xs font-bold hover:brightness-110">
                        {lang==='pt'?'Consultar':'Open'}
                      </button>
                    </article>
                  ))}
                  <div className="sm:col-span-2 lg:col-span-3 rounded-xl border border-white/10 bg-white/5 p-4 text-xs text-gray-300">
                    {lang==='pt'?'O perfil de moderador tem acesso limitado à consulta e acompanhamento. Não pode criar empresas, aprovar registos, alterar perfis, gerir CRM ou executar decisões administrativas globais.':'The moderator profile has limited review access. It cannot create businesses, approve registrations, change profiles, manage CRM or perform global administrative decisions.'}
                  </div>
                </div>
              ) : isCustomer ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[
                    {id:'directory',title:lang==='pt'?'Directório de Empresas':'Business Directory',description:lang==='pt'?'Descubra empresas aprovadas e verificadas e consulte os seus produtos e serviços.':'Discover approved and verified businesses and explore their products and services.'},
                    {id:'customer_messages',title:lang==='pt'?'As minhas mensagens e pedidos':'My messages and requests',description:lang==='pt'?'Converse com empresas e acompanhe pedidos de informação, reserva ou compra.':'Message businesses and track information, booking or purchase requests.'},
                    {id:'opportunities',title:lang==='pt'?'Oportunidades':'Opportunities',description:lang==='pt'?'Consulte oportunidades disponíveis ao público e participe quando elegível.':'Explore public opportunities and participate when eligible.'},
                    {id:'investors',title:lang==='pt'?'Investidores':'Investors',description:lang==='pt'?'Consulte a área de investidores e as condições de participação.':'Explore the investor area and participation requirements.'},
                    {id:'events',title:lang==='pt'?'Eventos e actividades':'Events and activities',description:lang==='pt'?'Descubra eventos e inscreva-se quando as condições permitirem.':'Discover events and register when eligible.'},
                  ].map((item)=>(
                    <article key={item.id} className="bg-white/5 border border-white/10 rounded-2xl p-5 flex flex-col">
                      <h3 className="font-bold text-[#F2A900]">{item.title}</h3>
                      <p className="text-sm text-gray-300 mt-2 flex-1">{item.description}</p>
                      <button onClick={()=>setCurrentTab(item.id)} className="mt-5 self-start rounded-lg bg-[#F2A900] text-[#08234A] px-4 py-2 text-xs font-bold hover:brightness-110">
                        {lang==='pt'?'Abrir área':'Open area'}
                      </button>
                    </article>
                  ))}
                  <div className="sm:col-span-2 lg:col-span-3 rounded-xl border border-white/10 bg-white/5 p-4 text-xs text-gray-300">
                    {lang==='pt'?'A sua conta permite interagir com empresas e sectores através das áreas próprias. Não tem acesso ao CRM, carteira de clientes, leads, catálogo administrativo ou tarefas internas das empresas.':'Your account can interact with businesses and sectors through their dedicated areas. It does not have access to business CRM, customer portfolios, leads, administrative catalogues or internal business tasks.'}
                  </div>
                </div>
              ) : profileRole === 'business_owner' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  <div className="bg-white/5 border border-white/10 rounded-2xl p-6"><p className="text-xs text-gray-400 uppercase">{lang==='pt'?'Leads Comerciais':'Sales Leads'}</p><p className="text-3xl font-bold text-[#F2A900] mt-2">{businessMetrics.loading ? '…' : businessMetrics.error ? '—' : businessMetrics.leads}</p><p className="text-xs text-gray-400 mt-1">{businessMetrics.error ? (lang==='pt'?'Não foi possível carregar':'Could not load') : (lang==='pt'?'Total no CRM':'Total in CRM')}</p></div>
                  <div className="bg-white/5 border border-white/10 rounded-2xl p-6"><p className="text-xs text-gray-400 uppercase">{lang==='pt'?'Clientes Activos':'Active Customers'}</p><p className="text-3xl font-bold text-[#F2A900] mt-2">{businessMetrics.loading ? '…' : businessMetrics.error ? '—' : businessMetrics.customers}</p><p className="text-xs text-gray-400 mt-1">{lang==='pt'?'Clientes com estado activo':'Customers marked active'}</p></div>
                  <div className="bg-white/5 border border-white/10 rounded-2xl p-6"><p className="text-xs text-gray-400 uppercase">{lang==='pt'?'Pedidos de Clientes':'Customer Requests'}</p><p className="text-3xl font-bold text-[#F2A900] mt-2">{businessMetrics.loading ? '…' : businessMetrics.error ? '—' : businessMetrics.requests}</p><p className="text-xs text-gray-400 mt-1">{lang==='pt'?'Pedidos recebidos na plataforma':'Requests received on the platform'}</p></div>
                  <div className="bg-white/5 border border-white/10 rounded-2xl p-6"><p className="text-xs text-gray-400 uppercase">{lang==='pt'?'Documentos Submetidos':'Documents Submitted'}</p><p className="text-3xl font-bold text-emerald-400 mt-2">{businessMetrics.loading ? '…' : businessMetrics.error ? '—' : businessMetrics.documents}</p><p className="text-xs text-gray-400 mt-1">{lang==='pt'?'Registos documentais da empresa':'Business document records'}</p></div>
                  <div className="mt-2 pt-6 border-t border-gray-800 sm:col-span-2 lg:col-span-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <p className="text-xs text-gray-300">{lang==='pt'?'Aceda ao módulo de Registo & Verificação para gerir a submissão da sua empresa.':'Open Registration & Verification to manage your business submission.'}</p>
                    <button onClick={()=>setCurrentTab('registration')} className="bg-[#F2A900] text-[#08234A] px-5 py-2.5 rounded-xl font-bold text-xs hover:brightness-110 transition-all whitespace-nowrap shrink-0">{lang==='pt'?'Gerir Registo & Verificação':'Manage Registration & Verification'}</button>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
                  <h3 className="font-bold text-[#F2A900]">{lang==='pt'?'Painel específico do perfil':'Profile-specific workspace'}</h3>
                  <p className="text-sm text-gray-300 mt-2">{user ? (lang==='pt'?'As permissões da sua conta não incluem a gestão comercial de uma empresa. Utilize apenas as áreas correspondentes ao seu perfil.':'Your account does not include business commercial-management permissions. Please use only the areas assigned to your profile.') : (lang==='pt'?'Inicie sessão para aceder às funções correspondentes à sua conta.':'Sign in to access the functions assigned to your account.')}</p>
                  <div className="flex flex-wrap gap-3 mt-5">
                    <button onClick={()=>setCurrentTab('directory')} className="rounded-lg bg-[#F2A900] text-[#08234A] px-4 py-2 text-xs font-bold">{lang==='pt'?'Consultar directório':'Browse directory'}</button>
                    {!isCustomer && !isModerator && user && <button onClick={()=>setCurrentTab('registration')} className="rounded-lg border border-white/20 px-4 py-2 text-xs font-semibold text-white">{lang==='pt'?'Área de verificação':'Verification area'}</button>}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

      </main>

      {/* Auth Modal */}
      {authModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm sm:items-center">
          <div className="my-4 max-h-[calc(100vh-2rem)] w-full max-w-md overflow-y-auto overscroll-contain rounded-3xl border border-gray-100 bg-white p-6 shadow-2xl relative sm:my-8 sm:p-8">
            <button
              onClick={() => setAuthModalOpen(false)}
              className="absolute top-6 right-6 text-gray-400 hover:text-gray-600 font-bold text-lg"
            >
              ✕
            </button>

            <div className="text-center mb-6">
              <img src="/logo.png" alt="Logo" className="h-12 w-auto mx-auto mb-3 object-contain" />
              <h3 className="text-2xl font-serif font-bold text-[#08234A]">
                {authMode === 'signin'
                  ? lang === 'pt' ? 'Iniciar Sessão' : 'Sign In'
                  : authMode === 'signup'
                    ? lang === 'pt' ? 'Registar Nova Conta' : 'Create Account'
                    : authMode === 'recovery'
                      ? lang === 'pt' ? 'Recuperar Palavra-passe' : 'Recover Password'
                      : lang === 'pt' ? 'Definir Nova Palavra-passe' : 'Set New Password'}
              </h3>
              <p className="text-xs text-gray-500 mt-1">Angola Connect Africa Business Portal</p>
            </div>

            {!supabaseConfigStatus.configured && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 font-medium flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span>{supabaseConfigStatus.reason}</span>
              </div>
            )}

            {authMessage && (
              <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 text-center font-medium">
                {authMessage}
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {authMode === 'signup' && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                      {lang === 'pt' ? 'Nome Completo *' : 'Full Name *'}
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={fullNameInput}
                        onChange={(e) => setFullNameInput(e.target.value)}
                        placeholder={lang === 'pt' ? 'Nome completo do responsável' : 'Full name'}
                        className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#123B66]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                        {lang === 'pt' ? 'País *' : 'Country *'}
                      </label>
                      <select
                        required
                        value={signupCountryCode}
                        onChange={(e) => setSignupCountryCode(e.target.value)}
                        className="w-full px-3 py-3 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#123B66] bg-white"
                      >
                        {signupCountries.map((c) => (
                          <option key={c.code} value={c.code}>
                            {lang === 'pt' ? c.name_pt : c.name_en} ({c.code})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                        {lang === 'pt' ? 'Telefone (Opcional)' : 'Phone (Optional)'}
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-gray-400 absolute left-3 top-3.5" />
                        <input
                          type="tel"
                          value={phoneInput}
                          onChange={(e) => setPhoneInput(e.target.value)}
                          placeholder="+244 ..."
                          className="w-full pl-9 pr-3 py-3 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#123B66]"
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}

              {authMode !== 'updatePassword' && <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">{lang === 'pt' ? 'Email Corporativo' : 'Business Email'}</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
                  <input
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder={lang === 'pt' ? 'ex: empresa@angolaconnect.africa' : 'e.g. company@angolaconnect.africa'}
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#123B66]"
                  />
                </div>
              </div>}

              {authMode !== 'recovery' && <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">{authMode === 'updatePassword' ? (lang === 'pt' ? 'Nova palavra-passe' : 'New password') : (lang === 'pt' ? 'Palavra-passe' : 'Password')}</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
                  <input
                    type="password"
                    required
                    minLength={authMode === 'updatePassword' ? 8 : 6}
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-gray-300 text-sm focus:outline-none focus:border-[#123B66]"
                  />
                </div>
              </div>}

              {authMode !== 'updatePassword' && <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
                <p className="mb-3 text-xs font-semibold text-gray-700">
                  {lang === 'pt' ? 'Verificação de segurança' : 'Security verification'}
                </p>
                <HCaptchaWidget
                  siteKey={import.meta.env.VITE_HCAPTCHA_SITE_KEY || ''}
                  lang={lang}
                  resetKey={captchaResetKey}
                  onVerify={setCaptchaToken}
                  onExpire={() => setCaptchaToken('')}
                  onError={() => {
                    setCaptchaToken('');
                    setAuthMessage(lang === 'pt' ? 'Não foi possível carregar a verificação. Actualize a página e tente novamente.' : 'The security check could not load. Refresh the page and try again.');
                  }}
                />
              </div>}

              <button
                type="submit"
                disabled={!supabaseConfigStatus.configured || isAuthSubmitting || (authMode !== 'updatePassword' && !captchaToken)}
                className="w-full bg-[#08234A] text-white py-3.5 rounded-xl font-bold text-sm shadow-lg hover:bg-[#123B66] transition-colors disabled:opacity-50"
              >
                {isAuthSubmitting ? (lang === 'pt' ? 'A processar...' : 'Processing...') : authMode === 'signin' ? (lang === 'pt' ? 'Entrar no Sistema' : 'Sign In') : authMode === 'signup' ? (lang === 'pt' ? 'Criar Registo' : 'Create Account') : authMode === 'recovery' ? (lang === 'pt' ? 'Enviar link de recuperação' : 'Send recovery link') : (lang === 'pt' ? 'Actualizar palavra-passe' : 'Update password')}
              </button>
            </form>

            {authMode === 'signin' && <div className="text-center mt-3">
              <button type="button" onClick={() => { setAuthMessage(''); setAuthMode('recovery'); setCaptchaToken(''); setCaptchaResetKey((current) => current + 1); }} className="text-xs font-semibold text-[#123B66] hover:underline">
                {lang === 'pt' ? 'Esqueci-me da palavra-passe' : 'Forgot password?'}
              </button>
            </div>}

            <div className="text-center mt-6 pt-4 border-t border-gray-100">
              <button
                type="button"
                onClick={() => {
                  setAuthMessage('');
                  setAuthMode(authMode === 'signup' || authMode === 'recovery' || authMode === 'updatePassword' ? 'signin' : 'signup');
                }}
                className="text-xs font-semibold text-[#123B66] hover:underline"
              >
                {authMode === 'signin'
                  ? lang === 'pt' ? 'Não tem conta? Registe-se agora' : 'No account? Register now'
                  : lang === 'pt' ? 'Voltar ao início de sessão' : 'Back to sign in'}
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedBusiness && (
        <BusinessPublicProfile
          business={selectedBusiness}
          userId={user?.id || ''}
          userEmail={user?.email || ''}
          lang={lang}
          onClose={() => setSelectedBusiness(null)}
          onOpenAuth={() => setAuthModalOpen(true)}
          onOpenCRM={() => { setSelectedBusiness(null); setCurrentTab(isCustomer ? 'customer_messages' : 'crm'); }}
          onOpenMessages={() => { setSelectedBusiness(null); setCurrentTab(isCustomer ? 'customer_messages' : 'crm'); }}
        />
      )}

      {/* Footer */}
      <Footer lang={lang} isAuthenticated={Boolean(user?.id)} profileRole={profileRole} onNavigate={(tab) => { setCurrentTab(tab); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />

    </div>
  );
}
