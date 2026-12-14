'use client';

import React, { useEffect, useState } from 'react';
import { AthleteProfile, HealthSummary } from '@/types';
import { formatIsoDateLocal } from '@/lib/weekUtils';
import {
  HeartPulse,
  Moon,
  Activity,
  Footprints,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Smartphone,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

interface HealthSyncCardProps {
  athlete: AthleteProfile;
  onSyncActivities?: () => Promise<void> | void;
}

const STORAGE_PREFIX = 'pacerun_health_wellness_v1_';

function formatSleep(secs?: number): string {
  if (!secs || secs <= 0) return '--';
  const totalMin = Math.round(secs / 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${h}h${m > 0 ? `${String(m).padStart(2, '0')}` : ''}`;
}

function formatDateBr(iso?: string): string {
  if (!iso || iso.length < 10) return '';
  const [, mm, dd] = iso.slice(0, 10).split('-');
  return `${dd}/${mm}`;
}

export function HealthSyncCard({ athlete, onSyncActivities }: HealthSyncCardProps) {
  const [summary, setSummary] = useState<HealthSummary | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [activePlatform, setActivePlatform] = useState<'android' | 'ios'>('android');

  const isConfigured = Boolean(athlete.intervalsApiKey && athlete.intervalsApiKey.trim().length > 0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem(`${STORAGE_PREFIX}${athlete.id}`);
      if (raw) {
        setSummary(JSON.parse(raw) as HealthSummary);
      } else {
        setSummary(null);
      }
    } catch {
      setSummary(null);
    }
  }, [athlete.id]);

  const handleSyncHealth = async () => {
    setErrorMsg(null);
    if (!isConfigured) {
      setShowGuide(true);
      setErrorMsg('Configure sua API Key do Intervals.icu em Painel Treinador → Cadastro do Atleta.');
      return;
    }

    setIsSyncing(true);
    try {
      const end = new Date();
      const start = new Date();
      start.setDate(end.getDate() - 7);

      const res = await fetch('/api/intervals/wellness', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          athleteId: athlete.intervalsAthleteId || '0',
          apiKey: athlete.intervalsApiKey,
          startDate: formatIsoDateLocal(start),
          endDate: formatIsoDateLocal(end),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || 'Falha ao sincronizar métricas de saúde.');
        return;
      }

      const nextSummary = data?.summary as HealthSummary | undefined;
      if (nextSummary) {
        setSummary(nextSummary);
        try {
          localStorage.setItem(`${STORAGE_PREFIX}${athlete.id}`, JSON.stringify(nextSummary));
        } catch {
          // ignora erro de quota
        }
      }

      if (onSyncActivities) {
        await onSyncActivities();
      }
    } catch {
      setErrorMsg('Não foi possível conectar ao servidor de saúde agora.');
    } finally {
      setIsSyncing(false);
    }
  };

  const latest = summary?.latest;
  const sleepHours = latest?.sleepSecs ? latest.sleepSecs / 3600 : summary?.avgSleepHours;
  const recoveryHint =
    sleepHours !== undefined
      ? sleepHours >= 7
        ? 'Boa recuperação de sono para manter o volume planejado.'
        : sleepHours < 6
          ? 'Sono curto registrado — priorize rodagens leves em Z2 e hidratação.'
          : 'Recuperação moderada — respeite os ritmos sem forçar os dias leves.'
      : null;

  return (
    <div className="rounded-xl border border-[#DCE7E2] bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-3">
      {/* Cabeçalho */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <HeartPulse className="h-4 w-4 text-[#059669] shrink-0" />
            <h3 className="text-xs font-extrabold text-[#142620] truncate">
              Saúde &amp; Wearables
            </h3>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1">
            <span className="inline-flex items-center rounded-full border border-[#DCE7E2] bg-[#F6FAF8] px-2 py-0.5 text-[10px] font-bold text-[#556B63]">
              Health Connect
            </span>
            <span className="inline-flex items-center rounded-full border border-[#DCE7E2] bg-[#F6FAF8] px-2 py-0.5 text-[10px] font-bold text-[#556B63]">
              Apple HealthKit
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={isSyncing}
          onClick={() => void handleSyncHealth()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#059669]/30 bg-[#ECFDF5] hover:bg-[#059669] hover:text-white disabled:opacity-60 px-2.5 py-1.5 text-[11px] font-bold text-[#059669] transition-colors shrink-0"
          title="Sincronizar Sono, FC de Repouso, HRV e corridas"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
          <span>{isSyncing ? 'Sincronizando...' : 'Sincronizar'}</span>
        </button>
      </div>

      {/* Erro */}
      {errorMsg && (
        <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-700">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Métricas de Saúde (se já houver dados) */}
      {summary && summary.days.length > 0 ? (
        <div className="space-y-2">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] p-2.5">
              <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-[#556B63]">
                <HeartPulse className="h-3 w-3 text-rose-500" /> FC Repouso
              </span>
              <p className="mt-1 text-sm font-black text-[#142620] tabular-nums">
                {latest?.restingHR ?? summary.avgRestingHR ?? '--'}{' '}
                <span className="text-[10px] font-semibold text-[#556B63]">bpm</span>
              </p>
            </div>

            <div className="rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] p-2.5">
              <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-[#556B63]">
                <Activity className="h-3 w-3 text-[#059669]" /> HRV
              </span>
              <p className="mt-1 text-sm font-black text-[#142620] tabular-nums">
                {latest?.hrv ?? summary.avgHrv ?? '--'}{' '}
                <span className="text-[10px] font-semibold text-[#556B63]">ms</span>
              </p>
            </div>

            <div className="rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] p-2.5">
              <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-[#556B63]">
                <Moon className="h-3 w-3 text-indigo-500" /> Sono
              </span>
              <p className="mt-1 text-sm font-black text-[#142620] tabular-nums">
                {latest?.sleepSecs
                  ? formatSleep(latest.sleepSecs)
                  : summary.avgSleepHours !== undefined
                    ? `${summary.avgSleepHours}h`
                    : '--'}
              </p>
            </div>

            <div className="rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] p-2.5">
              <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-[#556B63]">
                <Footprints className="h-3 w-3 text-amber-600" /> Passos
              </span>
              <p className="mt-1 text-sm font-black text-[#142620] tabular-nums">
                {(latest?.steps ?? summary.avgSteps) !== undefined
                  ? (latest?.steps ?? summary.avgSteps)?.toLocaleString('pt-BR')
                  : '--'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-[#556B63] px-0.5">
            {recoveryHint && (
              <span className="inline-flex items-center gap-1 font-medium text-[#142620]">
                <CheckCircle2 className="h-3 w-3 text-[#059669] shrink-0" />
                {recoveryHint}
              </span>
            )}
            {latest?.date && (
              <span className="ml-auto">Último registro: {formatDateBr(latest.date)}</span>
            )}
          </div>
        </div>
      ) : (
        <p className="text-[11px] text-[#556B63]">
          {isConfigured
            ? 'Toque em Sincronizar para importar sono, FC de repouso, HRV e passos do Health Connect / Apple Health / Garmin.'
            : 'Conecte o Health Connect (Android) ou Apple HealthKit (iOS) via Intervals.icu para acompanhar sua recuperação.'}
        </p>
      )}

      {/* Toggle de instruções Android / iOS */}
      <button
        type="button"
        onClick={() => setShowGuide((prev) => !prev)}
        className="w-full flex items-center justify-between rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] hover:bg-[#ECFDF5]/60 px-3 py-1.5 text-[11px] font-bold text-[#142620] transition-colors"
      >
        <span className="flex items-center gap-1.5">
          <Smartphone className="h-3.5 w-3.5 text-[#059669]" />
          Como conectar Health Connect (Android) ou Apple HealthKit (iOS)
        </span>
        {showGuide ? (
          <ChevronUp className="h-3.5 w-3.5 text-[#556B63]" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 text-[#556B63]" />
        )}
      </button>

      {showGuide && (
        <div className="rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] p-3 space-y-2.5 text-[11px] text-[#142620]">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setActivePlatform('android')}
              className={`rounded-md py-1.5 text-[11px] font-bold border transition-colors ${
                activePlatform === 'android'
                  ? 'bg-[#059669] text-white border-[#059669]'
                  : 'bg-white text-[#556B63] border-[#DCE7E2]'
              }`}
            >
              Android (Health Connect)
            </button>
            <button
              type="button"
              onClick={() => setActivePlatform('ios')}
              className={`rounded-md py-1.5 text-[11px] font-bold border transition-colors ${
                activePlatform === 'ios'
                  ? 'bg-[#059669] text-white border-[#059669]'
                  : 'bg-white text-[#556B63] border-[#DCE7E2]'
              }`}
            >
              iOS (Apple HealthKit)
            </button>
          </div>

          {activePlatform === 'android' ? (
            <ol className="list-decimal pl-4 space-y-1 text-[#556B63]">
              <li>
                No seu Samsung, abra <strong>Configurações → Saúde / Health Connect</strong> e permita o <strong>Samsung Health</strong> e/ou <strong>Garmin Connect</strong> compartilharem sono, FC, HRV e corridas.
              </li>
              <li>
                Conecte o <strong>Garmin Connect</strong> (direto em <em>intervals.icu → Settings → Connections</em>) ou o <strong>Health Connect</strong> (via app <em>Health Sync</em>) à sua conta gratuita no <strong>Intervals.icu</strong>.
              </li>
              <li>
                Toque em <strong>Sincronizar</strong> acima: o PassoLargo importa automaticamente corridas e métricas de recuperação.
              </li>
            </ol>
          ) : (
            <ol className="list-decimal pl-4 space-y-1 text-[#556B63]">
              <li>
                No iPhone, conecte o <strong>Apple Saúde (HealthKit)</strong> ao <strong>Intervals.icu</strong> usando o app <em>HealthFit</em> ou <em>RunGap</em> (com permissão de leitura para Treinos, Sono, FC de repouso e HRV).
              </li>
              <li>
                Garanta que seu <strong>Athlete ID</strong> e <strong>API Key</strong> do Intervals.icu estejam salvos em <em>Painel Treinador → Cadastro do Atleta</em>.
              </li>
              <li>
                Toque em <strong>Sincronizar</strong> acima para atualizar seus dados no PassoLargo.
              </li>
            </ol>
          )}
        </div>
      )}
    </div>
  );
}
