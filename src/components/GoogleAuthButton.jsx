import { useEffect, useRef, useState } from 'react';
import { useTheme } from '@/components/ThemeProvider';

const ENABLE_GOOGLE_AUTH = String(import.meta.env.VITE_PUBLIC_ENABLE_GOOGLE_AUTH || '').trim() === 'true';
const GOOGLE_CLIENT_ID = String(
  import.meta.env.VITE_GOOGLE_CLIENT_ID || import.meta.env.VITE_PUBLIC_GOOGLE_CLIENT_ID || '',
)
  .trim()
  .replace(/^['"]|['"]$/g, '');

let warnedMissingClientId = false;
let gsiInitialized = false;

export function isGoogleAuthAvailable() {
  return ENABLE_GOOGLE_AUTH && Boolean(GOOGLE_CLIENT_ID);
}

/**
 * Botão oficial do Google Identity Services (ID Token JWT), renderizado diretamente visível
 * sem overlay transparente para compatibilidade total com anti-clickjacking no Chrome e Edge.
 */
export function GoogleAuthButton({ mode = 'entrar', disabled = false, onCredential, btnRef = null }) {
  const { tema } = useTheme();
  const containerRef = useRef(null);
  const wrapperRef = useRef(null);
  const onCredentialRef = useRef(onCredential);
  onCredentialRef.current = onCredential;

  const setContainerRef = (node) => {
    containerRef.current = node;
    if (btnRef && typeof btnRef === 'object') {
      btnRef.current = node;
    }
  };

  const [gsiReady, setGsiReady] = useState(
    () => typeof window !== 'undefined' && Boolean(window.google?.accounts?.id),
  );
  const [containerWidth, setContainerWidth] = useState(0);

  useEffect(() => {
    if (ENABLE_GOOGLE_AUTH && !GOOGLE_CLIENT_ID && !warnedMissingClientId) {
      warnedMissingClientId = true;
      console.warn('[Norteia MEI] VITE_GOOGLE_CLIENT_ID não configurado; login com Google desabilitado.');
    }
  }, []);

  useEffect(() => {
    if (!isGoogleAuthAvailable() || gsiReady) return undefined;
    let attempts = 0;
    const timer = window.setInterval(() => {
      attempts += 1;
      if (window.google?.accounts?.id) {
        setGsiReady(true);
        window.clearInterval(timer);
      } else if (attempts >= 50) {
        window.clearInterval(timer);
      }
    }, 200);
    return () => window.clearInterval(timer);
  }, [gsiReady]);

  useEffect(() => {
    if (!isGoogleAuthAvailable() || !wrapperRef.current) return undefined;
    const el = wrapperRef.current;
    const measure = () => {
      const w = Math.round(el.getBoundingClientRect().width || 0);
      if (w > 0) setContainerWidth(Math.min(Math.max(w, 220), 440));
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [gsiReady]);

  useEffect(() => {
    if (!isGoogleAuthAvailable() || !gsiReady || !containerRef.current) return undefined;
    const gsi = window.google?.accounts?.id;
    if (!gsi) return undefined;

    if (!gsiInitialized) {
      gsi.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (response) => {
          if (response?.credential) {
            onCredentialRef.current?.(response.credential);
          }
        },
        ux_mode: 'popup',
      });
      gsiInitialized = true;
    }

    containerRef.current.innerHTML = '';
    gsi.renderButton(containerRef.current, {
      type: 'standard',
      theme: tema === 'escuro' ? 'filled_black' : 'outline',
      size: 'large',
      text: mode === 'criar' ? 'signup_with' : 'continue_with',
      shape: 'rectangular',
      logo_alignment: 'left',
      locale: 'pt-BR',
      width: containerWidth || 380,
    });

    return () => {
      if (containerRef.current) containerRef.current.innerHTML = '';
    };
  }, [gsiReady, mode, tema, containerWidth]);

  if (!isGoogleAuthAvailable()) {
    return null;
  }

  return (
    <div
      ref={wrapperRef}
      className={`w-full min-h-[44px] flex items-center justify-center transition-opacity ${
        disabled ? 'pointer-events-none opacity-60' : ''
      }`}
    >
      {!gsiReady && (
        <div
          aria-busy="true"
          className="w-full h-[44px] rounded-ctl bg-sunken/70 border border-line animate-pulse"
        />
      )}
      <div
        ref={setContainerRef}
        className={`w-full flex items-center justify-center ${gsiReady ? 'min-h-[44px]' : 'hidden'}`}
      />
    </div>
  );
}
