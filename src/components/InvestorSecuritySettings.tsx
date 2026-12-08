import React, { useCallback, useEffect, useState } from 'react';
import { KeyRound, ShieldCheck, Smartphone, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';

type TotpFactor = { id: string; friendly_name?: string; status: string };

type Props = { userId: string; lang: 'pt' | 'en' };

export const InvestorSecuritySettings: React.FC<Props> = ({ userId, lang }) => {
  const pt = lang === 'pt';
  const [factors, setFactors] = useState<TotpFactor[]>([]);
  const [factorId, setFactorId] = useState('');
  const [qrCode, setQrCode] = useState('');
  const [secret, setSecret] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [challengeCode, setChallengeCode] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [pendingRemovalId, setPendingRemovalId] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadFactors = useCallback(async () => {
    if (!userId) { setFactors([]); setLoading(false); return; }
    setLoading(true);
    try {
      const { data, error: factorsError } = await supabase.auth.mfa.listFactors();
      if (factorsError) throw factorsError;
      setFactors((data.totp || []) as TotpFactor[]);
    } catch (e: any) {
      setError(e?.message || (pt ? 'Não foi possível consultar a autenticação.' : 'Could not load authentication factors.'));
    } finally { setLoading(false); }
  }, [userId, pt]);

  useEffect(() => { void loadFactors(); }, [loadFactors]);

  const beginEnrollment = async () => {
    setBusy(true); setError(''); setNotice('');
    try {
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'Angola Connect Africa Business',
      });
      if (enrollError) throw enrollError;
      setFactorId(data.id);
      setQrCode(data.totp.qr_code);
      setSecret(data.totp.secret);
      setVerifyCode('');
      setNotice(pt ? 'Leia o QR Code na aplicação autenticadora e introduza o código de 6 dígitos para activar.' : 'Scan the QR code in your authenticator app and enter the 6-digit code to activate it.');
    } catch (e: any) {
      setError(e?.message || (pt ? 'Não foi possível iniciar a configuração.' : 'Could not start setup.'));
    } finally { setBusy(false); }
  };

  const verifyEnrollment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!factorId || !/^\d{6}$/.test(verifyCode)) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId });
      if (challengeError) throw challengeError;
      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challenge.id,
        code: verifyCode,
      });
      if (verifyError) throw verifyError;
      setFactorId(''); setQrCode(''); setSecret(''); setVerifyCode('');
      setNotice(pt ? 'Aplicação autenticadora activada e verificada com sucesso.' : 'Authenticator app successfully enabled and verified.');
      await loadFactors();
    } catch (e: any) {
      setError(e?.message || (pt ? 'Código inválido. Confirme a hora do telemóvel e tente novamente.' : 'Invalid code. Check your phone clock and try again.'));
    } finally { setBusy(false); }
  };

  const beginChallenge = async (id: string) => {
    setBusy(true); setError(''); setNotice('');
    try {
      const { data, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: id });
      if (challengeError) throw challengeError;
      setChallengeId(data.id);
      setFactorId(id);
      setChallengeCode('');
      setNotice(pt ? 'Introduza o código actual da aplicação autenticadora para confirmar a sessão.' : 'Enter the current authenticator code to confirm this session.');
    } catch (e: any) {
      setPendingRemovalId('');
      setChallengeId('');
      setError(e?.message || (pt ? 'Não foi possível iniciar a confirmação.' : 'Could not start verification.'));
    } finally { setBusy(false); }
  };

  const verifyChallenge = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!factorId || !challengeId || !/^\d{6}$/.test(challengeCode)) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const { error: verifyError } = await supabase.auth.mfa.verify({ factorId, challengeId, code: challengeCode });
      if (verifyError) throw verifyError;
      setChallengeId(''); setChallengeCode('');
      if (pendingRemovalId) {
        const { error: removeError } = await supabase.auth.mfa.unenroll({ factorId: pendingRemovalId });
        if (removeError) throw removeError;
        await supabase.auth.refreshSession();
        setPendingRemovalId('');
        setFactorId('');
        setNotice(pt ? 'Aplicação autenticadora removida após confirmação.' : 'Authenticator removed after verification.');
      } else {
        setNotice(pt ? 'Identidade confirmada pela aplicação autenticadora.' : 'Identity confirmed by authenticator app.');
      }
      await loadFactors();
    } catch (e: any) {
      setError(e?.message || (pt ? 'Código inválido ou expirado.' : 'Invalid or expired code.'));
    } finally { setBusy(false); }
  };

  const removeFactor = async (id: string) => {
    if (!window.confirm(pt ? 'Tem a certeza de que pretende remover esta aplicação autenticadora?' : 'Are you sure you want to remove this authenticator?')) return;
    setPendingRemovalId(id);
    await beginChallenge(id);
  };

  const cancelPendingEnrollment = async (id: string) => {
    if (!window.confirm(pt ? 'Cancelar e eliminar esta configuração incompleta?' : 'Cancel and remove this incomplete setup?')) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const { error: removeError } = await supabase.auth.mfa.unenroll({ factorId: id });
      if (removeError) throw removeError;
      if (factorId === id) {
        setFactorId(''); setQrCode(''); setSecret(''); setVerifyCode('');
      }
      setNotice(pt ? 'Configuração incompleta removida. Pode iniciar novamente quando quiser.' : 'Incomplete setup removed. You can start again whenever you want.');
      await loadFactors();
    } catch (e: any) {
      setError(e?.message || (pt ? 'Não foi possível cancelar a configuração.' : 'Could not cancel setup.'));
    } finally { setBusy(false); }
  };

  const verifiedFactors = factors.filter((factor) => factor.status === 'verified');
  const pendingFactors = factors.filter((factor) => factor.status !== 'verified');

  return <section className="mb-6 rounded-2xl border border-blue-200 bg-white p-5 shadow-sm">
    <div className="flex items-center gap-2 mb-2"><ShieldCheck className="w-5 h-5 text-[#123B66]"/><h2 className="font-bold text-[#08234A]">{pt ? 'Segurança do perfil de investidor' : 'Investor profile security'}</h2></div>
    <p className="text-sm text-gray-600 mb-4">{pt ? 'Associe uma aplicação autenticadora (Google Authenticator, Microsoft Authenticator, Authy ou compatível). O código muda periodicamente e nunca deve ser partilhado.' : 'Link an authenticator app (Google Authenticator, Microsoft Authenticator, Authy or compatible). Codes rotate periodically and must never be shared.'}</p>
    {error && <div role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
    {notice && <div role="status" className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}
    {loading ? <p className="text-sm text-gray-500">{pt ? 'A verificar factores de segurança…' : 'Checking security factors…'}</p> : <>
      {verifiedFactors.length > 0 ? <div className="space-y-3">{verifiedFactors.map((factor) => <div key={factor.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-emerald-50 p-3"><div className="flex items-center gap-2"><Smartphone className="w-5 h-5 text-emerald-700"/><div><p className="text-sm font-semibold text-emerald-900">{factor.friendly_name || (pt ? 'Aplicação autenticadora' : 'Authenticator app')}</p><p className="text-xs text-emerald-800">{pt ? 'Activa e verificada' : 'Enabled and verified'}</p></div></div><div className="flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={() => void beginChallenge(factor.id)} className="rounded-lg border border-emerald-300 px-3 py-2 text-xs font-semibold text-emerald-900 disabled:opacity-50">{pt ? 'Confirmar código' : 'Verify code'}</button><button type="button" disabled={busy} onClick={() => void removeFactor(factor.id)} className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 disabled:opacity-50"><Trash2 className="w-3.5 h-3.5"/>{pt ? 'Remover' : 'Remove'}</button></div></div>)}</div> : <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{pt ? 'Ainda não existe uma aplicação autenticadora activa nesta conta.' : 'No active authenticator app is linked to this account.'}</div>}
      {pendingFactors.length > 0 && <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3"><p className="text-sm font-semibold text-amber-900">{pt ? 'Configuração incompleta detectada' : 'Incomplete setup detected'}</p><p className="mt-1 text-xs text-amber-800">{pt ? 'Uma tentativa anterior de configuração não foi concluída. Remova-a antes de iniciar outra.' : 'A previous setup attempt was not completed. Remove it before starting another.'}</p>{pendingFactors.map((factor) => <div key={factor.id} className="mt-2 flex items-center justify-between gap-2"><span className="text-xs text-amber-900">{factor.friendly_name || (pt ? 'Factor pendente' : 'Pending factor')}</span><button type="button" disabled={busy} onClick={() => void cancelPendingEnrollment(factor.id)} className="rounded-lg border border-amber-300 px-3 py-1.5 text-xs font-semibold text-amber-900 disabled:opacity-50">{pt ? 'Eliminar configuração' : 'Remove setup'}</button></div>)}</div>}
      {verifiedFactors.length === 0 && pendingFactors.length === 0 && !factorId && <button type="button" disabled={busy} onClick={() => void beginEnrollment()} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-[#08234A] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"><KeyRound className="w-4 h-4"/>{pt ? 'Configurar aplicação autenticadora' : 'Set up authenticator app'}</button>}
      {factorId && qrCode && <form onSubmit={verifyEnrollment} className="mt-4 rounded-xl border border-gray-200 p-4">
        <p className="text-sm font-semibold text-[#08234A] mb-3">{pt ? '1. Leia este QR Code com a aplicação autenticadora' : '1. Scan this QR code with your authenticator app'}</p>
        <div className="flex justify-center rounded-lg bg-white p-3"><img src={`data:image/svg+xml;utf8,${encodeURIComponent(qrCode)}`} alt="TOTP QR code" className="h-48 w-48"/></div>
        <p className="text-xs text-gray-600 mt-3">{pt ? 'Se não conseguir ler o QR Code, introduza manualmente esta chave na aplicação:' : 'If you cannot scan the QR code, manually enter this key in your app:'}</p>
        <p className="mt-1 break-all rounded-lg bg-gray-50 p-2 font-mono text-xs select-all">{secret}</p>
        <label className="mt-4 mb-1 block text-xs font-semibold text-gray-700">{pt ? '2. Código de 6 dígitos' : '2. 6-digit code'}</label>
        <input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={verifyCode} onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g,'').slice(0,6))} className="w-full rounded-lg border border-gray-300 p-3 font-mono tracking-[0.4em]" placeholder="000000"/>
        <div className="mt-3 flex justify-end gap-2"><button type="button" disabled={busy} onClick={() => void cancelPendingEnrollment(factorId)} className="rounded-lg border border-gray-300 px-3 py-2 text-sm">{pt ? 'Cancelar configuração' : 'Cancel setup'}</button><button type="submit" disabled={busy || verifyCode.length !== 6} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{busy ? (pt ? 'A verificar…' : 'Verifying…') : (pt ? 'Activar factor' : 'Enable factor')}</button></div>
      </form>}
      {challengeId && <form onSubmit={verifyChallenge} className="mt-4 rounded-xl border border-blue-200 bg-blue-50 p-4"><label className="mb-1 block text-xs font-semibold text-blue-900">{pt ? 'Código actual da aplicação autenticadora' : 'Current authenticator code'}</label><input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={challengeCode} onChange={(e) => setChallengeCode(e.target.value.replace(/\D/g,'').slice(0,6))} className="w-full rounded-lg border border-blue-200 bg-white p-3 font-mono tracking-[0.4em]" placeholder="000000"/><div className="mt-3 flex justify-end gap-2"><button type="button" onClick={() => { setChallengeId(''); setChallengeCode(''); setPendingRemovalId(''); }} className="rounded-lg border border-blue-200 px-3 py-2 text-sm">{pt ? 'Cancelar' : 'Cancel'}</button><button type="submit" disabled={busy || challengeCode.length !== 6} className="rounded-lg bg-[#08234A] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{pt ? 'Confirmar' : 'Verify'}</button></div></form>}
      <p className="mt-4 text-xs text-gray-500">{pt ? 'A autenticação por e-mail continua associada à sua conta ACAB. O código de e-mail para confirmações adicionais será activado na próxima etapa; não use o código permanente do investidor como palavra-passe.' : 'Email authentication remains linked to your ACAB account. The email code for additional confirmations will be enabled in the next step; never use your permanent investor ID as a password.'}</p>
    </>}
  </section>;
};
