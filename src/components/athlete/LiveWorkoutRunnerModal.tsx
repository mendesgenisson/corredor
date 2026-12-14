'use client';

import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { Workout, WorkoutLog } from '@/types';
import {
  Play,
  Pause,
  Square,
  X,
  Volume2,
  VolumeX,
  Navigation,
  ChevronRight,
  CheckCircle2,
  Flame,
  Zap,
  Wind,
  Timer,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';

interface LiveWorkoutRunnerModalProps {
  workout: Workout;
  targetPaceLabel?: string;
  targetPaceText?: string;
  onClose: () => void;
  onComplete: (log: WorkoutLog) => void;
}

interface GpsPoint {
  lat: number;
  lon: number;
  timestamp: number;
}

interface RunnerStep {
  id: 'warmup' | 'main' | 'cooldown';
  label: string;
  text: string;
}

function haversineMeters(a: GpsPoint, b: GpsPoint): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatPaceFromTotals(distanceKm: number, elapsedSeconds: number): string {
  if (distanceKm < 0.03 || elapsedSeconds <= 0) return '--:-- /km';
  const secPerKm = elapsedSeconds / distanceKm;
  if (!Number.isFinite(secPerKm) || secPerKm <= 0 || secPerKm > 1800) return '--:-- /km';
  const mins = Math.floor(secPerKm / 60);
  const secs = Math.round(secPerKm % 60);
  if (secs === 60) return `${mins + 1}:00 /km`;
  return `${mins}:${String(secs).padStart(2, '0')} /km`;
}

export function LiveWorkoutRunnerModal({
  workout,
  targetPaceLabel,
  targetPaceText,
  onClose,
  onComplete,
}: LiveWorkoutRunnerModalProps) {
  const steps = useMemo<RunnerStep[]>(() => {
    const list: RunnerStep[] = [];
    if (workout.blocks.warmup?.trim()) {
      list.push({ id: 'warmup', label: '1. Aquecimento', text: workout.blocks.warmup.trim() });
    }
    if (workout.blocks.main?.trim()) {
      list.push({ id: 'main', label: '2. Treino Principal', text: workout.blocks.main.trim() });
    }
    if (workout.blocks.cooldown?.trim()) {
      list.push({ id: 'cooldown', label: '3. Volta à Calma', text: workout.blocks.cooldown.trim() });
    }
    if (list.length === 0) {
      list.push({ id: 'main', label: 'Treino Livre', text: workout.title });
    }
    return list;
  }, [workout]);

  const [phase, setPhase] = useState<'ready' | 'running' | 'paused' | 'review'>('ready');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [distanceMeters, setDistanceMeters] = useState(0);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'searching' | 'locked' | 'unavailable'>('idle');
  const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
  const [isCheckingGps, setIsCheckingGps] = useState(false);
  const [gpsAttemptCount, setGpsAttemptCount] = useState(0);
  const [gpsPrompt, setGpsPrompt] = useState<{ title: string; message: string; steps?: string[] } | null>(null);
  const [currentStepIdx, setCurrentStepIdx] = useState(0);
  const [voiceEnabled, setVoiceEnabled] = useState(true);

  // Campos da tela final de salvamento
  const [manualDistanceKm, setManualDistanceKm] = useState('');
  const [manualDurationMin, setManualDurationMin] = useState('');
  const [rpeEffort, setRpeEffort] = useState(6);
  const [painLevel, setPainLevel] = useState<'none' | 'mild' | 'moderate' | 'severe'>('none');
  const [painLocation, setPainLocation] = useState('');
  const [feedback, setFeedback] = useState('');

  const lastPointRef = useRef<GpsPoint | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);
  const lastAnnouncedKmRef = useRef(0);
  const elapsedRef = useRef(0);
  elapsedRef.current = elapsedSeconds;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const historyPushedRef = useRef(false);
  const ignoreNextPopRef = useRef(false);

  const speak = useCallback(
    (text: string) => {
      if (!voiceEnabled || typeof window === 'undefined') return;
      try {
        if ('speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(text);
          utter.lang = 'pt-BR';
          utter.rate = 1.02;
          window.speechSynthesis.speak(utter);
        }
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(120);
        }
      } catch {
        // ignora se áudio/vibração indisponível
      }
    },
    [voiceEnabled]
  );

  const releaseWakeLock = useCallback(async () => {
    if (wakeLockRef.current) {
      try {
        await wakeLockRef.current.release();
      } catch {
        // ignora erro ao liberar
      }
      wakeLockRef.current = null;
    }
  }, []);

  const requestWakeLock = useCallback(async () => {
    if (typeof navigator === 'undefined') return;
    const navWithWake = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    if (!navWithWake.wakeLock) return;
    try {
      wakeLockRef.current = await navWithWake.wakeLock.request('screen');
    } catch {
      // wake lock opcional
    }
  }, []);

  const stopGpsWatch = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    lastPointRef.current = null;
  }, []);

  // Cronômetro
  useEffect(() => {
    if (phase !== 'running') return;
    const interval = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [phase]);

  // GPS + WakeLock quando em execução
  useEffect(() => {
    if (phase !== 'running') {
      stopGpsWatch();
      void releaseWakeLock();
      return;
    }

    void requestWakeLock();

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('unavailable');
      return;
    }

    setGpsStatus('searching');
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const acc = pos.coords.accuracy;
        setGpsAccuracy(Math.round(acc));
        setGpsStatus('locked');

        // Ignora pontos com precisão muito baixa (> 40m)
        if (acc > 40) return;

        const point: GpsPoint = {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          timestamp: pos.timestamp || Date.now(),
        };

        if (!lastPointRef.current) {
          lastPointRef.current = point;
          return;
        }

        const deltaMeters = haversineMeters(lastPointRef.current, point);
        const deltaSec = Math.max(0.5, (point.timestamp - lastPointRef.current.timestamp) / 1000);
        const speedMps = deltaMeters / deltaSec;

        // Filtra ruído parado (< 2.5m) e saltos irreais de GPS (> 11 m/s ~ 39.6 km/h)
        if (deltaMeters >= 2.5 && speedMps <= 11) {
          lastPointRef.current = point;
          setDistanceMeters((prev) => {
            const next = prev + deltaMeters;
            const completedKm = Math.floor(next / 1000);
            if (completedKm > lastAnnouncedKmRef.current) {
              lastAnnouncedKmRef.current = completedKm;
              const avgPace = formatPaceFromTotals(next / 1000, elapsedRef.current).replace('/km', 'por quilômetro');
              speak(`Quilômetro ${completedKm} concluído. Ritmo médio ${avgPace}.`);
            }
            return next;
          });
        }
      },
      () => {
        setGpsStatus('unavailable');
      },
      {
        enableHighAccuracy: true,
        maximumAge: 2000,
        timeout: 10000,
      }
    );

    return () => {
      stopGpsWatch();
      void releaseWakeLock();
    };
  }, [phase, releaseWakeLock, requestWakeLock, speak, stopGpsWatch]);

  const distanceKm = distanceMeters / 1000;
  const avgPaceText = formatPaceFromTotals(distanceKm, elapsedSeconds);
  const currentStep = steps[currentStepIdx] || steps[0];

  const startWorkoutNow = useCallback(() => {
    setGpsPrompt(null);
    setPhase('running');
    speak(`Iniciando treino. ${currentStep.label}.`);
  }, [currentStep.label, speak]);

  const handleStart = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('unavailable');
      setGpsPrompt({
        title: 'GPS indisponível neste aparelho',
        message:
          'Este navegador não oferece suporte a GPS. Você pode continuar no modo cronômetro e informar a distância ao finalizar.',
      });
      return;
    }

    setIsCheckingGps(true);
    setGpsStatus('searching');

    let permState: PermissionState | null = null;
    try {
      if (navigator.permissions && typeof navigator.permissions.query === 'function') {
        const perm = await navigator.permissions.query({ name: 'geolocation' });
        permState = perm.state;
      }
    } catch {
      permState = null;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsCheckingGps(false);
        setGpsAccuracy(Math.round(pos.coords.accuracy));
        setGpsStatus('locked');
        startWorkoutNow();
      },
      (err) => {
        setIsCheckingGps(false);
        setGpsStatus('unavailable');
        setGpsAttemptCount((c) => c + 1);

        if (err.code === 1 || permState === 'denied') {
          setGpsPrompt({
            title: 'Permissão de localização bloqueada no Android',
            message:
              'Por segurança, o Android exige que você libere o GPS manualmente. Assim que voltar para o PassoLargo, o app detecta sozinho:',
            steps: [
              'Arraste o topo da tela do Samsung e ligue o ícone "Local" (GPS).',
              'Atalho rápido: segure o ícone do PassoLargo na tela inicial → ⓘ (Info) → Permissões → Local → Permitir durante o uso.',
              'Volte para o PassoLargo — o GPS será detectado automaticamente!',
            ],
          });
        } else {
          setGpsPrompt({
            title: 'GPS do celular desligado ou sem sinal',
            message:
              'Ligue o Local no celular e volte para esta tela — o PassoLargo detecta automaticamente:',
            steps: [
              'Arraste o topo da tela do Samsung para baixo e ative o botão "Local" (GPS).',
              'Se estiver em ambiente fechado, aproxime-se de uma janela ou área aberta.',
              'Ao voltar para o app, ele verifica o GPS sozinho (ou toque em "Continuar sem GPS").',
            ],
          });
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 6000,
        maximumAge: 5000,
      }
    );
  }, [startWorkoutNow]);

  // Re-verifica automaticamente o GPS quando o usuário volta das Configurações / barra rápida
  useEffect(() => {
    if (phase !== 'ready' || !gpsPrompt || isCheckingGps) return;
    if (typeof document === 'undefined') return;

    const handleReturnToApp = () => {
      if (document.visibilityState === 'visible') {
        void handleStart();
      }
    };

    document.addEventListener('visibilitychange', handleReturnToApp);
    window.addEventListener('focus', handleReturnToApp);
    return () => {
      document.removeEventListener('visibilitychange', handleReturnToApp);
      window.removeEventListener('focus', handleReturnToApp);
    };
  }, [phase, gpsPrompt, isCheckingGps, handleStart]);

  const handlePauseToggle = () => {
    if (phase === 'running') {
      setPhase('paused');
      speak('Treino pausado.');
    } else if (phase === 'paused') {
      setPhase('running');
      speak('Retomando treino.');
    }
  };

  const handleNextStep = () => {
    if (currentStepIdx < steps.length - 1) {
      const nextIdx = currentStepIdx + 1;
      setCurrentStepIdx(nextIdx);
      speak(`Próximo bloco: ${steps[nextIdx].label}.`);
    }
  };

  const handleGoToReview = () => {
    setPhase('review');
    setManualDistanceKm(distanceKm.toFixed(2));
    setManualDurationMin((elapsedSeconds / 60).toFixed(2));
    speak('Treino finalizado. Confira e salve seu resultado.');
  };

  const cleanupHistoryAndClose = useCallback(() => {
    stopGpsWatch();
    void releaseWakeLock();
    if (historyPushedRef.current && typeof window !== 'undefined') {
      historyPushedRef.current = false;
      ignoreNextPopRef.current = true;
      window.history.back();
    }
    onClose();
  }, [onClose, releaseWakeLock, stopGpsWatch]);

  // Intercepta o botão "Voltar" do Android para fechar o modo corrida em vez de sair do app
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!historyPushedRef.current) {
      window.history.pushState({ pacerunOverlay: 'runner' }, '');
      historyPushedRef.current = true;
    }

    const handlePopState = () => {
      if (ignoreNextPopRef.current) {
        ignoreNextPopRef.current = false;
        return;
      }
      if (!historyPushedRef.current) return;

      const currentPhase = phaseRef.current;
      if (currentPhase === 'review') {
        setPhase('paused');
        window.history.pushState({ pacerunOverlay: 'runner' }, '');
        return;
      }

      if (currentPhase === 'running' || currentPhase === 'paused') {
        const ok = window.confirm('Deseja cancelar o treino em andamento sem salvar?');
        if (!ok) {
          window.history.pushState({ pacerunOverlay: 'runner' }, '');
          return;
        }
      }

      historyPushedRef.current = false;
      stopGpsWatch();
      void releaseWakeLock();
      onClose();
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [onClose, releaseWakeLock, stopGpsWatch]);

  const handleConfirmSave = (e: React.FormEvent) => {
    e.preventDefault();
    const finalDist = Math.max(0, Number(manualDistanceKm.replace(',', '.')) || 0);
    const parsedDurMin = Number(manualDurationMin.replace(',', '.'));
    const finalMins =
      Number.isFinite(parsedDurMin) && parsedDurMin > 0
        ? Number(parsedDurMin.toFixed(2))
        : Number((elapsedSeconds / 60).toFixed(2));
    const finalSeconds = finalMins * 60;
    const finalPace =
      finalDist > 0 && finalSeconds > 0
        ? formatPaceFromTotals(finalDist, finalSeconds)
        : '--:-- /km';

    const log: WorkoutLog = {
      id: workout.log?.id || `log-app-${Date.now()}`,
      workoutId: workout.id,
      completedAt: new Date().toISOString(),
      distanceKm: Number(finalDist.toFixed(2)),
      durationMinutes: finalMins,
      avgPace: finalPace,
      rpeEffort,
      painLevel,
      painLocation: painLevel !== 'none' ? painLocation.trim() : undefined,
      athleteFeedback:
        feedback.trim() ||
        `Treino executado ao vivo no PassoLargo (${formatClock(Math.round(finalSeconds))}).`,
    };

    if (historyPushedRef.current && typeof window !== 'undefined') {
      historyPushedRef.current = false;
      ignoreNextPopRef.current = true;
      window.history.back();
    }
    onComplete(log);
  };

  const handleRequestClose = () => {
    if (phase === 'running' || phase === 'paused') {
      const ok = window.confirm('Deseja cancelar o treino em andamento sem salvar?');
      if (!ok) return;
    }
    cleanupHistoryAndClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#064E3B] text-white overflow-y-auto">
      {/* Barra superior */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/15 bg-[#022C22]/80 sticky top-0 z-10">
        <div className="min-w-0">
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 block">
            Modo Corrida • PassoLargo GPS
          </span>
          <h2 className="text-sm font-extrabold truncate">{workout.title}</h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setVoiceEnabled((v) => !v)}
            className="rounded-lg border border-white/20 bg-white/10 p-2 text-white hover:bg-white/20 transition-colors"
            title={voiceEnabled ? 'Desativar avisos por voz' : 'Ativar avisos por voz'}
          >
            {voiceEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-white/60" />}
          </button>

          <button
            type="button"
            onClick={handleRequestClose}
            className="rounded-lg border border-white/20 bg-white/10 p-2 text-white hover:bg-rose-500/80 transition-colors"
            title="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {phase !== 'review' ? (
        <div className="flex-1 mx-auto w-full max-w-md px-4 py-5 flex flex-col justify-between gap-5">
          {/* Status GPS & Ritmo Alvo */}
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-bold ${
                gpsStatus === 'locked'
                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                  : gpsStatus === 'unavailable'
                    ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                    : 'bg-white/10 text-white/80 border border-white/20'
              }`}
            >
              <Navigation className="h-3 w-3" />
              {gpsStatus === 'locked'
                ? `GPS Ativo (±${gpsAccuracy ?? '--'}m)`
                : gpsStatus === 'searching'
                  ? 'Buscando sinal GPS...'
                  : gpsStatus === 'unavailable'
                    ? 'Modo Cronômetro (sem GPS)'
                    : 'GPS pronto ao iniciar'}
            </span>

            {targetPaceText && (
              <span className="rounded-full bg-white/10 border border-white/20 px-2.5 py-1 font-mono font-bold text-emerald-200">
                Alvo: {targetPaceText}
              </span>
            )}
          </div>

          {/* Painel Principal de Métricas */}
          <div className="rounded-2xl bg-[#022C22]/70 border border-white/15 p-5 text-center space-y-4 shadow-lg">
            <div>
              <span className="text-[11px] uppercase tracking-widest text-emerald-300 font-bold">
                Tempo Decorrido
              </span>
              <p className="text-5xl font-black font-mono tabular-nums tracking-tight mt-1">
                {formatClock(elapsedSeconds)}
              </p>
            </div>

            <div className="grid grid-cols-2 divide-x divide-white/15 border-t border-white/15 pt-4">
              <div className="pr-3">
                <span className="text-[10px] uppercase tracking-wider text-emerald-300 font-bold block">
                  Distância
                </span>
                <p className="text-3xl font-black tabular-nums mt-0.5">
                  {distanceKm.toFixed(2)}
                  <span className="text-sm font-bold text-emerald-200 ml-1">km</span>
                </p>
              </div>
              <div className="pl-3">
                <span className="text-[10px] uppercase tracking-wider text-emerald-300 font-bold block">
                  Pace Médio
                </span>
                <p className="text-2xl font-black font-mono tabular-nums mt-1">
                  {avgPaceText.replace(' /km', '')}
                  <span className="text-xs font-semibold text-emerald-200 ml-1">/km</span>
                </p>
              </div>
            </div>
          </div>

          {/* Bloco Atual do Treino */}
          <div className="rounded-xl bg-white text-[#142620] p-4 space-y-2.5 shadow-md">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#059669]">
                {currentStep.id === 'warmup' ? (
                  <Flame className="h-4 w-4 text-amber-500" />
                ) : currentStep.id === 'cooldown' ? (
                  <Wind className="h-4 w-4 text-sky-600" />
                ) : (
                  <Zap className="h-4 w-4 text-[#059669]" />
                )}
                {currentStep.label}
              </span>
              <span className="text-[10px] font-bold text-[#556B63]">
                Etapa {currentStepIdx + 1}/{steps.length}
              </span>
            </div>

            {targetPaceLabel && currentStep.id === 'main' && (
              <p className="text-[11px] font-bold text-[#059669] bg-[#ECFDF5] border border-[#059669]/20 rounded-md px-2.5 py-1">
                {targetPaceLabel}: {targetPaceText}
              </p>
            )}

            <p className="text-xs text-[#142620] leading-relaxed whitespace-pre-line font-medium">
              {currentStep.text}
            </p>

            {steps.length > 1 && (
              <div className="flex items-center justify-between pt-2 border-t border-[#DCE7E2]">
                <div className="flex items-center gap-1.5">
                  {steps.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setCurrentStepIdx(idx)}
                      className={`h-2 rounded-full transition-all ${
                        idx === currentStepIdx
                          ? 'w-6 bg-[#059669]'
                          : idx < currentStepIdx
                            ? 'w-2 bg-emerald-300'
                            : 'w-2 bg-[#DCE7E2]'
                      }`}
                      title={s.label}
                    />
                  ))}
                </div>

                {currentStepIdx < steps.length - 1 && (
                  <button
                    type="button"
                    onClick={handleNextStep}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#ECFDF5] hover:bg-[#059669] hover:text-white text-[#059669] px-2.5 py-1 text-[11px] font-bold transition-colors"
                  >
                    Próximo Bloco
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Aviso se o GPS estiver desativado ao iniciar */}
          {gpsPrompt && phase === 'ready' && (
            <div className="rounded-xl border border-amber-300/60 bg-amber-50 text-[#142620] p-4 space-y-3 shadow-lg">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <h4 className="text-xs font-extrabold text-amber-900">
                    {gpsPrompt.title}
                  </h4>
                  <p className="text-[11px] text-amber-900/90 leading-relaxed">
                    {gpsPrompt.message}
                  </p>
                  {gpsPrompt.steps && gpsPrompt.steps.length > 0 && (
                    <ol className="list-decimal pl-4 space-y-1 text-[11px] text-amber-950 font-medium">
                      {gpsPrompt.steps.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ol>
                  )}
                  {gpsAttemptCount > 1 && (
                    <p className="text-[10px] font-bold text-amber-800">
                      Verificado novamente ({gpsAttemptCount}x) — ainda sem sinal/permissão de GPS.
                    </p>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isCheckingGps}
                  onClick={() => void handleStart()}
                  className="flex items-center justify-center gap-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-60 py-2.5 px-3 text-xs font-extrabold text-white transition-colors"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isCheckingGps ? 'animate-spin' : ''}`} />
                  {isCheckingGps ? 'Verificando...' : 'Já ativei • Verificar GPS'}
                </button>
                <button
                  type="button"
                  onClick={startWorkoutNow}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-white hover:bg-amber-100/70 py-2.5 px-3 text-xs font-bold text-amber-900 transition-colors"
                >
                  Continuar sem GPS
                </button>
              </div>
            </div>
          )}

          {/* Controles de Execução */}
          <div className="space-y-2.5 pb-4">
            {phase === 'ready' ? (
              <button
                type="button"
                disabled={isCheckingGps}
                onClick={() => void handleStart()}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#10B981] hover:bg-[#059669] disabled:opacity-70 py-4 text-base font-black text-white shadow-lg transition-all active:scale-[0.99]"
              >
                {isCheckingGps ? (
                  <>
                    <RefreshCw className="h-5 w-5 animate-spin" />
                    VERIFICANDO GPS...
                  </>
                ) : (
                  <>
                    <Play className="h-5 w-5 fill-white" />
                    INICIAR TREINO AGORA
                  </>
                )}
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handlePauseToggle}
                  className={`flex items-center justify-center gap-2 rounded-xl py-4 text-sm font-black shadow-md transition-all active:scale-[0.99] ${
                    phase === 'running'
                      ? 'bg-amber-500 hover:bg-amber-600 text-white'
                      : 'bg-[#10B981] hover:bg-[#059669] text-white'
                  }`}
                >
                  {phase === 'running' ? (
                    <>
                      <Pause className="h-5 w-5" />
                      PAUSAR
                    </>
                  ) : (
                    <>
                      <Play className="h-5 w-5 fill-white" />
                      RETOMAR
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleGoToReview}
                  className="flex items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 py-4 text-sm font-black text-white shadow-md transition-all active:scale-[0.99]"
                >
                  <Square className="h-4 w-4 fill-white" />
                  FINALIZAR
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Tela de Revisão e Salvamento no PassoLargo */
        <form
          onSubmit={handleConfirmSave}
          className="flex-1 mx-auto w-full max-w-md px-4 py-6"
        >
          <div className="rounded-2xl bg-white text-[#142620] p-5 space-y-4 shadow-xl">
            <div className="flex items-center gap-2.5 border-b border-[#DCE7E2] pb-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#ECFDF5] text-[#059669]">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[#142620]">
                  Treino Concluído!
                </h3>
                <p className="text-xs text-[#556B63]">
                  Tempo total: <strong>{formatClock(elapsedSeconds)}</strong>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-[#556B63] mb-1">
                  Distância Real (km)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={manualDistanceKm}
                  onChange={(e) => setManualDistanceKm(e.target.value)}
                  className="w-full rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] px-3 py-2 text-sm font-bold text-[#142620] focus:border-[#059669] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-[#556B63] mb-1">
                  Duração Real (min)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={manualDurationMin}
                  onChange={(e) => setManualDurationMin(e.target.value)}
                  className="w-full rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] px-3 py-2 text-sm font-bold text-[#142620] focus:border-[#059669] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-[#DCE7E2] bg-[#ECFDF5] px-3.5 py-2.5">
              <span className="text-[11px] font-bold uppercase text-[#556B63] flex items-center gap-1.5">
                <Timer className="h-4 w-4 text-[#059669] shrink-0" />
                Pace Médio Calculado
              </span>
              <span className="text-sm font-black font-mono text-[#059669]">
                {formatPaceFromTotals(
                  Number(manualDistanceKm.replace(',', '.')) || 0,
                  (Number(manualDurationMin.replace(',', '.')) || 0) * 60
                )}
              </span>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-bold mb-1">
                <span className="text-[#556B63] uppercase text-[11px]">Esforço Percebido (RPE)</span>
                <span className="text-[#059669]">{rpeEffort}/10</span>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                value={rpeEffort}
                onChange={(e) => setRpeEffort(Number(e.target.value))}
                className="w-full accent-[#059669]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-[#556B63] mb-1">
                Sentiu alguma dor?
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { id: 'none', label: 'Nenhuma' },
                    { id: 'mild', label: 'Leve' },
                    { id: 'moderate', label: 'Moderada' },
                    { id: 'severe', label: 'Forte' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPainLevel(opt.id)}
                    className={`rounded-lg border py-1.5 text-[11px] font-bold transition-colors ${
                      painLevel === opt.id
                        ? 'bg-[#059669] text-white border-[#059669]'
                        : 'bg-[#F6FAF8] text-[#556B63] border-[#DCE7E2]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {painLevel !== 'none' && (
                <input
                  type="text"
                  value={painLocation}
                  onChange={(e) => setPainLocation(e.target.value)}
                  placeholder="Onde sentiu? (ex: panturrilha direita, joelho)"
                  className="mt-2 w-full rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] px-3 py-2 text-xs text-[#142620] focus:border-[#059669] focus:bg-white focus:outline-none"
                />
              )}
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-[#556B63] mb-1">
                Como foi o treino? (opcional)
              </label>
              <textarea
                rows={2}
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="Ex.: Me senti bem no bloco principal, ritmo encaixou fácil."
                className="w-full rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] px-3 py-2 text-xs text-[#142620] focus:border-[#059669] focus:bg-white focus:outline-none resize-none"
              />
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPhase('paused')}
                className="flex-1 rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] py-2.5 text-xs font-bold text-[#556B63] hover:text-[#142620]"
              >
                Voltar
              </button>
              <button
                type="submit"
                className="flex-[2] flex items-center justify-center gap-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] py-2.5 text-xs font-extrabold text-white shadow-sm"
              >
                <CheckCircle2 className="h-4 w-4" />
                Salvar no PassoLargo
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
