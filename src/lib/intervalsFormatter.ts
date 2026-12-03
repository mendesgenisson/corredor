import { Workout, WorkoutType } from '@/types';

function extractZone(text: string, fallbackZone: string): string {
  const rangeMatch = text.match(/\bZ([1-5])\s*\/\s*Z?([1-5])\b/i);
  if (rangeMatch) {
    return `Z${rangeMatch[1]}-Z${rangeMatch[2]} Pace`;
  }
  const singleMatch = text.match(/\b(?:Zona|Z)\s*([1-5])\b/i);
  if (singleMatch) {
    return `Z${singleMatch[1]} Pace`;
  }
  return `${fallbackZone} Pace`;
}

function defaultZoneForType(type: WorkoutType): string {
  switch (type) {
    case 'intervalado':
      return 'Z5';
    case 'tempo_run':
      return 'Z4';
    case 'longao':
    case 'rodagem':
      return 'Z2';
    case 'regenerativo':
    default:
      return 'Z1';
  }
}

function normalizeDurationToken(text: string): string | null {
  // Ex: 1min30s -> 1m30s
  const minSecMatch = text.match(/(\d+)\s*min(?:uto)?s?\s*(\d+)\s*s/i);
  if (minSecMatch) {
    return `${minSecMatch[1]}m${minSecMatch[2]}s`;
  }

  // Ex: 10 min / 10m
  const minMatch = text.match(/(\d+)\s*(?:min(?:uto)?s?|')\b/i);
  if (minMatch) {
    return `${minMatch[1]}m`;
  }

  // Ex: 45s / 45 seg
  const secMatch = text.match(/(\d+)\s*(?:s|seg(?:undo)?s?|")\b/i);
  if (secMatch) {
    return `${secMatch[1]}s`;
  }

  // Ex: 2 km / 1.5 km / 2,5km
  const kmMatch = text.match(/(\d+(?:[.,]\d+)?)\s*km\b/i);
  if (kmMatch) {
    const num = kmMatch[1].replace(',', '.');
    return `${num}km`;
  }

  // Ex: 400m / 600 mtr
  const mtrMatch = text.match(/(\d+)\s*(?:m|mtr|metros?)\b/i);
  if (mtrMatch) {
    return `${mtrMatch[1]}mtr`;
  }

  return null;
}

function parseBlockLine(text: string, fallbackZone: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  // Detecta repetições como "8x 400m ..." ou "6x (1min30s ... + 2min ...)"
  const repeatMatch = trimmed.match(/^(\d+)\s*x\s*(.+)$/i);
  if (repeatMatch) {
    const reps = repeatMatch[1];
    const body = repeatMatch[2].replace(/^\(|\)$/g, '').trim();

    // Tenta separar esforço + recuperação por "+", "com" ou ","
    const recoverySplit = body.split(/\s*(?:\+|\bcom\b)\s*/i);
    if (recoverySplit.length >= 2) {
      const workPart = recoverySplit[0];
      const restPart = recoverySplit.slice(1).join(' ');

      const workDur = normalizeDurationToken(workPart) || '400mtr';
      const workZone = extractZone(workPart, fallbackZone);
      const restDur = normalizeDurationToken(restPart) || '1m30s';
      const restZone = extractZone(restPart, 'Z1');

      return `${reps}x\n- ${workDur} ${workZone}\n- ${restDur} ${restZone}`;
    }

    const workDur = normalizeDurationToken(body) || '400mtr';
    const workZone = extractZone(body, fallbackZone);
    return `${reps}x\n- ${workDur} ${workZone}\n- 1m30s Z1 Pace`;
  }

  const dur = normalizeDurationToken(trimmed);
  if (dur) {
    const zone = extractZone(trimmed, fallbackZone);
    return `- ${dur} ${zone}`;
  }

  return null;
}

/**
 * Converte um treino do PaceRun para a sintaxe nativa do Intervals.icu Workout Builder,
 * permitindo que o relógio Garmin receba etapas estruturadas (Aquecimento, Principal, Desaquecimento).
 */
export function formatWorkoutForIntervals(workout: Workout): string {
  const lines: string[] = [];

  if (workout.coachNotes) {
    lines.push(workout.coachNotes.trim());
    lines.push('');
  }

  if (workout.type === 'forca') {
    lines.push('Warmup');
    lines.push(`- 10m (${workout.blocks.warmup})`);
    lines.push('');
    lines.push('Main Set');
    lines.push(`- 30m (${workout.blocks.main})`);
    lines.push('');
    lines.push('Cooldown');
    lines.push(`- 5m (${workout.blocks.cooldown})`);
    return lines.join('\n');
  }

  const mainFallbackZone = defaultZoneForType(workout.type);
  const warmupStep = parseBlockLine(workout.blocks.warmup, 'Z1') || '- 10m Z1 Pace';
  const mainFallbackKm = Math.max(2, Math.round((workout.estimatedDistanceKm || 6) * 0.65 * 10) / 10);
  const mainStep =
    parseBlockLine(workout.blocks.main, mainFallbackZone) ||
    `- ${mainFallbackKm}km ${mainFallbackZone} Pace`;
  const cooldownStep = parseBlockLine(workout.blocks.cooldown, 'Z1') || '- 5m Z1 Pace';

  lines.push('Warmup');
  lines.push(warmupStep);
  lines.push('');
  lines.push('Main Set');
  lines.push(mainStep);
  lines.push('');
  lines.push('Cooldown');
  lines.push(cooldownStep);

  return lines.join('\n');
}

export interface IntervalsEventPayload {
  category: 'WORKOUT';
  start_date_local: string;
  type: 'Run' | 'WeightTraining';
  name: string;
  description: string;
  external_id: string;
}

/**
 * Monta o objeto de evento esperado pelo endpoint /events/bulk do Intervals.icu.
 */
export function buildIntervalsEventPayload(workout: Workout): IntervalsEventPayload {
  return {
    category: 'WORKOUT',
    start_date_local: `${workout.scheduledDate}T00:00:00`,
    type: workout.type === 'forca' ? 'WeightTraining' : 'Run',
    name: workout.title,
    description: formatWorkoutForIntervals(workout),
    external_id: `pacerun-${workout.id}`,
  };
}
