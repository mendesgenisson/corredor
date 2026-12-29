'use client';

import React, { useEffect, useState } from 'react';
import { getSupabaseClient } from '@/lib/supabase';
import { Lock, Mail, Eye, EyeOff, Loader2, AlertCircle, ShieldCheck, User, CheckCircle2, Users } from 'lucide-react';

export function LoginScreen() {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [pendingGuildInvite, setPendingGuildInvite] = useState<{ code: string; name: string } | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem('pacerun_pending_group_invite');
      if (!raw) return;
      const parsed = JSON.parse(raw) as { code?: string; name?: string };
      if (parsed.code) {
        setPendingGuildInvite({
          code: parsed.code,
          name: parsed.name || `Guilda ${parsed.code}`,
        });
        setMode('signup');
      }
    } catch {
      // ignora erro de leitura
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const supabase = getSupabaseClient();
    if (!supabase) {
      setErrorMsg('Supabase não está configurado neste ambiente.');
      return;
    }

    if (!email.trim() || !password) {
      setErrorMsg('Preencha seu e-mail e sua senha.');
      return;
    }

    if (mode === 'signup') {
      if (!fullName.trim()) {
        setErrorMsg('Informe seu nome completo para criar a conta.');
        return;
      }
      if (password.length < 6) {
        setErrorMsg('A senha deve ter pelo menos 6 caracteres.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('As senhas não conferem.');
        return;
      }
    }

    setIsLoading(true);
    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo:
              typeof window !== 'undefined' ? window.location.origin : undefined,
            data: {
              full_name: fullName.trim(),
            },
          },
        });

        if (error) {
          const msg = error.message.toLowerCase();
          if (msg.includes('already registered')) {
            setErrorMsg('Este e-mail já possui cadastro. Clique em "Entrar" para acessar.');
          } else if (msg.includes('signups not allowed')) {
            setErrorMsg('Cadastro de novos usuários está desativado no Supabase Auth.');
          } else {
            setErrorMsg(error.message);
          }
          return;
        }

        if (data.user && !data.session) {
          setSuccessMsg(
            'Conta criada! Verifique seu e-mail para confirmar o cadastro e depois entre com sua senha.'
          );
          setMode('login');
          setPassword('');
          setConfirmPassword('');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) {
          const msg = error.message.toLowerCase();
          if (msg.includes('invalid login credentials')) {
            setErrorMsg('E-mail ou senha incorretos.');
          } else if (msg.includes('email not confirmed')) {
            setErrorMsg('E-mail ainda não confirmado. Verifique sua caixa de entrada.');
          } else {
            setErrorMsg(error.message);
          }
        }
      }
    } catch {
      setErrorMsg('Não foi possível conectar ao servidor de autenticação.');
    } finally {
      setIsLoading(false);
    }
  };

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
              Acesso Privado • Treinamento &amp; Garmin Sync
            </p>
          </div>
        </div>

        {/* Card de Login / Cadastro */}
        <div className="rounded-xl border border-[#DCE7E2] bg-white p-6 shadow-[0_4px_16px_rgba(0,0,0,0.05)] space-y-4">
          {pendingGuildInvite && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#059669]/35 bg-[#ECFDF5] p-3 text-xs text-[#064E3B]">
              <Users className="h-4 w-4 text-[#059669] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="font-extrabold leading-snug">
                  Convite para a guilda &ldquo;{pendingGuildInvite.name}&rdquo;
                </p>
                <p className="text-[11px] text-[#047857] mt-0.5">
                  Crie sua conta ou entre para participar automaticamente no mapa ({pendingGuildInvite.code}).
                </p>
              </div>
            </div>
          )}

          {/* Switcher Entrar / Criar conta */}
          <div className="grid grid-cols-2 rounded-lg bg-[#F6FAF8] p-1 border border-[#DCE7E2]">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg(null);
              }}
              className={`rounded-md py-2 text-xs font-bold transition-colors ${
                mode === 'login'
                  ? 'bg-[#059669] text-white shadow-xs'
                  : 'text-[#556B63] hover:text-[#142620]'
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              className={`rounded-md py-2 text-xs font-bold transition-colors ${
                mode === 'signup'
                  ? 'bg-[#059669] text-white shadow-xs'
                  : 'text-[#556B63] hover:text-[#142620]'
              }`}
            >
              Criar conta
            </button>
          </div>

          <div className="space-y-1">
            <h2 className="text-base font-extrabold text-[#142620]">
              {mode === 'login' ? 'Entrar na sua conta' : 'Crie seu acesso no PassoLargo'}
            </h2>
            <p className="text-xs text-[#556B63]">
              {mode === 'login'
                ? 'Acesse seus treinos individuais e o feed de atividades.'
                : 'Seus treinos e planilha são individuais; suas corridas concluídas aparecem no feed.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'signup' && (
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#556B63] mb-1">
                  Nome Completo
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-2.5 h-4 w-4 text-[#556B63]" />
                  <input
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Seu nome"
                    required
                    className="w-full rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] pl-9 pr-3 py-2.5 text-xs text-[#142620] placeholder-[#556B63] focus:border-[#059669] focus:bg-white focus:outline-none transition-colors"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#556B63] mb-1">
                E-mail
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-[#556B63]" />
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu@email.com"
                  required
                  className="w-full rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] pl-9 pr-3 py-2.5 text-xs text-[#142620] placeholder-[#556B63] focus:border-[#059669] focus:bg-white focus:outline-none transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#556B63] mb-1">
                Senha
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-[#556B63]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] pl-9 pr-10 py-2.5 text-xs text-[#142620] placeholder-[#556B63] focus:border-[#059669] focus:bg-white focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-2 p-0.5 text-[#556B63] hover:text-[#142620]"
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

            {mode === 'signup' && (
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#556B63] mb-1">
                  Confirmar Senha
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 h-4 w-4 text-[#556B63]" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repita a senha"
                    required
                    className="w-full rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] pl-9 pr-3 py-2.5 text-xs text-[#142620] placeholder-[#556B63] focus:border-[#059669] focus:bg-white focus:outline-none transition-colors"
                  />
                </div>
              </div>
            )}

            {successMsg && (
              <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            {errorMsg && (
              <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-60 py-2.5 text-xs font-bold text-white shadow-sm active:scale-95 transition-all"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {mode === 'login' ? 'Entrando...' : 'Criando conta...'}
                </>
              ) : mode === 'login' ? (
                'Entrar no PassoLargo'
              ) : (
                'Criar minha conta'
              )}
            </button>
          </form>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#556B63]">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          <span>Sessão protegida via Supabase Auth + RLS</span>
        </div>
      </div>
    </div>
  );
}
