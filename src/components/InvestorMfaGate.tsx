import React, { FormEvent, useEffect, useState } from 'react';
import { ShieldCheck, Smartphone } from 'lucide-react';
import { supabase } from '../lib/supabase';

type Props = { userId: string; lang: 'pt' | 'en'; children: React.ReactNode };

export const InvestorMfaGate: React.FC<Props> = ({ userId, lang, children }) => {
  const pt = lang === 'pt';
  const [checking, setChecking] = useState(true);
  const [required, setRequired] = useState(false);
  const [factorId, setFactorId] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const prepare = async () => {
      if (!userId) { if (active) setChecking(false); return; }
      try {
        const [{ data: factors, error: factorsError }, { data: aal, error: aalError }] = await Promise.all([
          supabase.auth.mfa.listFactors(),
          supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
        ]);
        if (factorsError) throw factorsError;
        if (aalError) throw aalError;
        const verified = (factors.totp || []).find((factor) => factor.status === 'verified');
        if (verified && aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
          const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: verified.id });
          if (challengeError) throw challengeError;
          if (active) {
            setFactorId(verified.id);
            setChallengeId(challenge.id);
            setRequired(true);
          }
        }
      } catch (e: any) {
        if (active) {
          setError(e?.message || (pt ? 'Não foi possível validar a segurança da sessão.' : 'Could not verify session security.'));
          setRequired(true);
        }
      } finally { if (active) setChecking(false); }
    };
    void prepare();
    return () => { active = false; };
  }, [userId, pt]);

  const verify = async (event: FormEvent) => {
    event.preventDefault();
    if (!factorId || !challengeId || !/^\\d{6}$/.test(code)) return;
    setBusy(true); setError('');
    try {
      const { error: verifyError } = await supabase.auth.mfa.verify({ factorId, challengeId, code });
      if (verifyError) throw verifyError;
      const { data: aal, error: aalError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aalError) throw aalError;
      if (aal.currentLevel !== 'aal2') throw new Error(pt ? 'A sessão ainda não atingiu o nível de segurança exigido.' : 'Session has not reached the required assurance level.');
      setRequired(false);
    } catch (e: any) {
      setError(e?.message || (pt ? 'Código inválido ou expirado. Tente novamente.' : 'Invalid or expired code. Try again.'));
    } finally { setBusy(false); }
  };

  if (checking) return <div className="max-w-xl mx-auto px-4 py-20 text-center text-sm text-gray-500">{pt ? 'A verificar segurança da sessão…' : 'Checking session security…'}</div>;
  if (!required) return <>{children}</>;

  return <div className="max-w-xl mx-auto px-4 py-20">
    <section className="rounded-2xl border border-blue-200 bg-white p-6 shadow-sm">
      <div className="flex items-center gap-3 mb-3"><ShieldCheck className="h-7 w-7 text-[#123B66]"/><div><h2 className="text-xl font-bold text-[#08234A]">{pt ? 'Confirmação de identidade' : 'Identity verification'}</h2><p className="text-xs text-gray-500">{pt ? 'A sua conta tem autenticação adicional activa.' : 'Your account has additional authentication enabled.'}</p></div></div>
      {error && <div role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
      <form onSubmit={verify}>
        <label className="mb-2 block text-sm font-semibold text-gray-700"><Smartphone className="inline h-4 w-4 mr-1"/>{pt ? 'Introduza o código de 6 dígitos da aplicação autenticadora' : 'Enter the 6-digit code from your authenticator app'}</label>
        <input autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value.replace(/\\D/g, '').slice(0, 6))} className="w-full rounded-xl border border-gray-300 p-3 text-center font-mono text-xl tracking-[0.5em]" placeholder="000000"/>
        <button type="submit" disabled={busy || code.length !== 6 || !challengeId} className="mt-4 w-full rounded-xl bg-[#08234A] px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{busy ? (pt ? 'A confirmar…' : 'Verifying…') : (pt ? 'Confirmar e continuar' : 'Verify and continue')}</button>
      </form>
      <p className="mt-3 text-xs text-gray-500">{pt ? 'O acesso aos dados e operações de investidores fica bloqueado até à validação do segundo factor.' : 'Access to investor data and actions remains blocked until the second factor is verified.'}</p>
    </section>
  </div>;
};
