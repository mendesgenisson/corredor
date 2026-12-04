import { NextResponse } from 'next/server';
import {
  analyzeStravaActivities,
  extractStravaIdentifier,
  generateSimulatedStravaActivities,
} from '@/lib/stravaAnalyzer';
import { formatPace } from '@/lib/vdot';
import { CycleWeekNumber, PeriodizationPhase, StravaActivity, TrainingMethod } from '@/types';

interface StravaRawActivity {
  id: number | string;
  name?: string;
  start_date_local?: string;
  start_date?: string;
  distance?: number; // metros
  moving_time?: number; // segundos
  total_elevation_gain?: number; // metros
  average_heartrate?: number;
  type?: string;
  sport_type?: string;
}

const RUNNING_TYPES = new Set(['Run', 'TrailRun', 'VirtualRun']);

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const stravaUrl = typeof body?.stravaUrl === 'string' ? body.stravaUrl.trim() : '';
    const startDate = typeof body?.startDate === 'string' ? body.startDate.trim() : '';
    const endDate = typeof body?.endDate === 'string' ? body.endDate.trim() : '';
    const bodyToken = typeof body?.accessToken === 'string' ? body.accessToken.trim() : '';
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

    if (!stravaUrl) {
      return NextResponse.json(
        { error: 'Informe o link do perfil Strava ou ID do atleta para buscar as atividades.' },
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
        { error: 'Período inválido. A data inicial deve ser anterior ou igual à data final.' },
        { status: 400 }
      );
    }

    const stravaIdentifier = extractStravaIdentifier(stravaUrl);
    if (!stravaIdentifier) {
      return NextResponse.json(
        { error: 'Não foi possível identificar o atleta no link/ID informado.' },
        { status: 400 }
      );
    }

    const token = bodyToken || process.env.STRAVA_ACCESS_TOKEN || '';

    if (token) {
      const after = Math.floor(startMs / 1000);
      const before = Math.floor(endMs / 1000);

      const stravaRes = await fetch(
        `https://www.strava.com/api/v3/athlete/activities?after=${after}&before=${before}&per_page=100`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          cache: 'no-store',
        }
      );

      if (!stravaRes.ok) {
        return NextResponse.json(
          {
            error:
              'Não foi possível acessar a API do Strava. Verifique se o Access Token OAuth é válido e tem permissão activity:read.',
          },
          { status: stravaRes.status }
        );
      }

      const rawList = (await stravaRes.json()) as StravaRawActivity[];
      const mapped: StravaActivity[] = (Array.isArray(rawList) ? rawList : [])
        .filter((item) => {
          const t = item.sport_type || item.type || '';
          return RUNNING_TYPES.has(t) && (item.distance || 0) > 100 && (item.moving_time || 0) > 30;
        })
        .map((item) => {
          const distanceKm = Math.round(((item.distance || 0) / 1000) * 10) / 10;
          const movingSec = item.moving_time || 0;
          const movingTimeMinutes = Math.max(1, Math.round(movingSec / 60));
          const avgPaceSecPerKm =
            distanceKm > 0 ? Math.round(movingSec / distanceKm) : 360;
          const dateRaw = item.start_date_local || item.start_date || startDate;

          return {
            id: String(item.id),
            name: item.name || 'Corrida no Strava',
            date: dateRaw.slice(0, 10),
            distanceKm,
            movingTimeMinutes,
            avgPaceSecPerKm,
            avgPaceFormatted: formatPace(avgPaceSecPerKm),
            elevationGainM: Math.round(item.total_elevation_gain || 0),
            avgHeartRate: item.average_heartrate
              ? Math.round(item.average_heartrate)
              : undefined,
            type: item.sport_type || item.type || 'Run',
          };
        })
        .sort((a, b) => b.date.localeCompare(a.date));

      if (mapped.length === 0) {
        return NextResponse.json(
          { error: 'Nenhuma corrida encontrada no Strava neste período.' },
          { status: 404 }
        );
      }

      const analysis = analyzeStravaActivities(
        mapped,
        {
          source: 'strava_api',
          stravaIdentifier,
          periodStart: startDate,
          periodEnd: endDate,
        },
        { trainingMethod, periodizationPhase, includeStrengthPlyo, cycleWeek, targetDate }
      );

      return NextResponse.json({ analysis });
    }

    // Sem token OAuth: executa simulação determinística para demonstração da análise por IA
    const simulatedActivities = generateSimulatedStravaActivities(
      stravaIdentifier,
      startDate,
      endDate
    );

    const analysis = analyzeStravaActivities(
      simulatedActivities,
      {
        source: 'simulation',
        stravaIdentifier,
        periodStart: startDate,
        periodEnd: endDate,
      },
      { trainingMethod, periodizationPhase, includeStrengthPlyo, cycleWeek, targetDate }
    );

    return NextResponse.json({ analysis });
  } catch (err) {
    console.error('Erro na rota /api/strava/activities:', err);
    return NextResponse.json(
      { error: 'Erro interno ao processar análise do Strava.' },
      { status: 500 }
    );
  }
}
