import { Workout } from '@/types';

export interface WeekDayInfo {
  label: string;
  fullLabel: string;
  date: string;
  dayNum: string;
  dayOffset: number;
}

const SHORT_LABELS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const FULL_LABELS = [
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
  'Domingo',
];

/**
 * Formata uma Date local como "YYYY-MM-DD" sem deslocamento de fuso UTC.
 */
export function formatIsoDateLocal(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Converte "YYYY-MM-DD" em Date local (meia-noite local).
 */
export function parseIsoDateLocal(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map((n) => parseInt(n, 10));
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

/**
 * Retorna a segunda-feira (00:00 local) da semana ISO da data informada.
 */
export function getMondayOfDate(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
  const day = d.getDay(); // 0 = Domingo, 1 = Segunda ...
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diffToMonday);
  return d;
}

/**
 * Constrói os 7 dias da semana (Seg a Dom) a partir da segunda-feira.
 */
export function buildWeekDaysFromMonday(monday: Date): WeekDayInfo[] {
  return SHORT_LABELS.map((label, idx) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
    return {
      label,
      fullLabel: FULL_LABELS[idx],
      date: formatIsoDateLocal(d),
      dayNum: String(d.getDate()).padStart(2, '0'),
      dayOffset: idx,
    };
  });
}

/**
 * Retorna os 7 dias da semana ativa do atleta com base no treino mais recente dele,
 * ou da semana corrente caso ainda não possua treinos cadastrados.
 */
export function getAthleteActiveWeek(athleteWorkouts: Workout[]): WeekDayInfo[] {
  if (athleteWorkouts.length === 0) {
    return buildWeekDaysFromMonday(getMondayOfDate(new Date()));
  }

  let latestDateStr = athleteWorkouts[0].scheduledDate;
  for (const w of athleteWorkouts) {
    if (w.scheduledDate > latestDateStr) {
      latestDateStr = w.scheduledDate;
    }
  }

  const monday = getMondayOfDate(parseIsoDateLocal(latestDateStr));
  return buildWeekDaysFromMonday(monday);
}
