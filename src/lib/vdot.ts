import { PaceZones } from '@/types';

/**
 * Formata segundos por km em string "M:SS /km"
 */
export function formatPace(secondsPerKm: number): string {
  const rounded = Math.max(120, Math.round(secondsPerKm));
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs} /km`;
}

/**
 * Converte string "MM:SS", "MM.SS", "MM,SS" ou apenas minutos em segundos totais
 */
export function parseTimeString(timeStr: string): number | null {
  if (!timeStr) return null;
  const clean = timeStr.trim().replace(',', '.');

  // Formato com dois pontos: MM:SS ou HH:MM:SS
  if (clean.includes(':')) {
    const parts = clean.split(':');
    if (parts.length === 2) {
      const mins = parseInt(parts[0], 10);
      const secs = parseInt(parts[1], 10);
      if (!isNaN(mins) && !isNaN(secs)) return mins * 60 + secs;
    }
    if (parts.length === 3) {
      const hours = parseInt(parts[0], 10);
      const mins = parseInt(parts[1], 10);
      const secs = parseInt(parts[2], 10);
      if (!isNaN(hours) && !isNaN(mins) && !isNaN(secs)) return hours * 3600 + mins * 60 + secs;
    }
  }

  // Formato com ponto: 23.45 -> 23 min e 45 seg
  if (clean.includes('.')) {
    const parts = clean.split('.');
    if (parts.length === 2) {
      const mins = parseInt(parts[0], 10);
      const secs = parseInt(parts[1], 10);
      if (!isNaN(mins) && !isNaN(secs)) return mins * 60 + secs;
    }
  }

  // Apenas número inteiro (ex: 20 -> 20 minutos)
  const onlyNum = parseInt(clean, 10);
  if (!isNaN(onlyNum) && onlyNum >= 10 && onlyNum <= 90) {
    return onlyNum * 60;
  }

  return null;
}

/**
 * Formata segundos totais em string limpa "MM:SS"
 */
export function formatMinutesSeconds(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.round(totalSeconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

/**
 * Equação de Jack Daniels & Jimmy Gilbert:
 * Custo de oxigênio (ml/kg/min) para velocidade v (metros/min)
 */
export function vo2FromVelocity(vMetersPerMin: number): number {
  return -4.6 + 0.182258 * vMetersPerMin + 0.000104 * vMetersPerMin * vMetersPerMin;
}

/**
 * Equação inversa de Daniels & Gilbert:
 * Velocidade (metros/min) para um determinado VO2 alvo
 */
export function velocityFromVo2(targetVo2: number): number {
  const a = 0.000104;
  const b = 0.182258;
  const c = -(4.6 + targetVo2);
  const discriminant = b * b - 4 * a * c;
  return (-b + Math.sqrt(Math.max(0, discriminant))) / (2 * a);
}

/**
 * Fração sustentável do VO2máx para uma duração em minutos
 */
export function percentVo2MaxForTime(minutes: number): number {
  const t = Math.max(1, minutes);
  return (
    0.8 +
    0.1894393 * Math.exp(-0.012778 * t) +
    0.2989558 * Math.exp(-0.1932605 * t)
  );
}

function paceSecondsForVdotFraction(vdot: number, fraction: number): number {
  const targetVo2 = vdot * fraction;
  const vMetersPerMin = velocityFromVo2(targetVo2);
  return 60000 / Math.max(50, vMetersPerMin);
}

function formatZoneRange(vdot: number, slowFrac: number, fastFrac: number): string {
  const fastPace = formatPace(paceSecondsForVdotFraction(vdot, fastFrac));
  const slowPace = formatPace(paceSecondsForVdotFraction(vdot, slowFrac));
  return `${fastPace} - ${slowPace}`;
}

/**
 * Calcula o índice VDOT exato (Jack Daniels) e todas as zonas de ritmo
 * a partir de um tempo de 5km em segundos.
 */
export function calculatePaceZonesFrom5k(time5kSeconds: number): PaceZones {
  const safeSeconds = Math.max(12 * 60, Math.min(50 * 60, time5kSeconds));
  const durationMin = safeSeconds / 60;
  const vMetersPerMin = 5000 / durationMin;

  const rawVdot = vo2FromVelocity(vMetersPerMin) / percentVo2MaxForTime(durationMin);
  const vdot = Math.round(Math.max(20, Math.min(85, rawVdot)) * 10) / 10;

  return {
    vdot,
    z1_recovery: formatZoneRange(vdot, 0.59, 0.65),
    z2_aerobic: formatZoneRange(vdot, 0.65, 0.74), // E (Easy)
    z3_tempo: formatZoneRange(vdot, 0.79, 0.83),   // M (Marathon)
    sub_threshold: formatZoneRange(vdot, 0.83, 0.86), // Sub-limiar (Norwegian Singles)
    z4_threshold: formatZoneRange(vdot, 0.86, 0.88),  // T (Threshold)
    z5_interval: formatZoneRange(vdot, 0.95, 1.00),   // I (Interval / VO2max)
    r_repetition: formatZoneRange(vdot, 1.05, 1.09),  // R (Repetition / Economia)
  };
}

/**
 * Tetos rígidos de volume por zona de Jack Daniels para proteger contra lesões e overtraining:
 * - T (Limiar): máx 10% do volume semanal
 * - I (Intervalado VO2máx): máx 8% do volume semanal (teto absoluto 10 km)
 * - R (Repetição): máx 5% do volume semanal (teto absoluto 8 km)
 * - Sub-T (Norueguês): ~20–22% controlado abaixo do limiar
 */
export function calculateDanielsVolumeCaps(weeklyRunKm: number) {
  const safeWeekly = Math.max(10, Math.round(weeklyRunKm * 10) / 10);
  const round1 = (n: number) => Math.round(n * 10) / 10;

  return {
    weeklyRunKm: safeWeekly,
    thresholdMaxKm: round1(safeWeekly * 0.1),
    intervalMaxKm: round1(Math.min(10, safeWeekly * 0.08)),
    repetitionMaxKm: round1(Math.min(8, safeWeekly * 0.05)),
    subThresholdTargetKm: round1(safeWeekly * 0.22),
  };
}

/**
 * Sincroniza referências de zonas (Z1-Z5 / Zona 1-5) em textos de treino com os ritmos atuais.
 */
export function syncWorkoutTextWithZones(text: string, zones: PaceZones): string {
  if (!text) return text;

  const zoneMap: Record<string, string> = {
    '1': zones.z1_recovery,
    '2': zones.z2_aerobic,
    '3': zones.z3_tempo,
    '4': zones.z4_threshold,
    '5': zones.z5_interval,
  };

  // Normaliza formatos legados dos mocks antes da substituição idempotente
  let result = text
    .replace(/\(forte,\s*aprox\.[^)]+\)/gi, `(${zones.z5_interval})`)
    .replace(/Z4:\s*aprox\.[^)]+/gi, `Z4 (${zones.z4_threshold})`);

  const zoneRegex =
    /\b(Zona\s*([1-5])|Z([1-5]))(?:\s*\((?:alvo:\s*)?[\d:]+\s*(?:\/km)?\s*(?:-|a)\s*[\d:]+\s*\/km\))?(?:\s*:\s*[\d:]+\s*(?:\/km)?\s*(?:-|a)\s*[\d:]+\s*\/km)?/gi;

  result = result.replace(zoneRegex, (_match, label: string, zNumA?: string, zNumB?: string) => {
    const zNum = zNumA || zNumB;
    const pace = zNum ? zoneMap[zNum] : undefined;
    if (!pace) return label;
    return `${label} (${pace})`;
  });

  return result;
}
