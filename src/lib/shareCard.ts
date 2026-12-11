'use client';

export interface JourneySharePayload {
  routeName: string;
  eraTag: string;
  athleteName: string;
  completedKm: number;
  totalKm: number;
  pct: number;
  currentCheckpointTitle: string;
  nextCheckpointTitle?: string;
  remainingToNextKm?: number;
  svgElement?: SVGSVGElement | null;
}

export interface ActivitySharePayload {
  athleteName: string;
  title: string;
  dateLabel: string;
  distanceKm: number;
  durationMinutes: number;
  avgPace: string;
  rpe?: number;
  sourceLabel?: string;
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Converte um elemento SVG do mapa da Terra-Média em Image segura para Canvas
 * (remove imagens externas que possam causar taint de CORS).
 */
async function renderSvgToSafeImage(svgEl: SVGSVGElement): Promise<HTMLImageElement | null> {
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', '720');
  clone.setAttribute('height', '1280');

  // Remove <image> externos (ex: fotos sem CORS) mantendo a moldura e o badge do corredor
  const images = Array.from(clone.querySelectorAll('image'));
  for (const imgNode of images) {
    const href = imgNode.getAttribute('href') || imgNode.getAttribute('xlink:href') || '';
    if (href.startsWith('http://') || href.startsWith('https://')) {
      imgNode.remove();
    } else if (href.startsWith('/')) {
      // Converte ícone local em data URL para garantir renderização dentro do SVG
      try {
        const res = await fetch(href);
        const blob = await res.blob();
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(String(reader.result || ''));
          reader.readAsDataURL(blob);
        });
        if (dataUrl) {
          imgNode.setAttribute('href', dataUrl);
        } else {
          imgNode.remove();
        }
      } catch {
        imgNode.remove();
      }
    }
  }

  const serialized = new XMLSerializer().serializeToString(clone);
  const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement | null>((resolve) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => resolve(null);
      i.src = url;
    });
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Falha ao gerar imagem PNG.'));
    }, 'image/png');
  });
}

async function deliverShareFile(
  blob: Blob,
  filename: string,
  title: string,
  text: string
): Promise<'shared' | 'downloaded'> {
  const file = new File([blob], filename, { type: 'image/png' });

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    await navigator.share({
      files: [file],
      title,
      text,
    });
    return 'shared';
  }

  // Fallback para navegadores desktop / sem Web Share de arquivos: baixa a imagem PNG
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return 'downloaded';
}

/**
 * Gera e compartilha um card vertical 1080x1920 (formato Stories / X / WhatsApp)
 * com o progresso e o mapa ilustrado da Terra-Média.
 */
