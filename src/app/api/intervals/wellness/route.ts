import { NextResponse } from 'next/server';
import { HealthSummary, HealthWellnessDay } from '@/types';

interface IntervalsRawWellness {
  id?: string; // YYYY-MM-DD
  restingHR?: number | null;
  hrv?: number | null;
  hrvSDNN?: number | null;
  sleepSecs?: number | null;
  sleepScore?: number | null;
  steps?: number | null;
  weight?: number | null;
  readiness?: number | null;
}

function toPositiveNumber(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return undefined;
  }
  return value;
}

function average(values: number[]): number | undefined {
  if (values.length === 0) return undefined;
  return values.reduce((acc, v) => acc + v, 0) / values.length;
}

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

    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            'Configure a API Key do Intervals.icu no cadastro do atleta para sincronizar dados de saúde.',
        },
        { status: 400 }
      );
    }

    if (!startDate || !endDate) {
      return NextResponse.json(
        { error: 'Informe startDate e endDate no formato YYYY-MM-DD.' },
        { status: 400 }
      );
    }

    const basicAuth = Buffer.from(`API_KEY:${apiKey}`).toString('base64');
    const url = `https://intervals.icu/api/v1/athlete/${encodeURIComponent(
      athleteId
    )}/wellness?oldest=${encodeURIComponent(startDate)}&newest=${encodeURIComponent(
      endDate
    )}`;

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
            'Não foi possível ler os dados de saúde no Intervals.icu. Verifique Athlete ID e API Key.',
        },
        { status: res.status }
      );
    }

    const rawList = (await res.json()) as IntervalsRawWellness[];
    const days: HealthWellnessDay[] = (Array.isArray(rawList) ? rawList : [])
      .map((item): HealthWellnessDay | null => {
        const date = typeof item?.id === 'string' ? item.id.slice(0, 10) : '';
        if (!date) return null;

        const restingHR = toPositiveNumber(item.restingHR);
        const hrv = toPositiveNumber(item.hrv) ?? toPositiveNumber(item.hrvSDNN);
        const sleepSecs = toPositiveNumber(item.sleepSecs);
        const sleepScore = toPositiveNumber(item.sleepScore);
        const steps = toPositiveNumber(item.steps);
        const weightKg = toPositiveNumber(item.weight);
        const readiness = toPositiveNumber(item.readiness);

        if (
          restingHR === undefined &&
          hrv === undefined &&
          sleepSecs === undefined &&
          steps === undefined &&
          weightKg === undefined &&
          readiness === undefined
        ) {
          return null;
        }

        return {
          date,
          restingHR: restingHR !== undefined ? Math.round(restingHR) : undefined,
          hrv: hrv !== undefined ? Math.round(hrv) : undefined,
          sleepSecs: sleepSecs !== undefined ? Math.round(sleepSecs) : undefined,
          sleepScore: sleepScore !== undefined ? Math.round(sleepScore) : undefined,
          steps: steps !== undefined ? Math.round(steps) : undefined,
          weightKg: weightKg !== undefined ? Number(weightKg.toFixed(1)) : undefined,
          readiness: readiness !== undefined ? Math.round(readiness) : undefined,
          source: 'intervals_icu',
        };
      })
      .filter((item): item is HealthWellnessDay => item !== null)
      .sort((a, b) => b.date.localeCompare(a.date));

    const avgResting = average(
      days.map((d) => d.restingHR).filter((v): v is number => v !== undefined)
    );
    const avgHrv = average(
      days.map((d) => d.hrv).filter((v): v is number => v !== undefined)
    );
    const avgSleepSecs = average(
      days.map((d) => d.sleepSecs).filter((v): v is number => v !== undefined)
    );
    const avgSteps = average(
      days.map((d) => d.steps).filter((v): v is number => v !== undefined)
    );

    const summary: HealthSummary = {
      syncedAt: new Date().toISOString(),
      days,
      latest: days[0],
      avgRestingHR: avgResting !== undefined ? Math.round(avgResting) : undefined,
      avgHrv: avgHrv !== undefined ? Math.round(avgHrv) : undefined,
      avgSleepHours:
        avgSleepSecs !== undefined
          ? Number((avgSleepSecs / 3600).toFixed(1))
          : undefined,
      avgSteps: avgSteps !== undefined ? Math.round(avgSteps) : undefined,
    };

    return NextResponse.json({ summary });
  } catch (error) {
    console.error('Erro em /api/intervals/wellness:', error);
    return NextResponse.json(
      { error: 'Erro interno ao sincronizar métricas de saúde.' },
      { status: 500 }
    );
  }
}
