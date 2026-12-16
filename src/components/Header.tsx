import React, { useEffect, useLayoutEffect, useState } from 'react';
import { Globe, Menu, X, Building2, Briefcase, TrendingUp, Calendar, Globe2, ShieldCheck, UserRound, LogIn, FileCheck2, Users, MessageCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface HeaderProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  lang: 'pt' | 'en';
  setLang: (lang: 'pt' | 'en') => void;
  user: any;
  onOpenAuth: () => void;
  unreadNotificationsCount?: number;
}

export const Header: React.FC<HeaderProps> = ({
  currentTab,
  setCurrentTab,
  lang,
  setLang,
  user,
  onOpenAuth,
  unreadNotificationsCount = 0,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileRole, setProfileRole] = useState<string | null>(null);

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

  // Restore the selected language before the browser paints the page.
  useLayoutEffect(() => {
    try {
      const savedLanguage = window.localStorage.getItem('acab-language');
      if (savedLanguage === 'pt' || savedLanguage === 'en') setLang(savedLanguage);
    } catch {
      // Storage may be unavailable in restricted browsing contexts.
    }
  }, [setLang]);

  useLayoutEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const changeLanguage = () => {
    const nextLanguage = lang === 'pt' ? 'en' : 'pt';
    try {
      window.localStorage.setItem('acab-language', nextLanguage);
    } catch {
      // The language still changes for the current session.
    }
    setLang(nextLanguage);
  };

  const navItems = [
    { id: 'home', labelPt: 'Início', labelEn: 'Home', icon: Globe },
    { id: 'directory', labelPt: 'Directório', labelEn: 'Directory', icon: Building2 },
    { id: 'registration', labelPt: 'Registo & Verificação', labelEn: 'Registration', icon: FileCheck2 },
    { id: 'crm', labelPt: 'CRM Empresarial', labelEn: 'Business CRM', icon: Users },
    { id: 'customer_messages', labelPt: 'Mensagens', labelEn: 'Messages', icon: MessageCircle },
    { id: 'opportunities', labelPt: 'Oportunidades', labelEn: 'Opportunities', icon: Briefcase },
    { id: 'investors', labelPt: 'Investidores', labelEn: 'Investors', icon: TrendingUp },
    { id: 'events', labelPt: 'Eventos', labelEn: 'Events', icon: Calendar },
    { id: 'delegations', labelPt: 'Delegações', labelEn: 'Delegations', icon: Globe2 },
    { id: 'talents', labelPt: 'Talentos', labelEn: 'Talent', icon: UserRound },
    { id: 'dashboard', labelPt: 'Painel', labelEn: 'Dashboard', icon: ShieldCheck },
  ];

  const isPlatformAdmin = profileRole === 'admin';
  const isModerator = profileRole === 'moderator';
  const isCustomer = profileRole === 'customer';
  const isBusinessOwner = profileRole === 'business_owner';
  const visibleNavItems = navItems.filter((item) => {
    if (isPlatformAdmin && ['crm', 'customer_messages'].includes(item.id)) return false;
    if (isModerator && ['registration', 'crm', 'customer_messages'].includes(item.id)) return false;
    if (isCustomer && ['registration', 'crm'].includes(item.id)) return false;
    if (isBusinessOwner && item.id === 'customer_messages') return false;
    if (user?.id && !profileRole && ['registration', 'crm', 'customer_messages'].includes(item.id)) return false;
    if (profileRole && !isPlatformAdmin && !isCustomer && !isBusinessOwner && ['crm', 'customer_messages'].includes(item.id)) return false;
    return true;
  });

  return (
    <header className="sticky top-0 z-50 bg-[#08234A]/95 backdrop-blur-md border-b border-[#F2A900]/30 text-white shadow-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex min-h-20 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
          
          {/* Logo Brand */}
          <div className="order-1 flex items-center gap-3 cursor-pointer shrink-0" onClick={() => setCurrentTab('home')}>
            <div className="h-12 w-auto bg-white/10 p-1 rounded-lg border border-[#F2A900]/40 flex items-center justify-center overflow-hidden">
              <img 
                src="/logo.png" 
                alt="Angola Connect Africa Business" 
                className="h-10 w-auto object-contain"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
            </div>
            <div className="hidden xl:block whitespace-nowrap">
              <span className="text-lg font-bold tracking-wide font-serif text-white">ANGOLA <span className="text-[#F2A900]">CONNECT</span></span>
              <p className="text-[10px] text-gray-300 tracking-widest uppercase">Africa Business Network</p>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav aria-label={lang === 'pt' ? 'Navegação principal' : 'Main navigation'} tabIndex={0} className="acab-desktop-nav order-3 hidden w-full min-w-0 items-center gap-1 overflow-x-auto pb-1 lg:flex">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setCurrentTab(item.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-all duration-200 whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-[#F2A900] text-[#08234A] shadow-md font-semibold'
                      : 'text-gray-200 hover:bg-white/10 hover:text-[#F2A900]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{lang === 'pt' ? (item.id === 'dashboard' && isPlatformAdmin ? 'Administração' : item.id === 'dashboard' && isCustomer ? 'Minha Conta' : item.labelPt) : (item.id === 'dashboard' && isPlatformAdmin ? 'Administration' : item.id === 'dashboard' && isCustomer ? 'My Account' : item.labelEn)}</span>
                  {item.id === 'registration' && unreadNotificationsCount > 0 && (
                    <span className="font-mono tabular-nums text-[10px] font-bold px-1 rounded bg-[#123B66] text-white">
                      {unreadNotificationsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Actions & Language & User */}
          <div className="order-2 ml-auto hidden shrink-0 items-center gap-3 lg:flex">
            <button
              onClick={changeLanguage}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-gray-600 bg-white/5 text-xs font-semibold text-gray-300 hover:border-[#F2A900] hover:text-[#F2A900] transition-colors"
              title="Mudar Idioma / Change Language"
            >
              <Globe className="w-3.5 h-3.5 text-[#F2A900]" />
              {lang.toUpperCase()}
            </button>

            {user ? (
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-full border border-[#F2A900]/30">
                  <div className="w-7 h-7 rounded-full bg-[#F2A900] text-[#08234A] font-bold flex items-center justify-center text-xs">
                    {user.email?.[0]?.toUpperCase() || 'U'}
                  </div>
                  <span className="text-xs font-medium text-gray-200 max-w-[120px] truncate">
                    {user.email}
                  </span>
                </div>
                <button
                  onClick={() => supabase.auth.signOut()}
                  className="text-xs font-semibold text-gray-300 hover:text-red-400 bg-white/5 hover:bg-white/10 px-3 py-1.5 rounded-lg border border-gray-700 transition-colors"
                  title={lang === 'pt' ? 'Terminar Sessão' : 'Sign out'}
                >
                  {lang === 'pt' ? 'Sair' : 'Sign out'}
                </button>
              </div>
            ) : (
              <button
                onClick={onOpenAuth}
                className="flex items-center gap-2 bg-gradient-to-r from-[#F2A900] to-[#C88700] text-[#08234A] px-4 py-2 rounded-lg text-sm font-bold shadow-lg hover:brightness-110 transition-all"
              >
                <LogIn className="w-4 h-4" />
                {lang === 'pt' ? 'Entrar / Registar' : 'Sign In'}
              </button>
            )}
          </div>

          {/* Mobile & Tablet menu button */}
          <div className="order-2 ml-auto flex items-center lg:hidden">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-md text-gray-300 hover:text-white hover:bg-white/10 focus:outline-none"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

        </div>
      </div>

      {/* Mobile & Tablet Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-[#08234A] border-b border-gray-800 px-4 pt-2 pb-6 space-y-2">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setCurrentTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-3 rounded-lg text-base font-medium ${
                  isActive ? 'bg-[#F2A900] text-[#08234A]' : 'text-gray-200 hover:bg-white/10'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-5 h-5" />
                  {lang === 'pt' ? (item.id === 'dashboard' && isCustomer ? 'Minha Conta' : item.labelPt) : (item.id === 'dashboard' && isCustomer ? 'My Account' : item.labelEn)}
                </span>
                {item.id === 'registration' && unreadNotificationsCount > 0 && (
                  <span className="font-mono tabular-nums text-xs font-bold px-2 py-0.5 rounded bg-[#123B66] text-white">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>
            );
          })}
          
          <div className="pt-4 border-t border-gray-800 flex items-center justify-between">
            <button
              onClick={changeLanguage}
              className="flex items-center gap-2 px-3 py-2 rounded border border-gray-700 text-sm text-gray-300"
            >
              <Globe className="w-4 h-4 text-[#F2A900]" />
              {lang === 'pt' ? 'Language' : 'Language'}: {lang.toUpperCase()}
            </button>

            {user ? (
              <button
                onClick={() => {
                  supabase.auth.signOut();
                  setMobileMenuOpen(false);
                }}
                className="text-xs font-semibold text-red-300 border border-red-500/40 px-4 py-2 rounded"
              >
                {lang === 'pt' ? 'Sair' : 'Sign out'}
              </button>
            ) : (
              <button
                onClick={() => {
                  onOpenAuth();
                  setMobileMenuOpen(false);
                }}
                className="bg-[#F2A900] text-[#08234A] px-4 py-2 rounded text-sm font-bold"
              >
                {lang === 'pt' ? 'Entrar' : 'Sign in'}
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
