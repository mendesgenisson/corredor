import { NextResponse } from 'next/server';
import { buildIntervalsEventPayload } from '@/lib/intervalsFormatter';
import { Workout } from '@/types';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawAthleteId =
      typeof body?.athleteId === 'string' ? body.athleteId.trim() : '';
    const athleteId = rawAthleteId || '0';
    const apiKey = typeof body?.apiKey === 'string' ? body.apiKey.trim() : '';
    const workouts = Array.isArray(body?.workouts)
      ? (body.workouts as Workout[])
      : [];

    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            'Informe a API Key do Intervals.icu para enviar os treinos para o Garmin.',
        },
        { status: 400 }
      );
    }

    const exportable = workouts.filter((w) => w && w.type !== 'descanso');
    if (exportable.length === 0) {
      return NextResponse.json(
        {
          error:
            'Nenhum treino exportável encontrado nesta semana (apenas dias de descanso).',
        },
        { status: 400 }
      );
    }

    const payload = exportable.map(buildIntervalsEventPayload);
    const basicAuth = Buffer.from(`API_KEY:${apiKey}`).toString('base64');
    const url = `https://intervals.icu/api/v1/athlete/${encodeURIComponent(
      athleteId
    )}/events/bulk?upsert=true`;

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      cache: 'no-store',
    });

    if (!res.ok) {
      return NextResponse.json(
        {
          error:
            'Não foi possível enviar os treinos ao Intervals.icu. Verifique a API Key e o Athlete ID.',
        },
        { status: res.status }
      );
    }

    return NextResponse.json({
      exportedCount: payload.length,
      message: `${payload.length} treinos enviados ao Intervals.icu! Eles serão sincronizados automaticamente com o relógio Garmin do atleta.`,
    });
  } catch (err) {
    console.error('Erro na rota /api/intervals/workouts:', err);
    return NextResponse.json(
      { error: 'Erro interno ao enviar treinos para o Intervals.icu.' },
      { status: 500 }
    );
  }
}
