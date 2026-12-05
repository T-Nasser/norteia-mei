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

/** Ícone oficial do Google (4 cores originais dentro de viewBox 0 0 24 24) */
function GoogleIcon({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

/**
 * Botão com a estética nativa do Norteia MEI (glass/neumórfico) sobreposto pelo botão oficial
 * transparente do Google Identity Services para garantir disparo confiável do popup OAuth.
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
      width: containerWidth || 400,
    });

    return () => {
      if (containerRef.current) containerRef.current.innerHTML = '';
    };
  }, [gsiReady, mode, tema, containerWidth]);

  if (!isGoogleAuthAvailable()) {
    return null;
  }

  const label = mode === 'criar' ? 'Cadastrar com Google' : 'Continuar com Google';

  return (
    <div
      ref={wrapperRef}
      className={`relative w-full min-h-[44px] rounded-ctl overflow-hidden ${
        disabled ? 'pointer-events-none opacity-60' : ''
      }`}
    >
      <div
        aria-hidden="true"
        className="btn btn-secondary auth-neu-btn w-full justify-center pointer-events-none select-none"
      >
        <GoogleIcon className="w-4 h-4 shrink-0" />
        <span>{label}</span>
      </div>

      <div
        ref={setContainerRef}
        aria-label={label}
        className="absolute inset-0 flex items-center justify-center opacity-0 cursor-pointer overflow-hidden"
      />
    </div>
  );
}
