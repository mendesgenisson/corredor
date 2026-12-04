'use client';

import React, { useState } from 'react';
import { getSupabaseClient } from '@/lib/supabase';
import { Flame, Lock, Mail, Eye, EyeOff, Loader2, AlertCircle, ShieldCheck } from 'lucide-react';

export function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const supabase = getSupabaseClient();
    if (!supabase) {
      setErrorMsg('Supabase não está configurado neste ambiente.');
      return;
    }

    if (!email.trim() || !password) {
      setErrorMsg('Preencha seu e-mail e sua senha.');
      return;
    }

    setIsLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        const msg = error.message.toLowerCase();
        if (msg.includes('invalid login credentials')) {
          setErrorMsg('E-mail ou senha incorretos.');
        } else if (msg.includes('email not confirmed')) {
          setErrorMsg('E-mail ainda não confirmado. Confirme o usuário no painel do Supabase.');
        } else {
          setErrorMsg(error.message);
        }
      }
    } catch {
      setErrorMsg('Não foi possível conectar ao servidor de autenticação.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F7FA] flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm space-y-6">
        {/* Marca */}
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#FC4C02] text-white shadow-md">
            <Flame className="h-7 w-7 fill-white/20" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-[#242428]">
              PACE<span className="text-[#FC4C02]">RUN</span>
            </h1>
            <p className="text-xs text-[#6D6D78] font-medium">
              Acesso Privado • Treinamento &amp; Garmin Sync
            </p>
          </div>
        </div>

        {/* Card de Login */}
        <div className="rounded-xl border border-[#E5E5EA] bg-white p-6 shadow-[0_4px_16px_rgba(0,0,0,0.05)] space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-extrabold text-[#242428]">Entrar na sua conta</h2>
            <p className="text-xs text-[#6D6D78]">
              Use o e-mail e a senha cadastrados no Supabase Auth.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6D6D78] mb-1">
                E-mail
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-[#6D6D78]" />
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu@email.com"
                  required
                  className="w-full rounded-lg border border-[#E5E5EA] bg-[#F7F7FA] pl-9 pr-3 py-2.5 text-xs text-[#242428] placeholder-[#6D6D78] focus:border-[#FC4C02] focus:bg-white focus:outline-none transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6D6D78] mb-1">
                Senha
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-[#6D6D78]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full rounded-lg border border-[#E5E5EA] bg-[#F7F7FA] pl-9 pr-10 py-2.5 text-xs text-[#242428] placeholder-[#6D6D78] focus:border-[#FC4C02] focus:bg-white focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-2 p-0.5 text-[#6D6D78] hover:text-[#242428]"
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#FC4C02] hover:bg-[#E34402] disabled:opacity-60 py-2.5 text-xs font-bold text-white shadow-sm active:scale-95 transition-all"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Entrando...
                </>
              ) : (
                'Entrar no PaceRun'
              )}
            </button>
          </form>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#6D6D78]">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          <span>Sessão protegida via Supabase Auth + RLS</span>
        </div>
      </div>
    </div>
  );
}
