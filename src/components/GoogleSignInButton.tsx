"use client";

import React from 'react';
import { message } from 'antd';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { getGoogleConfig, googleLogin } from '@/services/authService';
import { roleHome } from '@/utils/roles';
import type { Role } from '@/types';

const GSI_SRC = 'https://accounts.google.com/gsi/client';

type GoogleId = {
  initialize: (cfg: { client_id: string; callback: (r: { credential?: string }) => void }) => void;
  renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
};
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

function loadGsi(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) return resolve();
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GSI_SRC}"]`);
    const s = existing ?? document.createElement('script');
    s.addEventListener('load', () => resolve());
    s.addEventListener('error', () => reject(new Error('gsi failed to load')));
    if (!existing) {
      s.src = GSI_SRC;
      s.async = true;
      document.head.appendChild(s);
    }
  });
}

interface GoogleSignInButtonProps {
  /** v2 draws the divider with tokens and reports errors through onError instead of the global toast */
  variant?: 'legacy' | 'v2';
  /** where to go after sign-in; defaults to the role home */
  redirectFor?: (role: Role | undefined | null) => string;
  onError?: (message: string) => void;
}

/** "Continue with Google". Renders nothing unless the server says Google sign-in is switched on. */
const GoogleSignInButton: React.FC<GoogleSignInButtonProps> = ({ variant = 'legacy', redirectFor = roleHome, onError }) => {
  const { login: setAuth } = useAuth();
  const router = useRouter();
  const holder = React.useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = React.useState(false);
  const onErrorRef = React.useRef(onError);
  onErrorRef.current = onError;

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const cfg = await getGoogleConfig();
        if (cancelled || !cfg.enabled || !cfg.clientId) return;
        await loadGsi();
        if (cancelled || !holder.current || !window.google) return;
        window.google.accounts.id.initialize({
          client_id: cfg.clientId,
          callback: async (resp) => {
            if (!resp.credential) return;
            try {
              const { token } = await googleLogin(resp.credential);
              const user = await setAuth(token!); // Google sign-in never gives an admin
              if (!onErrorRef.current) message.success('Welcome!');
              router.push(redirectFor(user?.role));
            } catch {
              if (onErrorRef.current) onErrorRef.current('Google sign-in did not work. Please try again, or use your email below.');
              else message.error('Google sign-in failed. Please try again.');
            }
          },
        });
        window.google.accounts.id.renderButton(holder.current, {
          theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular',
          // never wider than the card (a fixed 320 clips on a 360 px phone); Google accepts 200..400
          width: Math.max(200, Math.min(320, Math.floor(holder.current.parentElement?.clientWidth || holder.current.clientWidth || 320))),
        });
        setEnabled(true);
      } catch {
        /* Google blocked or offline: the email form still works. */
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setAuth, router]);

  return (
    <div className={enabled ? 'mb-4' : 'hidden'}>
      <div ref={holder} className="flex justify-center" />
      {variant === 'v2' ? (
        <div className="my-4 flex items-center text-step--1 text-ink-soft">
          <div className="flex-1 border-t border-line" /><span className="px-3">or use email</span><div className="flex-1 border-t border-line" />
        </div>
      ) : (
        <div className="flex items-center my-4 text-xs text-gray-400">
          <div className="flex-1 border-t" /><span className="px-3">or use email</span><div className="flex-1 border-t" />
        </div>
      )}
    </div>
  );
};

export default GoogleSignInButton;
