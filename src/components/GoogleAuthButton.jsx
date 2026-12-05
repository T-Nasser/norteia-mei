import { useEffect, useRef, useState } from 'react';

const ENABLE_GOOGLE_AUTH = String(import.meta.env.VITE_PUBLIC_ENABLE_GOOGLE_AUTH || '').trim() === 'true';
const GOOGLE_CLIENT_ID = String(
  import.meta.env.VITE_GOOGLE_CLIENT_ID || import.meta.env.VITE_PUBLIC_GOOGLE_CLIENT_ID || '',
)
  .trim()
  .replace(/^['"]|['"]$/g, '');

let warnedMissingClientId = false;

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
 * Botão customizado oficial do Norteia MEI usando Google Identity Services OAuth2 (`initTokenClient`),
 * sem iframe embutido e sem overlay transparente.
 */
export function GoogleAuthButton({ mode = 'entrar', disabled = false, onCredential }) {
  const tokenClientRef = useRef(null);
  const onCredentialRef = useRef(onCredential);
  onCredentialRef.current = onCredential;

  const [gsiReady, setGsiReady] = useState(
    () => typeof window !== 'undefined' && Boolean(window.google?.accounts?.oauth2),
  );
  const [abrindoPopup, setAbrindoPopup] = useState(false);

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
      if (window.google?.accounts?.oauth2) {
        setGsiReady(true);
        window.clearInterval(timer);
      } else if (attempts >= 50) {
        window.clearInterval(timer);
      }
    }, 200);
    return () => window.clearInterval(timer);
  }, [gsiReady]);

  useEffect(() => {
    if (!isGoogleAuthAvailable() || !gsiReady || tokenClientRef.current) return;
    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) return;

    tokenClientRef.current = oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: 'openid email profile',
      callback: (response) => {
        setAbrindoPopup(false);
        if (response?.access_token) {
          onCredentialRef.current?.({ accessToken: response.access_token });
        }
      },
      error_callback: () => {
        setAbrindoPopup(false);
      },
    });
  }, [gsiReady]);

  if (!isGoogleAuthAvailable()) {
    return null;
  }

  const label = mode === 'criar' ? 'Cadastrar com Google' : 'Continuar com Google';
  const indisponivel = disabled || !gsiReady || abrindoPopup;

  const handleClick = () => {
    if (indisponivel || !tokenClientRef.current) return;
    setAbrindoPopup(true);
    try {
      tokenClientRef.current.requestAccessToken({ prompt: 'select_account' });
    } catch {
      setAbrindoPopup(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={indisponivel}
      className="btn btn-secondary auth-neu-btn w-full justify-center"
    >
      <GoogleIcon className="w-4 h-4 shrink-0" />
      <span>{abrindoPopup ? 'Conectando com Google...' : label}</span>
    </button>
  );
}
