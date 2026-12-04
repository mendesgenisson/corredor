'use client';

import React, { useEffect, useState } from 'react';
import {
  AthleteLevel,
  AthleteProfile,
  CycleWeekNumber,
  PaceZones,
  PeriodizationPhase,
  StravaAIAnalysis,
  TrainingMethod,
  Workout,
} from '@/types';
import {
  Activity,
  Sparkles,
  Link2,
  Calendar,
  KeyRound,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  PlusCircle,
  UserCheck,
  Upload,
  FileSpreadsheet,
  Watch,
  Dumbbell,
  ShieldCheck,
} from 'lucide-react';
import { analyzeStravaActivities, parseActivitiesCsv } from '@/lib/stravaAnalyzer';
import { formatIsoDateLocal, getMondayOfDate } from '@/lib/weekUtils';

interface StravaAnalyzerPanelProps {
  athletes: AthleteProfile[];
  onUpdateAthlete: (updatedAthlete: AthleteProfile) => void;
  onUpdatePaceZones: (athleteId: string, zones: PaceZones, new5kTime?: string) => void;
  onReplaceAthleteWeeklyWorkouts: (athleteId: string, newWorkouts: Workout[]) => void;
}

function getDateNDaysAgo(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().split('T')[0];
}

function formatDateBr(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function getLevelBadgeStyle(level: AthleteLevel): string {
  switch (level) {
    case 'Performance':
      return 'bg-[#FC4C02] text-white border-[#FC4C02]';
    case 'Avançado':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Intermediário':
      return 'bg-sky-50 text-sky-700 border-sky-200';
    case 'Iniciante':
    default:
      return 'bg-amber-50 text-amber-700 border-amber-200';
  }
}

function getSourceBadgeInfo(source: StravaAIAnalysis['source']): {
  label: string;
  isReal: boolean;
} {
  switch (source) {
    case 'garmin_csv':
      return { label: 'Dados Reais • CSV Garmin Connect', isReal: true };
    case 'strava_csv':
      return { label: 'Dados Reais • CSV Strava', isReal: true };
    case 'intervals_icu':
      return { label: 'Dados Reais • Garmin / Intervals.icu', isReal: true };
    case 'strava_api':
      return { label: 'Dados Reais • Strava API', isReal: true };
    case 'simulation':
    default:
      return { label: 'Modo Demonstração / Simulação', isReal: false };
  }
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function StravaAnalyzerPanel({
  athletes,
  onUpdateAthlete,
  onUpdatePaceZones,
  onReplaceAthleteWeeklyWorkouts,
}: StravaAnalyzerPanelProps) {
  const [inputMode, setInputMode] = useState<'csv' | 'intervals' | 'link'>('csv');
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [useAllCsvPeriod, setUseAllCsvPeriod] = useState(false);
  const [outOfRangeHint, setOutOfRangeHint] = useState<{
    minRunDate: string;
    maxRunDate: string;
  } | null>(null);

  const [stravaUrl, setStravaUrl] = useState('');
  const [startDate, setStartDate] = useState(() => getDateNDaysAgo(30));
  const [endDate, setEndDate] = useState(() => getDateNDaysAgo(0));
  const [selectedAthleteId, setSelectedAthleteId] = useState(athletes[0]?.id || '');
  const [intervalsAthleteId, setIntervalsAthleteId] = useState(
    athletes[0]?.intervalsAthleteId || '0'
  );
  const [intervalsApiKey, setIntervalsApiKey] = useState(
    athletes[0]?.intervalsApiKey || ''
  );
  const [showTokenInput, setShowTokenInput] = useState(false);
  const [accessToken, setAccessToken] = useState('');

  const [trainingMethod, setTrainingMethod] = useState<TrainingMethod>('hybrid_auto');
  const [periodizationPhase, setPeriodizationPhase] = useState<PeriodizationPhase>('pyramidal_base');
  const [cycleWeek, setCycleWeek] = useState<CycleWeekNumber>(1);
  const [includeStrengthPlyo, setIncludeStrengthPlyo] = useState(true);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<StravaAIAnalysis | null>(null);
  const [showActivitiesTable, setShowActivitiesTable] = useState(false);

  const [savedProfileSuccess, setSavedProfileSuccess] = useState(false);
  const [appliedBaseSuccess, setAppliedBaseSuccess] = useState(false);

  const effectiveAthleteId = athletes.some((a) => a.id === selectedAthleteId)
    ? selectedAthleteId
    : athletes[0]?.id || '';

  const selectedAthlete = athletes.find((a) => a.id === effectiveAthleteId) || null;

  const recalculateIfAnalyzed = (
    nextMethod: TrainingMethod,
    nextPhase: PeriodizationPhase,
    nextStrength: boolean,
    nextCycleWeek: CycleWeekNumber
  ) => {
    if (!analysis) return;
    setSavedProfileSuccess(false);
    setAppliedBaseSuccess(false);
    const updated = analyzeStravaActivities(
      analysis.activities,
      {
        source: analysis.source,
        stravaIdentifier: analysis.stravaIdentifier,
        periodStart: analysis.periodStart,
        periodEnd: analysis.periodEnd,
      },
      {
        trainingMethod: nextMethod,
        periodizationPhase: nextPhase,
        includeStrengthPlyo: nextStrength,
        cycleWeek: nextCycleWeek,
        targetDate: selectedAthlete?.targetDate,
      }
    );
    setAnalysis(updated);
  };

  useEffect(() => {
    const ath = athletes.find((a) => a.id === effectiveAthleteId);
    if (ath) {
      setIntervalsAthleteId(ath.intervalsAthleteId || '0');
      setIntervalsApiKey(ath.intervalsApiKey || '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveAthleteId]);

  const handlePresetDays = (days: number) => {
    setUseAllCsvPeriod(false);
    setOutOfRangeHint(null);
    setStartDate(getDateNDaysAgo(days));
    setEndDate(getDateNDaysAgo(0));
  };

  const runCsvAnalysis = async (file: File, forceAllPeriod: boolean) => {
    setErrorMsg(null);
    setOutOfRangeHint(null);
    setSavedProfileSuccess(false);
    setAppliedBaseSuccess(false);
    setIsLoading(true);

    try {
      const text = await file.text();
      const parsed = parseActivitiesCsv(
        text,
        forceAllPeriod ? undefined : startDate,
        forceAllPeriod ? undefined : endDate
      );

      if (parsed.allRunsInFile.length === 0) {
        setErrorMsg(
          'Nenhuma atividade de corrida encontrada neste CSV. Verifique se o arquivo foi exportado do Strava (activities.csv) ou do Garmin Connect (Exportar CSV).'
        );
        setIsLoading(false);
        return;
      }

      if (parsed.activities.length === 0) {
        if (parsed.minRunDate && parsed.maxRunDate) {
          setOutOfRangeHint({
            minRunDate: parsed.minRunDate,
            maxRunDate: parsed.maxRunDate,
          });
          setErrorMsg(
            `Este CSV possui ${parsed.allRunsInFile.length} corridas entre ${formatDateBr(
              parsed.minRunDate
            )} e ${formatDateBr(
              parsed.maxRunDate
            )}, mas nenhuma dentro do período selecionado (${formatDateBr(
              startDate
            )} até ${formatDateBr(endDate)}).`
          );
        } else {
          setErrorMsg('Nenhuma corrida encontrada dentro do período selecionado.');
        }
        setIsLoading(false);
        return;
      }

      const effectiveStart =
        forceAllPeriod && parsed.minRunDate ? parsed.minRunDate : startDate;
      const effectiveEnd =
        forceAllPeriod && parsed.maxRunDate ? parsed.maxRunDate : endDate;

      if (forceAllPeriod && parsed.minRunDate && parsed.maxRunDate) {
        setStartDate(parsed.minRunDate);
        setEndDate(parsed.maxRunDate);
      }

      const result = analyzeStravaActivities(
        parsed.activities,
        {
          source: parsed.detectedFormat,
          stravaIdentifier: file.name,
          periodStart: effectiveStart,
          periodEnd: effectiveEnd,
        },
        {
          trainingMethod,
          periodizationPhase,
          includeStrengthPlyo,
          cycleWeek,
          targetDate: selectedAthlete?.targetDate,
        }
      );

      setAnalysis(result);
    } catch {
      setErrorMsg('Não foi possível ler o arquivo CSV selecionado.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setOutOfRangeHint(null);
    setSavedProfileSuccess(false);
    setAppliedBaseSuccess(false);

    if (inputMode === 'csv') {
      if (!csvFile) {
        setErrorMsg('Selecione o arquivo CSV exportado do Strava ou Garmin Connect.');
        return;
      }
      await runCsvAnalysis(csvFile, useAllCsvPeriod);
      return;
    }

    if (inputMode === 'intervals') {
      if (!intervalsApiKey.trim()) {
        setErrorMsg(
          'Informe a API Key do Intervals.icu (obtida gratuitamente em Settings → Developer Settings).'
        );
        return;
      }

      setIsLoading(true);
      try {
        const response = await fetch('/api/intervals/activities', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            athleteId: intervalsAthleteId.trim() || '0',
            apiKey: intervalsApiKey.trim(),
            startDate,
            endDate,
            trainingMethod,
            periodizationPhase,
            includeStrengthPlyo,
            cycleWeek,
            targetDate: selectedAthlete?.targetDate,
          }),
        });

        const data = await response.json();
        if (!response.ok) {
          setErrorMsg(data.error || 'Erro ao buscar corridas no Intervals.icu.');
          setIsLoading(false);
          return;
        }

        if (selectedAthlete) {
          const cleanId = intervalsAthleteId.trim() || '0';
          const cleanKey = intervalsApiKey.trim();
          if (
            selectedAthlete.intervalsAthleteId !== cleanId ||
            selectedAthlete.intervalsApiKey !== cleanKey
          ) {
            onUpdateAthlete({
              ...selectedAthlete,
              intervalsAthleteId: cleanId,
              intervalsApiKey: cleanKey,
            });
          }
        }

        setAnalysis(data.analysis);
      } catch {
        setErrorMsg('Não foi possível conectar ao servidor para consultar o Intervals.icu.');
      } finally {
        setIsLoading(false);
      }
      return;
    }

    if (!stravaUrl.trim()) {
      setErrorMsg('Cole o link do perfil Strava ou digite o ID do atleta para continuar.');
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch('/api/strava/activities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stravaUrl: stravaUrl.trim(),
          startDate,
          endDate,
          accessToken: accessToken.trim() || undefined,
          trainingMethod,
          periodizationPhase,
          includeStrengthPlyo,
          cycleWeek,
          targetDate: selectedAthlete?.targetDate,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setErrorMsg(data.error || 'Erro ao buscar histórico do Strava.');
        setIsLoading(false);
        return;
      }

      setAnalysis(data.analysis);
    } catch {
      setErrorMsg('Não foi possível conectar ao servidor para analisar as atividades.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveLevelAndZones = () => {
    if (!analysis || !selectedAthlete) return;

    const updatedAthlete: AthleteProfile = {
      ...selectedAthlete,
      stravaUrl: stravaUrl.trim() || selectedAthlete.stravaUrl,
      athleteLevel: analysis.level,
      aiTrainingSummary: analysis.levelRationale,
      personalRecords: {
        ...selectedAthlete.personalRecords,
        '5k': analysis.estimated5kTime,
      },
      paceZones: analysis.paceZones,
    };

    onUpdateAthlete(updatedAthlete);
    onUpdatePaceZones(selectedAthlete.id, analysis.paceZones, analysis.estimated5kTime);
    setSavedProfileSuccess(true);
  };

  const handleApplyTrainingBase = () => {
    if (!analysis || !selectedAthlete) return;

    const weekMonday = getMondayOfDate(new Date());
    const baseTimestamp = Date.now();

    const newWorkouts: Workout[] = analysis.recommendedWorkouts.map((rec, idx) => {
      const workoutDate = new Date(
        weekMonday.getFullYear(),
        weekMonday.getMonth(),
        weekMonday.getDate() + rec.dayOffset
      );
      const scheduledDate = formatIsoDateLocal(workoutDate);

      return {
        id: `w-ai-${baseTimestamp}-${idx}`,
        athleteId: selectedAthlete.id,
        scheduledDate,
        title: rec.title,
        type: rec.type,
        estimatedDistanceKm: rec.estimatedDistanceKm,
        blocks: rec.blocks,
        coachNotes: rec.coachNotes,
        status: 'pending',
      };
    });

    // Sincroniza nível, zonas VDOT e 5K estimado do atleta junto com a nova base semanal
    const updatedAthlete: AthleteProfile = {
      ...selectedAthlete,
      stravaUrl: stravaUrl.trim() || selectedAthlete.stravaUrl,
      athleteLevel: analysis.level,
      aiTrainingSummary: analysis.levelRationale,
      personalRecords: {
        ...selectedAthlete.personalRecords,
        '5k': analysis.estimated5kTime,
      },
      paceZones: analysis.paceZones,
    };

    onUpdateAthlete(updatedAthlete);
    onReplaceAthleteWeeklyWorkouts(selectedAthlete.id, newWorkouts);

    setSavedProfileSuccess(true);
    setAppliedBaseSuccess(true);
  };

  const badgeInfo = analysis ? getSourceBadgeInfo(analysis.source) : null;

  return (
    <div className="rounded-xl border border-[#E5E5EA] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] space-y-4">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#FC4C02]">
            <Sparkles className="h-3.5 w-3.5" />
            Inteligência Strava & Garmin • Diagnóstico Automático
          </span>
          <h2 className="text-base font-extrabold text-[#242428] mt-0.5">
            Importar Histórico de Corridas e Definir Base com IA
          </h2>
          <p className="text-xs text-[#6D6D78]">
            Importe gratuitamente o CSV do Strava/Garmin ou informe o link do perfil para classificar o nível e gerar a planilha base.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-center">
          {[30, 60, 90].map((days) => (
            <button
              key={days}
              type="button"
              onClick={() => handlePresetDays(days)}
              className="rounded-lg border border-[#E5E5EA] bg-[#F7F7FA] hover:border-[#FC4C02]/50 hover:text-[#FC4C02] px-2.5 py-1.5 text-[11px] font-bold text-[#242428] transition-colors"
            >
              {days} dias
            </button>
          ))}
          {inputMode === 'csv' && (
            <>
              <button
                type="button"
                onClick={() => handlePresetDays(365)}
                className="rounded-lg border border-[#E5E5EA] bg-[#F7F7FA] hover:border-[#FC4C02]/50 hover:text-[#FC4C02] px-2.5 py-1.5 text-[11px] font-bold text-[#242428] transition-colors"
              >
                1 ano
              </button>
              <button
                type="button"
                onClick={() => setUseAllCsvPeriod((prev) => !prev)}
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                  useAllCsvPeriod
                    ? 'border-[#FC4C02] bg-[#FC4C02]/10 text-[#FC4C02]'
                    : 'border-[#E5E5EA] bg-[#F7F7FA] text-[#242428] hover:border-[#FC4C02]/50'
                }`}
              >
                Todo o arquivo
              </button>
            </>
          )}
        </div>
      </div>

      {/* Seletor de Modo: CSV Grátis vs Garmin via Intervals.icu vs Link / API */}
      <div className="flex flex-wrap gap-2 border-b border-[#E5E5EA] pb-3">
        <button
          type="button"
          onClick={() => {
            setInputMode('csv');
            setErrorMsg(null);
            setOutOfRangeHint(null);
          }}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors border ${
            inputMode === 'csv'
              ? 'bg-[#FC4C02] text-white border-[#FC4C02] shadow-xs'
              : 'bg-[#F7F7FA] text-[#6D6D78] border-[#E5E5EA] hover:text-[#242428]'
          }`}
        >
          <FileSpreadsheet className="h-3.5 w-3.5" />
          Importar CSV (Strava / Garmin — Grátis)
        </button>

        <button
          type="button"
          onClick={() => {
            setInputMode('intervals');
            setUseAllCsvPeriod(false);
            setErrorMsg(null);
            setOutOfRangeHint(null);
          }}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors border ${
            inputMode === 'intervals'
              ? 'bg-[#FC4C02] text-white border-[#FC4C02] shadow-xs'
              : 'bg-[#F7F7FA] text-[#6D6D78] border-[#E5E5EA] hover:text-[#242428]'
          }`}
        >
          <Watch className="h-3.5 w-3.5" />
          Garmin via Intervals.icu (Automático)
        </button>

        <button
          type="button"
          onClick={() => {
            setInputMode('link');
            setUseAllCsvPeriod(false);
            setErrorMsg(null);
            setOutOfRangeHint(null);
          }}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors border ${
            inputMode === 'link'
              ? 'bg-[#FC4C02] text-white border-[#FC4C02] shadow-xs'
              : 'bg-[#F7F7FA] text-[#6D6D78] border-[#E5E5EA] hover:text-[#242428]'
          }`}
        >
          <Link2 className="h-3.5 w-3.5" />
          Link / API Strava
        </button>
      </div>

      {/* Formulário de Busca */}
      <form onSubmit={handleAnalyze} className="space-y-3">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          {inputMode === 'csv' ? (
            <div className="lg:col-span-5">
              <label className="block text-[11px] font-bold text-[#6D6D78] uppercase tracking-wider mb-1">
                Arquivo CSV (Strava ou Garmin Connect)
              </label>
              <label className="flex items-center justify-between gap-2 w-full rounded-lg border border-dashed border-[#FC4C02]/60 bg-[#F7F7FA] hover:bg-[#FC4C02]/5 px-3 py-2 text-xs cursor-pointer transition-colors">
                <span className="flex items-center gap-2 min-w-0">
                  <Upload className="h-4 w-4 text-[#FC4C02] shrink-0" />
                  <span className="truncate font-semibold text-[#242428]">
                    {csvFile
                      ? `${csvFile.name} (${formatFileSize(csvFile.size)})`
                      : 'Clique para selecionar activities.csv'}
                  </span>
                </span>
                <span className="shrink-0 rounded bg-white border border-[#E5E5EA] px-2 py-0.5 text-[10px] font-bold text-[#FC4C02]">
                  {csvFile ? 'Trocar' : 'Escolher'}
                </span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => {
                    const selected = e.target.files?.[0] || null;
                    setCsvFile(selected);
                    setErrorMsg(null);
                    setOutOfRangeHint(null);
                  }}
                />
              </label>
            </div>
          ) : inputMode === 'intervals' ? (
            <div className="lg:col-span-5 grid grid-cols-3 gap-2">
              <div className="col-span-1">
                <label className="block text-[11px] font-bold text-[#6D6D78] uppercase tracking-wider mb-1">
                  Athlete ID
                </label>
                <input
                  type="text"
                  value={intervalsAthleteId}
                  onChange={(e) => setIntervalsAthleteId(e.target.value)}
                  placeholder="0 ou i12345"
                  className="w-full rounded-lg border border-[#E5E5EA] bg-[#F7F7FA] px-2.5 py-2 text-xs text-[#242428] placeholder-[#6D6D78] focus:border-[#FC4C02] focus:bg-white focus:outline-none transition-colors"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[11px] font-bold text-[#6D6D78] uppercase tracking-wider mb-1">
                  API Key Intervals.icu
                </label>
                <div className="relative">
                  <KeyRound className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#FC4C02]" />
                  <input
                    type="password"
                    value={intervalsApiKey}
                    onChange={(e) => setIntervalsApiKey(e.target.value)}
                    placeholder="Cole a API Key gratuita"
                    className="w-full rounded-lg border border-[#E5E5EA] bg-[#F7F7FA] pl-8 pr-3 py-2 text-xs text-[#242428] placeholder-[#6D6D78] focus:border-[#FC4C02] focus:bg-white focus:outline-none transition-colors"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="lg:col-span-5">
              <label className="block text-[11px] font-bold text-[#6D6D78] uppercase tracking-wider mb-1">
                Link ou ID do Strava do Atleta
              </label>
              <div className="relative">
                <Link2 className="absolute left-3 top-2.5 h-4 w-4 text-[#FC4C02]" />
                <input
                  type="text"
                  value={stravaUrl}
                  onChange={(e) => setStravaUrl(e.target.value)}
                  placeholder="https://www.strava.com/athletes/123456 ou ID do atleta"
                  className="w-full rounded-lg border border-[#E5E5EA] bg-[#F7F7FA] pl-9 pr-3 py-2 text-xs text-[#242428] placeholder-[#6D6D78] focus:border-[#FC4C02] focus:bg-white focus:outline-none transition-colors"
                />
              </div>
            </div>
          )}

          {/* Data Início */}
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-bold text-[#6D6D78] uppercase tracking-wider mb-1">
              Data Início
            </label>
            <div className="relative">
              <Calendar className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#6D6D78] pointer-events-none" />
              <input
                type="date"
                value={startDate}
                disabled={inputMode === 'csv' && useAllCsvPeriod}
                onChange={(e) => {
                  setUseAllCsvPeriod(false);
                  setStartDate(e.target.value);
                }}
                className="w-full rounded-lg border border-[#E5E5EA] bg-[#F7F7FA] disabled:opacity-50 pl-8 pr-2 py-2 text-xs text-[#242428] focus:border-[#FC4C02] focus:bg-white focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* Data Fim */}
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-bold text-[#6D6D78] uppercase tracking-wider mb-1">
              Data Fim
            </label>
            <div className="relative">
              <Calendar className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#6D6D78] pointer-events-none" />
              <input
                type="date"
                value={endDate}
                disabled={inputMode === 'csv' && useAllCsvPeriod}
                onChange={(e) => {
                  setUseAllCsvPeriod(false);
                  setEndDate(e.target.value);
                }}
                className="w-full rounded-lg border border-[#E5E5EA] bg-[#F7F7FA] disabled:opacity-50 pl-8 pr-2 py-2 text-xs text-[#242428] focus:border-[#FC4C02] focus:bg-white focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* Vincular ao Atleta */}
          <div className="lg:col-span-3">
            <label className="block text-[11px] font-bold text-[#6D6D78] uppercase tracking-wider mb-1">
              Vincular ao Atleta
            </label>
            <select
              value={effectiveAthleteId}
              onChange={(e) => setSelectedAthleteId(e.target.value)}
              className="w-full rounded-lg border border-[#E5E5EA] bg-[#F7F7FA] px-3 py-2 text-xs font-semibold text-[#242428] focus:border-[#FC4C02] focus:bg-white focus:outline-none transition-colors"
            >
              {athletes.length === 0 ? (
                <option value="">Nenhum atleta cadastrado</option>
              ) : (
                athletes.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {/* Seletor de Metodologia Científica da IA */}
        <div className="rounded-lg border border-[#E5E5EA] bg-[#F7F7FA] p-3.5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#242428]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#FC4C02]" />
              Metodologia Científica da IA
            </span>

            <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-[#242428] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeStrengthPlyo}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setIncludeStrengthPlyo(checked);
                  recalculateIfAnalyzed(trainingMethod, periodizationPhase, checked, cycleWeek);
                }}
                className="h-3.5 w-3.5 accent-[#FC4C02] rounded"
              />
              <Dumbbell className="h-3.5 w-3.5 text-[#FC4C02]" />
              Incluir 2x/semana Força + Pliometria (Durabilidade)
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {[
              {
                id: 'hybrid_auto' as TrainingMethod,
                title: 'Arquitetura Híbrida IA',
                badge: 'Automático • Ideal',
                desc: 'VDOT + escala automática: Iniciante→Piramidal, Interm./Avançado→Sub-limiar, 6–10 sem da prova→Polarizado.',
              },
              {
                id: 'norwegian_singles' as TrainingMethod,
                title: 'Norueguês Adaptado',
                badge: 'Sub-limiar',
                desc: 'Sub-limiar controlado com reserva muscular + rodagens realmente leves.',
              },
              {
                id: 'pyramidal_to_polarized' as TrainingMethod,
                title: 'Piramidal → Polarizado',
                badge: '80/20',
                desc: '80% baixa intensidade; sequência Piramidal seguido de Polarizado (<12 sem).',
              },
              {
                id: 'jack_daniels_vdot' as TrainingMethod,
                title: 'Jack Daniels (VDOT)',
                badge: 'Matemático',
                desc: 'Zonas exatas E/M/T/I/R por equações VDOT com tetos rígidos de volume.',
              },
            ].map((item) => {
              const active = trainingMethod === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTrainingMethod(item.id);
                    recalculateIfAnalyzed(item.id, periodizationPhase, includeStrengthPlyo, cycleWeek);
                  }}
                  className={`text-left rounded-lg border p-2.5 transition-all ${
                    active
                      ? 'border-[#FC4C02] bg-[#FFF2EC] shadow-xs'
                      : 'border-[#E5E5EA] bg-white hover:border-[#FC4C02]/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-extrabold text-[#242428]">{item.title}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[9px] font-bold shrink-0 ${
                        active
                          ? 'bg-[#FC4C02] text-white'
                          : 'bg-[#F7F7FA] text-[#6D6D78] border border-[#E5E5EA]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  </div>
                  <p className="text-[10px] text-[#6D6D78] mt-1 leading-snug">{item.desc}</p>
                </button>
              );
            })}
          </div>

          {trainingMethod === 'pyramidal_to_polarized' && (
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#E5E5EA]">
              <span className="text-[11px] font-bold text-[#6D6D78]">Fase do Bloco 80/20:</span>
              <button
                type="button"
                onClick={() => {
                  setPeriodizationPhase('pyramidal_base');
                  recalculateIfAnalyzed(trainingMethod, 'pyramidal_base', includeStrengthPlyo, cycleWeek);
                }}
                className={`rounded-md px-2.5 py-1 text-[11px] font-bold border transition-colors ${
                  periodizationPhase === 'pyramidal_base'
                    ? 'bg-[#FC4C02] text-white border-[#FC4C02]'
                    : 'bg-white text-[#242428] border-[#E5E5EA]'
                }`}
              >
                Fase 1: Bloco Piramidal (80/15/5)
              </button>
              <button
                type="button"
                onClick={() => {
                  setPeriodizationPhase('polarized_peak');
                  recalculateIfAnalyzed(trainingMethod, 'polarized_peak', includeStrengthPlyo, cycleWeek);
                }}
                className={`rounded-md px-2.5 py-1 text-[11px] font-bold border transition-colors ${
                  periodizationPhase === 'polarized_peak'
                    ? 'bg-[#FC4C02] text-white border-[#FC4C02]'
                    : 'bg-white text-[#242428] border-[#E5E5EA]'
                }`}
              >
                Fase 2: Bloco Polarizado &lt;12 sem (80/3/17)
              </button>
            </div>
          )}
        </div>

        {/* Dica / Opção OAuth Token + Botão Analisar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          {inputMode === 'csv' ? (
            <p className="text-[11px] text-[#6D6D78] leading-snug">
              <strong className="text-[#242428]">Como exportar grátis:</strong> no{' '}
              <strong>Garmin Connect</strong> (Atividades → Todas → Exportar CSV) ou no{' '}
              <strong>Strava</strong> (Minha conta → Baixar seu arquivo → <code className="text-[#FC4C02]">activities.csv</code>).
            </p>
          ) : inputMode === 'intervals' ? (
            <p className="text-[11px] text-[#6D6D78] leading-snug">
              <strong className="text-[#242428]">Sincronização Garmin grátis:</strong> conecte seu Garmin em{' '}
              <strong>intervals.icu → Settings → Connections</strong> e gere sua chave em{' '}
              <strong>Developer Settings</strong>.
            </p>
          ) : (
            <button
              type="button"
              onClick={() => setShowTokenInput((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#6D6D78] hover:text-[#242428] transition-colors self-start"
            >
              <KeyRound className="h-3.5 w-3.5 text-[#FC4C02]" />
              Usar Token OAuth da API do Strava (opcional)
              {showTokenInput ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="shrink-0 flex items-center justify-center gap-2 rounded-lg bg-[#FC4C02] hover:bg-[#E34402] disabled:opacity-60 px-5 py-2.5 text-xs font-bold text-white shadow-sm active:scale-95 transition-all"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analisando Histórico...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                {inputMode === 'csv'
                  ? 'Analisar Arquivo CSV (IA)'
                  : inputMode === 'intervals'
                  ? 'Puxar Corridas do Garmin e Analisar (IA)'
                  : 'Buscar Histórico e Analisar (IA)'}
              </>
            )}
          </button>
        </div>

        {inputMode === 'link' && showTokenInput && (
          <div className="rounded-lg border border-[#E5E5EA] bg-[#F7F7FA] p-3 space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <input
                type="password"
                value={accessToken}
                onChange={(e) => setAccessToken(e.target.value)}
                placeholder="Cole o Access Token OAuth do Strava (escopo activity:read)"
                className="flex-1 rounded-lg border border-[#E5E5EA] bg-white px-3 py-1.5 text-xs text-[#242428] placeholder-[#6D6D78] focus:border-[#FC4C02] focus:outline-none"
              />
            </div>
            <p className="text-[11px] text-[#6D6D78]">
              Sem Token OAuth, a plataforma executa em <strong>modo demonstração / simulação</strong> com base determinística pelo link/ID informado, pois a API oficial do Strava exige autorização OAuth do atleta para ler o histórico privado de atividades.
            </p>
          </div>
        )}
      </form>

      {/* Banner de Erro */}
      {errorMsg && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 space-y-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          {outOfRangeHint && csvFile && (
            <button
              type="button"
              onClick={() => {
                setUseAllCsvPeriod(true);
                void runCsvAnalysis(csvFile, true);
              }}
              className="rounded-md bg-white border border-rose-300 px-3 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100 transition-colors"
            >
              Usar período completo do arquivo ({formatDateBr(outOfRangeHint.minRunDate)} até{' '}
              {formatDateBr(outOfRangeHint.maxRunDate)}) e analisar agora
            </button>
          )}
        </div>
      )}

      {/* Resultados da Análise IA */}
      {analysis && badgeInfo && (
        <div className="rounded-xl border border-[#E5E5EA] bg-[#F7F7FA] p-4 space-y-4">
          {/* Topo do Resultado */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${
                  badgeInfo.isReal
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}
              >
                <Activity className="h-3 w-3" />
                {badgeInfo.label}
              </span>
              <span className="text-xs font-semibold text-[#6D6D78]">
                Origem: <strong className="text-[#242428]">{analysis.stravaIdentifier}</strong> •{' '}
                {formatDateBr(analysis.periodStart)} até {formatDateBr(analysis.periodEnd)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setAnalysis(null)}
              className="rounded-lg p-1 text-[#6D6D78] hover:bg-white hover:text-[#242428] transition-colors"
              title="Limpar análise"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Card de Classificação IA */}
          <div className="rounded-xl border border-[#E5E5EA] bg-white p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-[#6D6D78]">
                  Nível Definido pela IA:
                </span>
                <span
                  className={`rounded-full border px-3 py-1 text-xs font-black ${getLevelBadgeStyle(
                    analysis.level
                  )}`}
                >
                  {analysis.level}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="rounded-lg bg-[#F7F7FA] border border-[#E5E5EA] px-2.5 py-1 font-bold text-[#242428]">
                  VDOT: <strong className="text-[#FC4C02]">{analysis.paceZones.vdot}</strong>
                </span>
                <span className="rounded-lg bg-[#F7F7FA] border border-[#E5E5EA] px-2.5 py-1 font-bold text-[#242428]">
                  5K Estimado: <strong className="font-mono">{analysis.estimated5kTime}</strong>
                </span>
                <span className="rounded-lg bg-[#F7F7FA] border border-[#E5E5EA] px-2.5 py-1 font-bold text-[#242428]">
                  Consistência: <strong className="text-emerald-600">{analysis.consistencyScore}%</strong>
                </span>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-[#242428]">{analysis.levelRationale}</p>
            <div className="rounded-lg border border-[#FC4C02]/25 bg-[#FFF2EC]/50 px-3 py-2 text-[11px] text-[#242428]">
              <strong className="text-[#FC4C02]">Decisão da Arquitetura Híbrida:</strong>{' '}
              {analysis.resolvedReason}
            </div>
          </div>

          {/* Ciclo de Carga 3:1 (4 Semanas) */}
          <div className="rounded-lg border border-[#E5E5EA] bg-white p-3.5 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6D6D78]">
                Trava Matemática de Progressão • Ciclo 3:1 (clique para simular semana)
              </span>
              <span className="text-[10px] font-semibold text-[#6D6D78]">
                3 semanas de construção + 1 semana de recuperação (Deload)
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {analysis.mesocycle3to1.map((wk) => {
                const active = analysis.cycleWeek === wk.weekNumber;
                const isDeload = wk.phaseType === 'deload';
                return (
                  <button
                    key={wk.weekNumber}
                    type="button"
                    onClick={() => {
                      setCycleWeek(wk.weekNumber);
                      recalculateIfAnalyzed(
                        trainingMethod,
                        periodizationPhase,
                        includeStrengthPlyo,
                        wk.weekNumber
                      );
                    }}
                    className={`text-left rounded-lg border p-2.5 transition-all ${
                      active
                        ? isDeload
                          ? 'border-emerald-500 bg-emerald-50 shadow-xs'
                          : 'border-[#FC4C02] bg-[#FFF2EC] shadow-xs'
                        : 'border-[#E5E5EA] bg-[#F7F7FA] hover:border-[#FC4C02]/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-extrabold text-[#242428]">{wk.label}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                          isDeload
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-white text-[#FC4C02] border border-[#FC4C02]/30'
                        }`}
                      >
                        {isDeload ? 'Deload -28%' : `${Math.round(wk.loadFactor * 100)}%`}
                      </span>
                    </div>
                    <strong className="text-sm font-black text-[#242428] tabular-nums block mt-0.5">
                      {wk.targetVolumeKm} km/sem
                    </strong>
                    <span className="text-[10px] text-[#6D6D78] block">{wk.focus}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Grid de 6 Estatísticas */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            <div className="rounded-lg border border-[#E5E5EA] bg-white p-3">
              <span className="text-[10px] font-bold uppercase text-[#6D6D78] block">Atividades</span>
              <strong className="text-base font-black text-[#242428] tabular-nums">
                {analysis.totalActivities}
              </strong>
            </div>
            <div className="rounded-lg border border-[#E5E5EA] bg-white p-3">
              <span className="text-[10px] font-bold uppercase text-[#6D6D78] block">Volume Total</span>
              <strong className="text-base font-black text-[#242428] tabular-nums">
                {analysis.totalDistanceKm} km
              </strong>
            </div>
            <div className="rounded-lg border border-[#E5E5EA] bg-white p-3">
              <span className="text-[10px] font-bold uppercase text-[#6D6D78] block">Média Semanal</span>
              <strong className="text-base font-black text-[#FC4C02] tabular-nums">
                {analysis.weeklyAvgKm} km/sem
              </strong>
            </div>
            <div className="rounded-lg border border-[#E5E5EA] bg-white p-3">
              <span className="text-[10px] font-bold uppercase text-[#6D6D78] block">Frequência</span>
              <strong className="text-base font-black text-[#242428] tabular-nums">
                {analysis.weeklyFrequency}x /sem
              </strong>
            </div>
            <div className="rounded-lg border border-[#E5E5EA] bg-white p-3">
              <span className="text-[10px] font-bold uppercase text-[#6D6D78] block">Maior Longão</span>
              <strong className="text-base font-black text-[#242428] tabular-nums">
                {analysis.longestRunKm} km
              </strong>
            </div>
            <div className="rounded-lg border border-[#E5E5EA] bg-white p-3">
              <span className="text-[10px] font-bold uppercase text-[#6D6D78] block">Pace Médio</span>
              <strong className="text-base font-black text-[#FC4C02] tabular-nums">
                {analysis.avgPaceFormatted}
              </strong>
            </div>
          </div>

          {/* Distribuição 80/20 & Tetos Rígidos Jack Daniels */}
          <div className="rounded-lg border border-[#E5E5EA] bg-white p-3.5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6D6D78]">
                Distribuição Semanal de Intensidade &amp; Tetos Rígidos (Jack Daniels)
              </span>
              {analysis.includeStrengthPlyo && (
                <span className="inline-flex items-center gap-1 rounded-full bg-purple-50 border border-purple-200 px-2.5 py-0.5 text-[10px] font-bold text-purple-700 self-start sm:self-center">
                  <Dumbbell className="h-3 w-3" />
                  2x Força + Pliometria (Durabilidade)
                </span>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-[#F7F7FA] border border-[#E5E5EA]">
                <div
                  className="bg-emerald-500 h-full"
                  style={{ width: `${analysis.intensityDistribution.lowPct}%` }}
                  title={`Baixa intensidade (E / Z1-Z2): ${analysis.intensityDistribution.lowPct}%`}
                />
                <div
                  className="bg-amber-400 h-full"
                  style={{ width: `${analysis.intensityDistribution.moderatePct}%` }}
                  title={`Moderada / Sub-limiar / T: ${analysis.intensityDistribution.moderatePct}%`}
                />
                <div
                  className="bg-[#FC4C02] h-full"
                  style={{ width: `${analysis.intensityDistribution.highPct}%` }}
                  title={`Alta intensidade (I / R / VO2máx): ${analysis.intensityDistribution.highPct}%`}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1 font-semibold text-[#242428]">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    Baixa (E): {analysis.intensityDistribution.lowPct}%
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#242428]">
                    <span className="h-2 w-2 rounded-full bg-amber-400" />
                    Sub-T / Limiar: {analysis.intensityDistribution.moderatePct}%
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#242428]">
                    <span className="h-2 w-2 rounded-full bg-[#FC4C02]" />
                    Alta (VO2/R): {analysis.intensityDistribution.highPct}%
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold text-[#6D6D78]">
                  <span className="rounded bg-[#F7F7FA] border border-[#E5E5EA] px-2 py-0.5">
                    Teto T (10%): &le; {analysis.volumeCaps.thresholdMaxKm} km
                  </span>
                  <span className="rounded bg-[#F7F7FA] border border-[#E5E5EA] px-2 py-0.5">
                    Teto I (8%): &le; {analysis.volumeCaps.intervalMaxKm} km
                  </span>
                  <span className="rounded bg-[#F7F7FA] border border-[#E5E5EA] px-2 py-0.5">
                    Teto R (5%): &le; {analysis.volumeCaps.repetitionMaxKm} km
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Barra de Zonas Jack Daniels + Sub-Limiar Norueguês */}
          <div className="rounded-lg border border-[#E5E5EA] bg-white p-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#6D6D78] block mb-2">
              Zonas Exatas Jack Daniels (VDOT {analysis.paceZones.vdot}) &amp; Sub-Limiar Norueguês
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-[11px]">
              <div className="rounded bg-[#F7F7FA] px-2.5 py-1.5 border border-[#E5E5EA]">
                <span className="font-bold text-[#6D6D78] block">Z1 Recup.</span>
                <strong className="font-mono text-[#242428]">{analysis.paceZones.z1_recovery}</strong>
              </div>
              <div className="rounded bg-[#F7F7FA] px-2.5 py-1.5 border border-[#E5E5EA]">
                <span className="font-bold text-sky-700 block">Z2 Leve (E)</span>
                <strong className="font-mono text-[#242428]">{analysis.paceZones.z2_aerobic}</strong>
              </div>
              <div className="rounded bg-[#F7F7FA] px-2.5 py-1.5 border border-[#E5E5EA]">
                <span className="font-bold text-emerald-700 block">Z3 Marat. (M)</span>
                <strong className="font-mono text-[#242428]">{analysis.paceZones.z3_tempo}</strong>
              </div>
              <div className="rounded bg-[#FFF2EC] px-2.5 py-1.5 border border-[#FC4C02]/30">
                <span className="font-bold text-[#FC4C02] block">Sub-T Norueguês</span>
                <strong className="font-mono text-[#242428]">
                  {analysis.paceZones.sub_threshold || analysis.paceZones.z3_tempo}
                </strong>
              </div>
              <div className="rounded bg-[#F7F7FA] px-2.5 py-1.5 border border-[#E5E5EA]">
                <span className="font-bold text-amber-700 block">Z4 Limiar (T)</span>
                <strong className="font-mono text-[#242428]">{analysis.paceZones.z4_threshold}</strong>
              </div>
              <div className="rounded bg-[#F7F7FA] px-2.5 py-1.5 border border-[#E5E5EA]">
                <span className="font-bold text-[#FC4C02] block">Z5 Intervalo (I)</span>
                <strong className="font-mono text-[#242428]">{analysis.paceZones.z5_interval}</strong>
              </div>
              <div className="rounded bg-[#F7F7FA] px-2.5 py-1.5 border border-[#E5E5EA]">
                <span className="font-bold text-rose-700 block">Repetição (R)</span>
                <strong className="font-mono text-[#242428]">
                  {analysis.paceZones.r_repetition || analysis.paceZones.z5_interval}
                </strong>
              </div>
            </div>
          </div>

          {/* Tabela Colapsável de Atividades Encontradas */}
          <div className="rounded-lg border border-[#E5E5EA] bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => setShowActivitiesTable((prev) => !prev)}
              className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-bold text-[#242428] hover:bg-[#F7F7FA] transition-colors"
            >
              <span>
                Histórico Capturado ({analysis.activities.length} corridas • {analysis.totalElevationM}m ganho de elevação)
              </span>
              {showActivitiesTable ? (
                <ChevronUp className="h-4 w-4 text-[#6D6D78]" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#6D6D78]" />
              )}
            </button>

            {showActivitiesTable && (
              <div className="max-h-60 overflow-y-auto border-t border-[#E5E5EA]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F7F7FA] text-[10px] uppercase text-[#6D6D78] sticky top-0">
                    <tr>
                      <th className="px-3 py-2 font-bold">Data</th>
                      <th className="px-3 py-2 font-bold">Atividade</th>
                      <th className="px-3 py-2 font-bold">Distância</th>
                      <th className="px-3 py-2 font-bold">Tempo</th>
                      <th className="px-3 py-2 font-bold">Pace</th>
                      <th className="px-3 py-2 font-bold">Elevação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E5EA]">
                    {analysis.activities.map((act) => (
                      <tr key={act.id} className="hover:bg-[#F7F7FA]/70">
                        <td className="px-3 py-2 font-mono text-[#6D6D78]">{formatDateBr(act.date)}</td>
                        <td className="px-3 py-2 font-semibold text-[#242428]">{act.name}</td>
                        <td className="px-3 py-2 font-bold text-[#242428] tabular-nums">{act.distanceKm} km</td>
                        <td className="px-3 py-2 text-[#6D6D78] tabular-nums">{act.movingTimeMinutes} min</td>
                        <td className="px-3 py-2 font-bold text-[#FC4C02] font-mono">{act.avgPaceFormatted}</td>
                        <td className="px-3 py-2 text-[#6D6D78] tabular-nums">{act.elevationGainM} m</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Base de Treinos Recomendada pela IA */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#242428]">
              Base de Treinos Sugerida pela IA ({analysis.recommendedWorkouts.length} sessões semanais)
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {analysis.recommendedWorkouts.map((rec, index) => (
                <div
                  key={index}
                  className="rounded-lg border border-[#E5E5EA] bg-white p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase text-[#FC4C02]">
                      {rec.dayLabel}
                    </span>
                    <span className="rounded bg-[#F7F7FA] border border-[#E5E5EA] px-2 py-0.5 text-[10px] font-bold text-[#242428]">
                      ~{rec.estimatedDistanceKm} km
                    </span>
                  </div>
                  <p className="text-xs font-bold text-[#242428]">{rec.title}</p>
                  <p className="text-[11px] text-[#6D6D78] leading-snug">
                    <strong className="text-[#242428]">Principal:</strong> {rec.blocks.main}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Botões de Ação para Aplicar ao Atleta */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#E5E5EA]">
            <div className="text-xs text-[#6D6D78]">
              {selectedAthlete ? (
                <span>
                  Atleta selecionado: <strong className="text-[#242428]">{selectedAthlete.name}</strong>
                </span>
              ) : (
                <span className="text-rose-600 font-semibold">
                  Cadastre ou selecione um atleta para salvar o perfil e os treinos.
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={!selectedAthlete}
                onClick={handleSaveLevelAndZones}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5EA] bg-white hover:border-[#FC4C02] hover:text-[#FC4C02] disabled:opacity-50 px-4 py-2 text-xs font-bold text-[#242428] transition-all"
              >
                <UserCheck className="h-4 w-4 text-[#FC4C02]" />
                Salvar Nível e Zonas no Atleta
              </button>

              <button
                type="button"
                disabled={!selectedAthlete}
                onClick={handleApplyTrainingBase}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#FC4C02] hover:bg-[#E34402] disabled:opacity-50 px-4 py-2 text-xs font-bold text-white shadow-sm active:scale-95 transition-all"
              >
                <PlusCircle className="h-4 w-4" />
                Aplicar Base de Treinos na Planilha
              </button>
            </div>
          </div>

          {(savedProfileSuccess || appliedBaseSuccess) && (
            <div className="flex flex-col gap-1.5">
              {savedProfileSuccess && (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    Nível <strong>{analysis.level}</strong>, link do Strava e zonas VDOT salvos na ficha de{' '}
                    <strong>{selectedAthlete?.name}</strong>!
                  </span>
                </div>
              )}
              {appliedBaseSuccess && (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    Treino semanal de <strong>{selectedAthlete?.name}</strong> atualizado com{' '}
                    {analysis.recommendedWorkouts.length} sessões! Clique em{' '}
                    <strong>&quot;Treino da Semana&quot;</strong> no cartão do aluno para visualizar.
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