export async function shareJourneyCard(
  payload: JourneySharePayload
): Promise<'shared' | 'downloaded'> {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas indisponível.');

  // Fundo verde floresta degradê
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#042F2E');
  bgGrad.addColorStop(0.5, '#064E3B');
  bgGrad.addColorStop(1, '#022C22');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Moldura sutil dourada/esmeralda
  ctx.strokeStyle = 'rgba(167, 243, 208, 0.22)';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 36, 36, W - 72, H - 72, 42);
  ctx.stroke();

  // Logo Elfo + Marca PaceRun no topo
  const elfImg = await loadImageSafe('/icons/elf-192.png');
  if (elfImg) {
    ctx.save();
    drawRoundedRect(ctx, 84, 84, 92, 92, 22);
    ctx.clip();
    ctx.drawImage(elfImg, 84, 84, 92, 92);
    ctx.restore();
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 44px system-ui, -apple-system, sans-serif';
  ctx.fillText('PACERUN', 198, 130);

  ctx.fillStyle = '#6EE7B7';
  ctx.font = '700 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(`TERRA-MÉDIA • ${payload.eraTag.toUpperCase()}`, 198, 166);

  // Título da rota + nome do corredor
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 54px system-ui, -apple-system, sans-serif';
  ctx.fillText(payload.routeName, 84, 268);

  ctx.fillStyle = '#A7F3D0';
  ctx.font = '600 30px system-ui, -apple-system, sans-serif';
  ctx.fillText(`Corredor: ${payload.athleteName}`, 84, 316);

  // Área central com o Mapa SVG da Terra-Média
  const mapBoxX = 84;
  const mapBoxY = 360;
  const mapBoxW = W - 168; // 912
  const mapBoxH = 1140;

  ctx.save();
  drawRoundedRect(ctx, mapBoxX, mapBoxY, mapBoxW, mapBoxH, 34);
  ctx.fillStyle = '#FBF6E8';
  ctx.fill();
  ctx.clip();

  if (payload.svgElement) {
    const svgImg = await renderSvgToSafeImage(payload.svgElement);
    if (svgImg) {
      // Ajusta proporcionalmente (viewBox 360x640 / 9:16) dentro do card
      const ratio = Math.min(mapBoxW / 360, mapBoxH / 640);
      const drawW = 360 * ratio;
      const drawH = 640 * ratio;
      const drawX = mapBoxX + (mapBoxW - drawW) / 2;
      const drawY = mapBoxY + (mapBoxH - drawH) / 2;
      ctx.drawImage(svgImg, drawX, drawY, drawW, drawH);
    }
  }
  ctx.restore();

  // Borda elegante ao redor do mapa
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, mapBoxX, mapBoxY, mapBoxW, mapBoxH, 34);
  ctx.stroke();

  // Card inferior de estatísticas
  const statsY = 1536;
  drawRoundedRect(ctx, 84, statsY, W - 168, 250, 30);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(167, 243, 208, 0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Distância acumulada
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 58px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `${payload.completedKm.toFixed(1)} / ${payload.totalKm.toLocaleString('pt-BR')} km`,
    122,
    statsY + 86
  );

  // Badge de porcentagem à direita
  ctx.fillStyle = '#10B981';
  drawRoundedRect(ctx, W - 260, statsY + 34, 140, 62, 18);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 34px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${payload.pct}%`, W - 190, statsY + 77);
  ctx.textAlign = 'left';

  // Barra de progresso
  const barX = 122;
  const barY = statsY + 122;
  const barW = W - 244;
  drawRoundedRect(ctx, barX, barY, barW, 20, 10);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.fill();

  const fillW = Math.max(barW * (payload.pct / 100), payload.completedKm > 0 ? 28 : 0);
  if (fillW > 0) {
    drawRoundedRect(ctx, barX, barY, fillW, 20, 10);
    ctx.fillStyle = '#34D399';
    ctx.fill();
  }

  // Marco atual / próximo
  ctx.fillStyle = '#D1FAE5';
  ctx.font = '700 28px system-ui, -apple-system, sans-serif';
  const milestoneText =
    payload.pct >= 100
      ? `Jornada concluída! Marco final: ${payload.currentCheckpointTitle}`
      : payload.nextCheckpointTitle
        ? `Marco atual: ${payload.currentCheckpointTitle} • Faltam ${payload.remainingToNextKm?.toLocaleString('pt-BR')} km para ${payload.nextCheckpointTitle}`
        : `Marco atual: ${payload.currentCheckpointTitle}`;
  ctx.fillText(milestoneText.slice(0, 62), 122, statsY + 200);

  // Rodapé
  ctx.fillStyle = 'rgba(167, 243, 208, 0.72)';
  ctx.font = '700 24px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('corredor-three.vercel.app  •  #PaceRun  #TerraMedia', W / 2, 1852);
  ctx.textAlign = 'left';

  const blob = await canvasToPngBlob(canvas);
  const text = `Estou na jornada "${payload.routeName}" no PaceRun! Já percorri ${payload.completedKm.toFixed(1)} km de ${payload.totalKm.toLocaleString('pt-BR')} km (${payload.pct}%) na Terra-Média! 🏃‍♂️🗺️ #PaceRun #TerraMedia`;
  return deliverShareFile(blob, `pacerun-terra-media-${payload.pct}pct.png`, payload.routeName, text);
}

/**
 * Gera e compartilha um card vertical 1080x1920 para uma atividade concluída do Feed.
 */
