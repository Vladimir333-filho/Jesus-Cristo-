import React, { useEffect, useRef, useState } from 'react';

type HCaptchaApi = {
  render: (container: HTMLElement, options: {
    sitekey: string;
    callback: (token: string) => void;
    'expired-callback'?: () => void;
    'error-callback'?: () => void;
  }) => string | number;
  reset: (widgetId?: string | number) => void;
  remove: (widgetId: string | number) => void;
};

declare global {
  interface Window {
    hcaptcha?: HCaptchaApi;
  }
}

type HCaptchaWidgetProps = {
  siteKey: string;
  lang: 'pt' | 'en';
  resetKey: number;
  onVerify: (token: string) => void;
  onExpire: () => void;
  onError: () => void;
};

const HCAPTCHA_SCRIPT_URL = 'https://js.hcaptcha.com/1/api.js?render=explicit';

function loadHCaptcha(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.hcaptcha) {
      resolve();
      return;
    }

    const existingScript = document.querySelector<HTMLScriptElement>('script[data-hcaptcha-script="true"]');
    if (existingScript) {
      if (existingScript.dataset.loaded === 'true' && window.hcaptcha) {
        resolve();
        return;
      }
      existingScript.addEventListener('load', () => resolve(), { once: true });
      existingScript.addEventListener('error', () => reject(new Error('hCaptcha script failed to load')), { once: true });
      if (window.hcaptcha) resolve();
      return;
    }

    const script = document.createElement('script');
    script.src = HCAPTCHA_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.dataset.hcaptchaScript = 'true';
    script.onload = () => {
      script.dataset.loaded = 'true';
      resolve();
    };
    script.onerror = () => reject(new Error('hCaptcha script failed to load'));
    document.head.appendChild(script);
  });
}

export function HCaptchaWidget({ siteKey, lang, resetKey, onVerify, onExpire, onError }: HCaptchaWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | number | null>(null);
  const callbacksRef = useRef({ onVerify, onExpire, onError });
  const [loadError, setLoadError] = useState(false);

  callbacksRef.current = { onVerify, onExpire, onError };

  useEffect(() => {
    let cancelled = false;
    if (!siteKey.trim()) {
      setLoadError(true);
      return;
    }

    loadHCaptcha()
      .then(() => {
        if (cancelled || !containerRef.current || !window.hcaptcha) return;
        widgetIdRef.current = window.hcaptcha.render(containerRef.current, {
          sitekey: siteKey,
          hl: lang === 'pt' ? 'pt' : 'en',
          callback: (token) => callbacksRef.current.onVerify(token),
          'expired-callback': () => callbacksRef.current.onExpire(),
          'error-callback': () => callbacksRef.current.onError(),
        });
        setLoadError(false);
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError(true);
          callbacksRef.current.onError();
        }
      });

    return () => {
      cancelled = true;
      if (widgetIdRef.current !== null && window.hcaptcha) {
        window.hcaptcha.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [siteKey, lang]);

  useEffect(() => {
    if (widgetIdRef.current !== null && window.hcaptcha) {
      window.hcaptcha.reset(widgetIdRef.current);
    }
  }, [resetKey]);

  if (!siteKey.trim() || loadError) {
    return (
      <p className="text-xs text-red-700" role="alert">
        {siteKey.trim()
          ? (lang === 'pt' ? 'Não foi possível carregar o hCaptcha. Verifique a ligação e tente novamente.' : 'Could not load hCaptcha. Check your connection and try again.')
          : (lang === 'pt' ? 'Configuração hCaptcha pendente: falta a chave pública do widget.' : 'hCaptcha configuration is pending: the public widget key is missing.')}
      </p>
    );
  }

  return <div ref={containerRef} className="min-h-[78px]" aria-label="hCaptcha security verification" />;
}
