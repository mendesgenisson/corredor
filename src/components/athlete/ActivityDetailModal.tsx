'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Workout } from '@/types';
import {
  getActivitySportOption,
  getTrailDifficultyOption,
  getTrailTerrainOption,
} from '@/lib/garminSync';
import {
  ArrowLeft,
  Clock,
  Compass,
  HeartPulse,
  ImagePlus,
  MoreVertical,
  Mountain,
  Pencil,
  Share2,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';

interface ActivityDetailModalProps {
  workout: Workout;
  authorName: string;
  authorAvatarUrl: string;
  isOwnActivity: boolean;
  sourceBadge: { label: string; cls: string };
  dateLabel: string;
  isSharing?: boolean;
  onClose: () => void;
  onEdit: (workout: Workout) => void;
  onDelete: (workout: Workout) => void;
  onUpdateMedia: (workout: Workout, nextMediaUrls: string[]) => void;
  onShare: (workout: Workout) => void;
  onOpenThirdPerson: (workout: Workout) => void;
}

/**
 * Redimensiona e comprime uma foto selecionada para JPEG leve (~70 KB, máx 900px)
 * para salvar com rapidez no Supabase e no localStorage.
 */
async function compressImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler imagem.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Imagem inválida.'));
      img.onload = () => {
        const maxDim = 900;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas indisponível.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function ActivityDetailModal({
  workout,
  authorName,
  authorAvatarUrl,
  isOwnActivity,
  sourceBadge,
  dateLabel,
  isSharing = false,
  onClose,
  onEdit,
  onDelete,
  onUpdateMedia,
  onShare,
  onOpenThirdPerson,
}: ActivityDetailModalProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const historyPushedRef = useRef(false);

  const dist = workout.log?.distanceKm ?? workout.estimatedDistanceKm ?? 0;
  const dur = workout.log?.durationMinutes ?? 0;
  const pace = workout.log?.avgPace || '--:-- /km';
  const mediaUrls = workout.log?.mediaUrls || [];
  const sportOption = getActivitySportOption(workout.log?.activityType);
  const trailTerrainOpt = getTrailTerrainOption(workout.log?.trailTerrain);
  const trailDiffOpt = getTrailDifficultyOption(workout.log?.trailDifficulty);
  const hasElevation =
    (workout.log?.elevationGainM !== undefined && workout.log.elevationGainM > 0) ||
    (workout.log?.elevationLossM !== undefined && workout.log.elevationLossM > 0);
  const hasTrailDetails =
    workout.log?.activityType === 'corrida_trilha' &&
    Boolean(
      trailTerrainOpt ||
        trailDiffOpt ||
        workout.log?.trailHydration ||
        workout.log?.trailGear
    );

  // Botão Voltar do Android fecha o modal de detalhes
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    if (!historyPushedRef.current) {
      window.history.pushState({ pacerunActivityDetail: true }, '');
      historyPushedRef.current = true;
    }

    const handlePopState = () => {
      if (historyPushedRef.current) {
        historyPushedRef.current = false;
        onClose();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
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

  const handleClose = () => {
    if (historyPushedRef.current && typeof window !== 'undefined') {
      historyPushedRef.current = false;
      window.history.back();
    }
    onClose();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const remainingSlots = Math.max(0, 4 - mediaUrls.length);
    if (remainingSlots === 0) {
      setMediaNotice('Limite de 4 fotos por atividade atingido.');
      setTimeout(() => setMediaNotice(null), 3000);
      return;
    }

    setIsUploadingMedia(true);
    setMediaNotice(null);
    try {
      const selected = files.slice(0, remainingSlots);
      const compressed: string[] = [];
      for (const file of selected) {
        const dataUrl = await compressImageFileToDataUrl(file);
        compressed.push(dataUrl);
      }
      onUpdateMedia(workout, [...mediaUrls, ...compressed]);
      setMediaNotice('Mídia adicionada à atividade!');
      setTimeout(() => setMediaNotice(null), 2500);
    } catch {
      setMediaNotice('Não foi possível processar a imagem selecionada.');
      setTimeout(() => setMediaNotice(null), 3000);
    } finally {
      setIsUploadingMedia(false);
    }
  };

  const handleRemovePhoto = (indexToRemove: number) => {
    const next = mediaUrls.filter((_, idx) => idx !== indexToRemove);
    onUpdateMedia(workout, next);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs sm:p-4"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Detalhes da atividade: ${workout.title}`}
    >
      <div
        className="w-full sm:max-w-md max-h-[92dvh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-[#DCE7E2] bg-[#F6FAF8] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Barra Superior estilo Strava com botão de 3 pontinhos no canto direito */}
        <div className="relative flex items-center justify-between gap-2 border-b border-[#DCE7E2] bg-white px-3 py-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={handleClose}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#142620] hover:bg-[#F6FAF8] transition-colors shrink-0"
              aria-label="Voltar"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <span className="text-sm font-extrabold text-[#142620] truncate">
              Atividade
            </span>
          </div>

          {isOwnActivity && (
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setIsMenuOpen((prev) => !prev)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE7E2] bg-[#F6FAF8] hover:border-[#059669]/40 hover:text-[#059669] text-[#142620] transition-colors"
                aria-label="Mais opções da atividade"
                aria-expanded={isMenuOpen}
              >
                <MoreVertical className="h-4 w-4" />
              </button>

              {isMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setIsMenuOpen(false)}
                  />
                  <div className="absolute right-0 top-10 z-20 w-48 rounded-xl border border-[#DCE7E2] bg-white shadow-xl overflow-hidden py-1">
                    <button
                      type="button"
                      onClick={() => {
                        setIsMenuOpen(false);
                        handleClose();
                        onEdit(workout);
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-bold text-[#142620] hover:bg-[#F6FAF8] transition-colors"
                    >
                      <Pencil className="h-4 w-4 text-[#059669]" />
                      Editar atividade
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsMenuOpen(false);
                        fileInputRef.current?.click();
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-bold text-[#142620] hover:bg-[#F6FAF8] transition-colors"
                    >
                      <ImagePlus className="h-4 w-4 text-[#059669]" />
                      Adicionar mídia
                    </button>

                    <div className="my-1 border-t border-[#DCE7E2]" />

                    <button
                      type="button"
                      onClick={() => {
                        setIsMenuOpen(false);
                        onDelete(workout);
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-bold text-rose-600 hover:bg-rose-50 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                      Excluir
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Input oculto para seleção de foto da galeria/câmera */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => void handleFileChange(e)}
          />
        </div>

        {/* Corpo rolável */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
          {/* Autor + Data + Origem */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={authorAvatarUrl}
                alt={authorName}
                className="h-10 w-10 rounded-full object-cover ring-2 ring-[#059669]/25 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#142620] truncate">
                  {authorName}
                </p>
                <p className="text-[11px] font-medium text-[#556B63]">{dateLabel}</p>
              </div>
            </div>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold shrink-0 ${sourceBadge.cls}`}
            >
              {sourceBadge.label}
            </span>
          </div>

          {/* Título + Tipo de atividade */}
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-black text-[#142620] leading-snug">
              {workout.title}
            </h3>
            {sportOption && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#DCE7E2] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#142620]">
                <span>{sportOption.emoji}</span>
                {sportOption.label}
              </span>
            )}
          </div>

          {/* Aviso de mídia */}
          {(isUploadingMedia || mediaNotice) && (
            <div className="rounded-lg border border-[#059669]/30 bg-[#ECFDF5] px-3 py-2 text-[11px] font-semibold text-[#064E3B] text-center">
              {isUploadingMedia ? 'Processando foto...' : mediaNotice}
            </div>
          )}

          {/* Galeria de Mídias (se houver) */}
          {mediaUrls.length > 0 && (
            <div
              className={`grid gap-2 ${
                mediaUrls.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
              }`}
            >
              {mediaUrls.map((url, idx) => (
                <div
                  key={idx}
                  className="relative overflow-hidden rounded-xl border border-[#DCE7E2] bg-white shadow-xs"
                >
                  <img
                    src={url}
                    alt={`Foto ${idx + 1} da atividade`}
                    className={`w-full object-cover ${
                      mediaUrls.length === 1 ? 'max-h-64' : 'h-36'
                    }`}
                  />
                  {isOwnActivity && (
                    <button
                      type="button"
                      onClick={() => handleRemovePhoto(idx)}
                      className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 hover:bg-rose-600 text-white transition-colors"
                      aria-label="Remover foto"
                      title="Remover foto"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Métricas principais */}
          <div className="grid grid-cols-3 divide-x divide-[#DCE7E2] rounded-xl border border-[#DCE7E2] bg-white py-3.5 text-center shadow-xs">
            <div className="px-1">
              <span className="text-[10px] uppercase font-bold text-[#556B63] block">
                Distância
              </span>
              <span className="text-base font-black text-[#142620] tabular-nums">
                {Number(dist).toFixed(2)} km
              </span>
            </div>
            <div className="px-1">
              <span className="text-[10px] uppercase font-bold text-[#556B63] block">
                Pace
              </span>
              <span className="text-base font-black text-[#059669] font-mono tabular-nums">
                {pace.replace(' /km', '')}
              </span>
            </div>
            <div className="px-1">
              <span className="text-[10px] uppercase font-bold text-[#556B63] block">
                Tempo
              </span>
              <span className="text-base font-black text-[#142620] tabular-nums inline-flex items-center gap-0.5">
                <Clock className="h-3.5 w-3.5 text-[#556B63]" />
                {dur > 0 ? `${dur}m` : '--'}
              </span>
            </div>
          </div>

          {/* Elevação (D+ / D-) */}
          {hasElevation && (
            <div className="grid grid-cols-2 gap-2">
              {workout.log?.elevationGainM !== undefined && workout.log.elevationGainM > 0 && (
                <div className="flex items-center justify-between rounded-xl border border-[#DCE7E2] bg-white px-3.5 py-2.5 shadow-xs">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#556B63]">
                    <TrendingUp className="h-3.5 w-3.5 text-[#059669]" />
                    Ganho (D+)
                  </span>
                  <span className="text-sm font-black text-[#142620] tabular-nums">
                    +{workout.log.elevationGainM} m
                  </span>
                </div>
              )}
              {workout.log?.elevationLossM !== undefined && workout.log.elevationLossM > 0 && (
                <div className="flex items-center justify-between rounded-xl border border-[#DCE7E2] bg-white px-3.5 py-2.5 shadow-xs">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#556B63]">
                    <TrendingDown className="h-3.5 w-3.5 text-[#556B63]" />
                    Perda (D-)
                  </span>
                  <span className="text-sm font-black text-[#142620] tabular-nums">
                    -{workout.log.elevationLossM} m
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Detalhes específicos de Corrida em Trilha */}
          {hasTrailDetails && (
            <div className="rounded-xl border border-[#059669]/30 bg-[#ECFDF5]/70 p-3.5 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#064E3B]">
                <Mountain className="h-4 w-4 text-[#059669]" />
                Corrida em Trilha
              </div>

              {(trailTerrainOpt || trailDiffOpt) && (
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {trailTerrainOpt && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#DCE7E2] bg-white px-2 py-0.5 font-bold text-[#142620]">
                      <span>{trailTerrainOpt.emoji}</span>
                      Terreno: {trailTerrainOpt.label}
                    </span>
                  )}
                  {trailDiffOpt && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#064E3B]/25 bg-[#064E3B] px-2 py-0.5 font-bold text-white">
                      Nível: {trailDiffOpt.label}
                    </span>
                  )}
                </div>
              )}

              {workout.log?.trailHydration && (
                <p className="text-xs text-[#142620]">
                  <span className="font-bold text-[#064E3B]">Hidratação/Nutrição: </span>
                  {workout.log.trailHydration}
                </p>
              )}

              {workout.log?.trailGear && (
                <p className="text-xs text-[#142620]">
                  <span className="font-bold text-[#064E3B]">Equipamento: </span>
                  {workout.log.trailGear}
                </p>
              )}
            </div>
          )}

          {/* Extras: FC média / RPE / Feedback */}
          {(workout.log?.avgHeartRate ||
            workout.log?.rpeEffort ||
            workout.log?.athleteFeedback) && (
            <div className="rounded-xl border border-[#DCE7E2] bg-white p-3.5 space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                {workout.log?.avgHeartRate && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 border border-rose-200 px-2 py-0.5 font-bold text-rose-700">
                    <HeartPulse className="h-3 w-3" />
                    {workout.log.avgHeartRate} bpm
                  </span>
                )}
                {workout.log?.rpeEffort !== undefined && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#ECFDF5] border border-[#059669]/25 px-2 py-0.5 font-bold text-[#059669]">
                    RPE {workout.log.rpeEffort}/10
                  </span>
                )}
              </div>
              {workout.log?.athleteFeedback && (
                <p className="text-xs text-[#142620] italic leading-relaxed">
                  &ldquo;{workout.log.athleteFeedback}&rdquo;
                </p>
              )}
            </div>
          )}

          {/* Ações rápidas */}
          {isOwnActivity && (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onOpenThirdPerson(workout);
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-[#064E3B] hover:bg-[#047857] py-2.5 px-3 text-xs font-extrabold text-white shadow-xs transition-colors"
              >
                <Compass className="h-3.5 w-3.5 text-emerald-300" />
                Na Estrada
              </button>
              <button
                type="button"
                disabled={isSharing}
                onClick={() => onShare(workout)}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-[#059669]/35 bg-[#ECFDF5] hover:bg-[#059669] hover:text-white disabled:opacity-50 py-2.5 px-3 text-xs font-extrabold text-[#059669] transition-colors"
              >
                <Share2 className="h-3.5 w-3.5" />
                {isSharing ? 'Gerando...' : 'Compartilhar'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