export async function shareActivityCard(
  payload: ActivitySharePayload
): Promise<'shared' | 'downloaded'> {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas indisponível.');

  // Fundo verde floresta esportivo
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, '#022C22');
  bgGrad.addColorStop(0.55, '#064E3B');
  bgGrad.addColorStop(1, '#047857');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Círculos decorativos sutis
  ctx.fillStyle = 'rgba(52, 211, 153, 0.1)';
  ctx.beginPath();
  ctx.arc(920, 320, 340, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(160, 1540, 290, 0, Math.PI * 2);
  ctx.fill();

  // Moldura elegante
  ctx.strokeStyle = 'rgba(167, 243, 208, 0.25)';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 44, 44, W - 88, H - 88, 46);
  ctx.stroke();

  // Logo + Marca
  const elfImg = await loadImageSafe('/icons/elf-192.png');
  if (elfImg) {
    ctx.save();
    drawRoundedRect(ctx, 96, 110, 108, 108, 26);
    ctx.clip();
    ctx.drawImage(elfImg, 96, 110, 108, 108);
    ctx.restore();
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 50px system-ui, -apple-system, sans-serif';
  ctx.fillText('PACERUN', 228, 162);

  ctx.fillStyle = '#6EE7B7';
  ctx.font = '700 26px system-ui, -apple-system, sans-serif';
  ctx.fillText('TREINO CONCLUÍDO', 228, 202);

  // Data e origem
  ctx.fillStyle = '#A7F3D0';
  ctx.font = '700 30px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `${payload.dateLabel}${payload.sourceLabel ? `  •  ${payload.sourceLabel}` : ''}`,
    96,
    332
  );

  // Título do treino
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 66px system-ui, -apple-system, sans-serif';
  ctx.fillText(payload.title.slice(0, 28), 96, 420);

  ctx.fillStyle = '#D1FAE5';
  ctx.font = '600 34px system-ui, -apple-system, sans-serif';
  ctx.fillText(payload.athleteName, 96, 480);

  // Destaque gigante da Distância
  drawRoundedRect(ctx, 96, 580, W - 192, 380, 38);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(167, 243, 208, 0.32)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#6EE7B7';
  ctx.font = '800 30px system-ui, -apple-system, sans-serif';
  ctx.fillText('DISTÂNCIA PERCORRIDA', 146, 658);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 168px system-ui, -apple-system, sans-serif';
  const distText = payload.distanceKm.toFixed(2);
  const distWidth = ctx.measureText(distText).width;
  ctx.fillText(distText, 146, 845);

  ctx.fillStyle = '#34D399';
  ctx.font = '900 62px system-ui, -apple-system, sans-serif';
  ctx.fillText('km', 146 + distWidth + 18, 845);

  // Grid de 2 métricas: Pace e Tempo
  const cardW = (W - 192 - 36) / 2;
  const rowY = 1010;

  // Pace
  drawRoundedRect(ctx, 96, rowY, cardW, 280, 34);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(167, 243, 208, 0.24)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#A7F3D0';
  ctx.font = '800 26px system-ui, -apple-system, sans-serif';
  ctx.fillText('PACE MÉDIO', 138, rowY + 76);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 68px system-ui, -apple-system, sans-serif';
  ctx.fillText(payload.avgPace || '--:-- /km', 138, rowY + 188);

  // Tempo
  const col2X = 96 + cardW + 36;
  drawRoundedRect(ctx, col2X, rowY, cardW, 280, 34);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(167, 243, 208, 0.24)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#A7F3D0';
  ctx.font = '800 26px system-ui, -apple-system, sans-serif';
  ctx.fillText('DURAÇÃO', col2X + 42, rowY + 76);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 72px system-ui, -apple-system, sans-serif';
  ctx.fillText(`${payload.durationMinutes} min`, col2X + 42, rowY + 188);

  // Esforço (RPE) se disponível
  if (payload.rpe) {
    drawRoundedRect(ctx, 96, 1340, W - 192, 160, 32);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fill();
    ctx.fillStyle = '#A7F3D0';
    ctx.font = '800 26px system-ui, -apple-system, sans-serif';
    ctx.fillText('PERCEPÇÃO DE ESFORÇO (RPE)', 142, 1404);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 50px system-ui, -apple-system, sans-serif';
    ctx.fillText(`${payload.rpe} / 10`, 142, 1468);
  }

  // Rodapé
  ctx.fillStyle = 'rgba(167, 243, 208, 0.78)';
  ctx.font = '700 26px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('corredor-three.vercel.app  •  #PaceRun  #Corrida', W / 2, 1816);
  ctx.textAlign = 'left';

  const blob = await canvasToPngBlob(canvas);
  const text = `Treino concluído no PaceRun: ${payload.title} — ${payload.distanceKm.toFixed(2)} km em ${payload.durationMinutes} min (pace ${payload.avgPace})! 🏃‍♂️🔥 #PaceRun`;
  return deliverShareFile(blob, `pacerun-treino-${payload.distanceKm.toFixed(1)}km.png`, payload.title, text);
}
