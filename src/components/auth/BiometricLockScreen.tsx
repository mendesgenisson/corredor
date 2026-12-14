'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Fingerprint, KeyRound, Loader2, AlertCircle, ShieldCheck } from 'lucide-react';
import { verifyBiometricUnlock } from '@/lib/biometricLock';

interface BiometricLockScreenProps {
  userEmail: string | null;
  onUnlocked: () => void;
  onFallbackToPassword: () => void;
}

export function BiometricLockScreen({
  userEmail,
  onUnlocked,
  onFallbackToPassword,
}: BiometricLockScreenProps) {
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const hasAutoPromptedRef = useRef(false);

  const handleUnlock = useCallback(async () => {
    setErrorMsg(null);
    setIsVerifying(true);
    try {
      const result = await verifyBiometricUnlock();
      if (result.ok) {
        onUnlocked();
        return;
      }
      setErrorMsg(result.error || 'Não foi possível validar sua biometria.');
    } finally {
      setIsVerifying(false);
    }
  }, [onUnlocked]);

  useEffect(() => {
    if (hasAutoPromptedRef.current) return;
    hasAutoPromptedRef.current = true;
    void handleUnlock();
  }, [handleUnlock]);

  return (
    <div className="min-h-screen bg-[#F6FAF8] flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm space-y-6">
        {/* Marca */}
        <div className="flex flex-col items-center text-center space-y-2">
          <img
            src="/icons/elf-192.png"
            alt="PassoLargo"
            className="h-14 w-14 rounded-2xl object-cover shadow-md border border-[#DCE7E2]"
          />
          <div>
            <h1 className="text-2xl font-black tracking-tight text-[#142620]">
              PASSO<span className="text-[#059669]">LARGO</span>
            </h1>
            <p className="text-xs text-[#556B63] font-medium">
              App protegido por biometria
            </p>
          </div>
        </div>

        {/* Card de Desbloqueio */}
        <div className="rounded-xl border border-[#DCE7E2] bg-white p-6 shadow-[0_4px_16px_rgba(0,0,0,0.05)] space-y-4 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#ECFDF5] border border-[#059669]/25 text-[#059669]">
            {isVerifying ? (
              <Loader2 className="h-7 w-7 animate-spin" />
            ) : (
              <Fingerprint className="h-7 w-7" />
            )}
          </div>

          <div className="space-y-1">
            <h2 className="text-base font-extrabold text-[#142620]">
              Desbloqueie o PassoLargo
            </h2>
            <p className="text-xs text-[#556B63]">
              Confirme sua digital ou reconhecimento facial do aparelho para continuar.
            </p>
            {userEmail && (
              <p className="text-[11px] font-semibold text-[#059669] pt-0.5">
                {userEmail}
              </p>
            )}
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-left text-xs text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              disabled={isVerifying}
              onClick={() => void handleUnlock()}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-60 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-colors cursor-pointer"
            >
              {isVerifying ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Aguardando biometria...</span>
                </>
              ) : (
                <>
                  <Fingerprint className="h-4 w-4" />
                  <span>Desbloquear com Biometria</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={isVerifying}
              onClick={onFallbackToPassword}
              className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] hover:bg-white hover:border-[#059669]/40 disabled:opacity-50 px-4 py-2 text-xs font-bold text-[#556B63] hover:text-[#142620] transition-colors cursor-pointer"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>Usar e-mail e senha</span>
            </button>
          </div>

          <div className="pt-2 border-t border-[#DCE7E2] flex items-center justify-center gap-1.5 text-[11px] text-[#556B63]">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            <span>Verificação biométrica local via WebAuthn</span>
          </div>
        </div>
      </div>
    </div>
  );
}
