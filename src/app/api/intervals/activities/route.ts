import { NextResponse } from 'next/server';
import { analyzeStravaActivities } from '@/lib/stravaAnalyzer';
import { formatPace } from '@/lib/vdot';
import { CycleWeekNumber, PeriodizationPhase, StravaActivity, TrainingMethod } from '@/types';

interface IntervalsRawActivity {
  id: string | number;
  name?: string;
  start_date_local?: string;
  start_date?: string;
  distance?: number; // metros
  moving_time?: number; // segundos
  elapsed_time?: number; // segundos
  average_speed?: number; // m/s
  total_elevation_gain?: number; // metros
  total_elevation_loss?: number; // metros
  average_heartrate?: number;
  icu_rpe?: number | null;
  perceived_exertion?: number | null;
  type?: string;
}

const RUNNING_TYPES = new Set([
  'Run',
  'TrailRun',
  'VirtualRun',
  'TreadmillRun',
  'TrackRun',
]);

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawAthleteId =
      typeof body?.athleteId === 'string' ? body.athleteId.trim() : '';
    const athleteId = rawAthleteId || '0';
    const apiKey = typeof body?.apiKey === 'string' ? body.apiKey.trim() : '';
    const startDate =
      typeof body?.startDate === 'string' ? body.startDate.trim() : '';
    const endDate =
      typeof body?.endDate === 'string' ? body.endDate.trim() : '';
    const rawOnly = Boolean(body?.rawOnly);
    const trainingMethod =
      typeof body?.trainingMethod === 'string'
        ? (body.trainingMethod as TrainingMethod)
        : undefined;
    const periodizationPhase =
      typeof body?.periodizationPhase === 'string'
        ? (body.periodizationPhase as PeriodizationPhase)
        : undefined;
    const includeStrengthPlyo =
      typeof body?.includeStrengthPlyo === 'boolean'
        ? body.includeStrengthPlyo
        : undefined;
    const cycleWeekRaw = Number(body?.cycleWeek);
    const cycleWeek: CycleWeekNumber | undefined =
      cycleWeekRaw === 1 || cycleWeekRaw === 2 || cycleWeekRaw === 3 || cycleWeekRaw === 4
        ? (cycleWeekRaw as CycleWeekNumber)
        : undefined;
    const targetDate =
      typeof body?.targetDate === 'string' ? body.targetDate.trim() : undefined;

    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            'Informe a API Key do Intervals.icu (obtida gratuitamente em Settings → Developer Settings).',
        },
        { status: 400 }
      );
    }

    if (!startDate || !endDate) {
      return NextResponse.json(
        { error: 'Selecione a data inicial e a data final do período.' },
        { status: 400 }
      );
    }

    const startMs = new Date(`${startDate}T00:00:00Z`).getTime();
    const endMs = new Date(`${endDate}T23:59:59Z`).getTime();

    if (Number.isNaN(startMs) || Number.isNaN(endMs) || startMs > endMs) {
      return NextResponse.json(
        {
          error:
            'Período inválido. A data inicial deve ser anterior ou igual à data final.',
        },
        { status: 400 }
      );
    }

    const basicAuth = Buffer.from(`API_KEY:${apiKey}`).toString('base64');
    const url = `https://intervals.icu/api/v1/athlete/${encodeURIComponent(
      athleteId
    )}/activities?oldest=${encodeURIComponent(
      startDate
    )}&newest=${encodeURIComponent(endDate)}`;

    const res = await fetch(url, {
      headers: {
        Authorization: `Basic ${basicAuth}`,
      },
      cache: 'no-store',
    });

    if (!res.ok) {
      return NextResponse.json(
        {
          error:
            'API Key ou Athlete ID do Intervals.icu inválido ou sem permissão. Verifique em intervals.icu → Settings → Developer Settings.',
        },
        { status: res.status }
      );
    }

    const rawList = (await res.json()) as IntervalsRawActivity[];
    const mapped: StravaActivity[] = (Array.isArray(rawList) ? rawList : [])
      .filter((item) => {
        const t = item.type || '';
        if (rawOnly) {
          // Na sincronização do atleta, aceita qualquer modalidade (corrida, trilha, caminhada, bike, força, etc.)
          return (item.distance || 0) > 0 || (item.moving_time || 0) > 0;
        }
        if (!RUNNING_TYPES.has(t)) return false;
        return (item.distance || 0) > 100 && (item.moving_time || 0) > 30;
      })
      .map((item) => {
        const rawKm = (item.distance || 0) / 1000;
        const distanceKm =
          rawKm < 1 ? Math.round(rawKm * 100) / 100 : Math.round(rawKm * 10) / 10;
        const movingSec = item.moving_time || 0;
        const movingTimeMinutes = Math.max(1, Math.round(movingSec / 60));
        const avgPaceSecPerKm =
          item.average_speed && item.average_speed > 0
            ? Math.round(1000 / item.average_speed)
            : rawKm > 0
            ? Math.round((item.elapsed_time || movingSec) / rawKm)
            : 360;
        const dateRaw = item.start_date_local || item.start_date || startDate;
        const rpeEffort =
          typeof item.icu_rpe === 'number'
            ? item.icu_rpe
            : typeof item.perceived_exertion === 'number'
            ? item.perceived_exertion
            : undefined;

        return {
          id: String(item.id),
          name: item.name || 'Corrida Garmin / Intervals.icu',
          date: dateRaw.slice(0, 10),
          distanceKm,
          movingTimeMinutes,
          avgPaceSecPerKm,
          avgPaceFormatted: formatPace(avgPaceSecPerKm),
          elevationGainM: Math.round(item.total_elevation_gain || 0),
          elevationLossM:
            typeof item.total_elevation_loss === 'number' && item.total_elevation_loss > 0
              ? Math.round(item.total_elevation_loss)
              : undefined,
          avgHeartRate: item.average_heartrate
            ? Math.round(item.average_heartrate)
            : undefined,
          rpeEffort,
          type: rawOnly ? (item.type || '') : (item.type || 'Run'),
        };
      })
      .sort((a, b) => b.date.localeCompare(a.date));

    if (rawOnly) {
      return NextResponse.json({ activities: mapped });
    }

    if (mapped.length === 0) {
      return NextResponse.json(
        {
          error:
            'Nenhuma corrida encontrada no Intervals.icu / Garmin neste período.',
        },
        { status: 404 }
      );
    }

    const analysis = analyzeStravaActivities(
      mapped,
      {
        source: 'intervals_icu',
        stravaIdentifier: `Intervals.icu (${athleteId})`,
        periodStart: startDate,
        periodEnd: endDate,
      },
      { trainingMethod, periodizationPhase, includeStrengthPlyo, cycleWeek, targetDate }
    );

    return NextResponse.json({ analysis });
  } catch (err) {
    console.error('Erro na rota /api/intervals/activities:', err);
    return NextResponse.json(
      { error: 'Erro interno ao buscar corridas no Intervals.icu.' },
      { status: 500 }
    );
  }
}
