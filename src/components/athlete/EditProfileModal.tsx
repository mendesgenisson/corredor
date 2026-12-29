'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AthleteProfile } from '@/types';
import {
  DEFAULT_JOURNEY_ROUTE_ID,
  DEFAULT_JOURNEY_START_DATE,
} from '@/lib/journeyData';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Mail,
  Phone,
  Save,
  Scale,
  Sparkles,
  Target,
  Upload,
  User,
  Watch,
  X,
} from 'lucide-react';

interface EditProfileModalProps {
  athlete: AthleteProfile;
  onClose: () => void;
  onSave: (updatedAthlete: AthleteProfile) => void;
}

function formatPhoneMask(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
}

export function EditProfileModal({ athlete, onClose, onSave }: EditProfileModalProps) {
  const [name, setName] = useState(athlete.name);
  const [email, setEmail] = useState(athlete.email);
  const [phone, setPhone] = useState(formatPhoneMask(athlete.phone || ''));
  const [initialWeightKg, setInitialWeightKg] = useState<string>(
    athlete.initialWeightKg !== undefined ? athlete.initialWeightKg.toString() : ''
  );
  const [bio, setBio] = useState(athlete.paceZones.journey?.bio || '');
  const [targetRace, setTargetRace] = useState(athlete.targetRace || '');
  const [targetDistance, setTargetDistance] = useState(athlete.targetDistance || '');
  const [targetDate, setTargetDate] = useState(athlete.targetDate || '');
  const [avatarUrl, setAvatarUrl] = useState(athlete.avatarUrl);
  const [intervalsAthleteId, setIntervalsAthleteId] = useState(athlete.intervalsAthleteId || '');
  const [intervalsApiKey, setIntervalsApiKey] = useState(athlete.intervalsApiKey || '');
  const [isGarminExpanded, setIsGarminExpanded] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const historyPushedRef = useRef(false);
  const ignoreNextPopRef = useRef(false);

  // Botão Voltar do Android fecha o modal sem sair do app
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    if (!historyPushedRef.current) {
      window.history.pushState({ pacerunOverlay: 'editProfile' }, '');
      historyPushedRef.current = true;
    }

    const handlePopState = () => {
      if (ignoreNextPopRef.current) {
        ignoreNextPopRef.current = false;
        return;
      }
      if (!historyPushedRef.current) return;
      historyPushedRef.current = false;
      onClose();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseClean();
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCloseClean = () => {
    if (historyPushedRef.current && typeof window !== 'undefined') {
      historyPushedRef.current = false;
      ignoreNextPopRef.current = true;
      window.history.back();
    }
    onClose();
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (!dataUrl) return;

      const img = new Image();
      img.onload = () => {
        const maxSize = 160;
        let width = img.width;
        let height = img.height;

        if (width > height && width > maxSize) {
          height = Math.round((height * maxSize) / width);
          width = maxSize;
        } else if (height > maxSize) {
          width = Math.round((width * maxSize) / height);
          height = maxSize;
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          setAvatarUrl(canvas.toDataURL('image/jpeg', 0.72));
        } else {
          setAvatarUrl(dataUrl);
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedWeight = parseFloat(initialWeightKg.replace(',', '.'));
    const existingJourney = athlete.paceZones.journey;

    const updatedAthlete: AthleteProfile = {
      ...athlete,
      name: name.trim() || athlete.name,
      email: email.trim() || athlete.email,
      phone: phone.trim(),
      initialWeightKg: !isNaN(parsedWeight) && parsedWeight > 0 ? parsedWeight : undefined,
      targetRace: targetRace.trim() || 'Corrida Geral',
      targetDistance: targetDistance.trim() || '5km',
      targetDate: targetDate.trim(),
      avatarUrl: avatarUrl.trim() || athlete.avatarUrl,
      intervalsAthleteId: intervalsAthleteId.trim() || undefined,
      intervalsApiKey: intervalsApiKey.trim() || undefined,
      paceZones: {
        ...athlete.paceZones,
        journey: {
          routeId: existingJourney?.routeId || DEFAULT_JOURNEY_ROUTE_ID,
          startedAt: existingJourney?.startedAt || DEFAULT_JOURNEY_START_DATE,
          avatarId: existingJourney?.avatarId,
          avatarName: existingJourney?.avatarName,
          groupCode: existingJourney?.groupCode,
          groupName: existingJourney?.groupName,
          groupRole: existingJourney?.groupRole,
          bio: bio.trim() || undefined,
        },
      },
    };

    if (historyPushedRef.current && typeof window !== 'undefined') {
      historyPushedRef.current = false;
      ignoreNextPopRef.current = true;
      window.history.back();
    }
    onSave(updatedAthlete);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs sm:p-4"
      onClick={handleCloseClean}
      role="dialog"
      aria-modal="true"
      aria-label="Editar perfil"
    >
      <div
        className="w-full sm:max-w-lg max-h-[92dvh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-[#DCE7E2] bg-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="flex items-center justify-between gap-2 border-b border-[#DCE7E2] bg-[#064E3B] px-4 py-3.5 text-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={avatarUrl || athlete.avatarUrl}
              alt={name}
              className="h-9 w-9 rounded-full object-cover ring-2 ring-emerald-300/60 shrink-0"
            />
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold truncate">Editar Perfil e Cadastro</h3>
              <p className="text-[11px] text-emerald-200 truncate">
                Atualize seus dados pessoais, metas e integrações
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCloseClean}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors shrink-0"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Informações Pessoais e Físicas */}
          <div className="rounded-xl border border-[#DCE7E2] bg-[#F6FAF8] p-4 space-y-3.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#059669] flex items-center gap-1.5">
              <User className="h-4 w-4" /> Informações Pessoais e Físicas
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#142620] mb-1">
                  Nome Completo
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full rounded-lg border border-[#DCE7E2] bg-white px-3 py-2 text-xs text-[#142620] focus:border-[#059669] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#142620] mb-1 flex items-center gap-1">
                  <Scale className="h-3.5 w-3.5 text-[#059669]" />
                  Peso Inicial (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="30"
                  max="250"
                  value={initialWeightKg}
                  onChange={(e) => setInitialWeightKg(e.target.value)}
                  placeholder="Ex: 68.5"
                  className="w-full rounded-lg border border-[#DCE7E2] bg-white px-3 py-2 text-xs text-[#142620] focus:border-[#059669] focus:outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#142620] mb-1 flex items-center gap-1">
                  <Mail className="h-3 w-3 text-[#556B63]" /> E-mail (login)
                </label>
                <input
                  type="email"
                  value={email}
                  readOnly
                  title="O e-mail está vinculado à sua conta de login"
                  className="w-full rounded-lg border border-[#DCE7E2] bg-slate-100 px-3 py-2 text-xs text-[#556B63] cursor-not-allowed focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#142620] mb-1 flex items-center gap-1">
                  <Phone className="h-3 w-3 text-[#556B63]" /> Telefone / WhatsApp
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  maxLength={15}
                  value={phone}
                  onChange={(e) => setPhone(formatPhoneMask(e.target.value))}
                  placeholder="(11) 99999-9999"
                  className="w-full rounded-lg border border-[#DCE7E2] bg-white px-3 py-2 text-xs text-[#142620] focus:border-[#059669] focus:outline-none font-mono"
                />
              </div>
            </div>

            {/* Bio / Frase do Perfil */}
            <div>
              <label className="block text-[11px] font-bold text-[#142620] mb-1 flex items-center gap-1">
                <Sparkles className="h-3 w-3 text-[#059669]" /> Bio / Frase do Perfil
              </label>
              <textarea
                rows={2}
                maxLength={140}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Escreva sua frase motivacional ou objetivo..."
                className="w-full rounded-lg border border-[#DCE7E2] bg-white px-3 py-2 text-xs text-[#142620] focus:border-[#059669] focus:outline-none resize-none"
              />
            </div>

            {/* Foto do Perfil */}
            <div className="pt-3 border-t border-[#DCE7E2] space-y-2.5">
              <label className="block text-[11px] font-bold text-[#142620] flex items-center gap-1">
                <Camera className="h-3.5 w-3.5 text-[#059669]" /> Foto do Perfil
              </label>

              <div className="flex items-center gap-3">
                <img
                  src={avatarUrl || athlete.avatarUrl}
                  alt={name}
                  className="h-14 w-14 rounded-full object-cover ring-2 ring-[#059669]/30 bg-white shrink-0"
                />
                <div className="flex-1 space-y-1">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-lg border border-[#059669] bg-[#ECFDF5] hover:bg-[#059669] hover:text-white px-3 py-2 text-xs font-bold text-[#059669] transition-all active:scale-95"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Escolher Foto
                  </button>
                  <p className="text-[10px] text-[#556B63]">
                    JPG, PNG ou WebP. Otimizada automaticamente.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Objetivos e Prova Alvo */}
          <div className="rounded-xl border border-[#DCE7E2] bg-[#F6FAF8] p-4 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#142620] flex items-center gap-1.5">
              <Target className="h-4 w-4 text-[#059669]" /> Objetivos e Prova Alvo
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-[#142620] mb-1">
                  Nome da Prova Alvo
                </label>
                <input
                  type="text"
                  value={targetRace}
                  onChange={(e) => setTargetRace(e.target.value)}
                  placeholder="Ex: Meia Maratona Internacional"
                  className="w-full rounded-lg border border-[#DCE7E2] bg-white px-3 py-2 text-xs text-[#142620] focus:border-[#059669] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#142620] mb-1">
                  Data da Prova
                </label>
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="w-full rounded-lg border border-[#DCE7E2] bg-white px-3 py-2 text-xs text-[#142620] focus:border-[#059669] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-[#142620] mb-1">
                  Distância / Meta de Tempo
                </label>
                <input
                  type="text"
                  value={targetDistance}
                  onChange={(e) => setTargetDistance(e.target.value)}
                  placeholder="Ex: 21km (Meta: Sub-1h50)"
                  className="w-full rounded-lg border border-[#DCE7E2] bg-white px-3 py-2 text-xs text-[#142620] focus:border-[#059669] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Garmin, Health Connect & Apple Health (Intervals.icu) */}
          <div className="rounded-xl border border-[#DCE7E2] bg-[#F6FAF8] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#142620] flex items-center gap-1.5">
                  <Watch className="h-4 w-4 text-[#059669]" /> Garmin &amp; Saúde (Intervals.icu)
                </h4>
                {intervalsApiKey && (
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                    Chave configurada
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setIsGarminExpanded((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#DCE7E2] bg-white hover:border-[#059669] hover:text-[#059669] px-2.5 py-1.5 text-[11px] font-bold text-[#142620] transition-colors"
              >
                {isGarminExpanded ? (
                  <>
                    Minimizar
                    <ChevronUp className="h-3.5 w-3.5" />
                  </>
                ) : (
                  <>
                    Configurar
                    <ChevronDown className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            </div>

            {isGarminExpanded && (
              <div className="space-y-3 pt-2 border-t border-[#DCE7E2]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-[#142620] mb-1">
                      Athlete ID (Intervals.icu)
                    </label>
                    <input
                      type="text"
                      value={intervalsAthleteId}
                      onChange={(e) => setIntervalsAthleteId(e.target.value)}
                      placeholder="0 (própria conta) ou i12345"
                      className="w-full rounded-lg border border-[#DCE7E2] bg-white px-3 py-2 text-xs text-[#142620] focus:border-[#059669] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#142620] mb-1">
                      API Key (Intervals.icu)
                    </label>
                    <input
                      type="password"
                      value={intervalsApiKey}
                      onChange={(e) => setIntervalsApiKey(e.target.value)}
                      placeholder="Cole a API Key do Intervals.icu"
                      className="w-full rounded-lg border border-[#DCE7E2] bg-white px-3 py-2 text-xs text-[#142620] focus:border-[#059669] focus:outline-none"
                    />
                  </div>
                </div>

                <p className="text-[11px] text-[#556B63]">
                  Gratuito: obtenha em <strong>intervals.icu → Settings → Developer Settings</strong>. Conecte Garmin Connect, Health Connect (Android) ou Apple HealthKit (iOS) para sincronizar treinos e métricas de saúde.
                </p>
              </div>
            )}
          </div>

          {/* Botões de ação */}
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={handleCloseClean}
              className="flex-1 rounded-xl border border-[#DCE7E2] bg-white py-3 text-xs font-bold text-[#556B63] hover:bg-[#F6FAF8] hover:text-[#142620] transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex-[2] flex items-center justify-center gap-2 rounded-xl bg-[#059669] hover:bg-[#047857] py-3 text-xs font-extrabold text-white shadow-sm active:scale-[0.99] transition-all"
            >
              <Save className="h-4 w-4" />
              Salvar Alterações
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
