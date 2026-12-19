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
  clone.setAttribute('width', '1080');
  clone.setAttribute('height', '1920');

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

  // Fundo base escuro caso o SVG ainda esteja carregando
  ctx.fillStyle = '#042F2E';
  ctx.fillRect(0, 0, W, H);

  // Mapa 32 bits ocupando 100% da tela (full-bleed 9:16)
  if (payload.svgElement) {
    const svgImg = await renderSvgToSafeImage(payload.svgElement);
    if (svgImg) {
      ctx.drawImage(svgImg, 0, 0, W, H);
    }
  }

  // Degradê translúcido sutil no topo (marca d'água do cabeçalho)
  const topScrim = ctx.createLinearGradient(0, 0, 0, 290);
  topScrim.addColorStop(0, 'rgba(2, 24, 18, 0.78)');
  topScrim.addColorStop(0.65, 'rgba(2, 24, 18, 0.42)');
  topScrim.addColorStop(1, 'rgba(2, 24, 18, 0)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, W, 290);

  // Cabeçalho compacto estilo marca d'água no topo
  const elfImg = await loadImageSafe('/icons/elf-192.png');
  ctx.save();
  ctx.globalAlpha = 0.92;
  if (elfImg) {
    ctx.save();
    drawRoundedRect(ctx, 48, 46, 70, 70, 16);
    ctx.clip();
    ctx.drawImage(elfImg, 48, 46, 70, 70);
    ctx.restore();
  }

  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.font = '900 36px system-ui, -apple-system, sans-serif';
  ctx.fillText(payload.routeName, 134, 82);

  ctx.fillStyle = 'rgba(167, 243, 208, 0.9)';
  ctx.font = '700 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(`PASSOLARGO  •  ${payload.athleteName}`, 134, 114);
  ctx.restore();

  // Degradê translúcido sutil na base (marca d'água do progresso)
  const bottomScrim = ctx.createLinearGradient(0, H - 360, 0, H);
  bottomScrim.addColorStop(0, 'rgba(2, 24, 18, 0)');
  bottomScrim.addColorStop(0.45, 'rgba(2, 24, 18, 0.58)');
  bottomScrim.addColorStop(1, 'rgba(2, 24, 18, 0.88)');
  ctx.fillStyle = bottomScrim;
  ctx.fillRect(0, H - 360, W, 360);

  // Faixa de progresso translúcida (glass/watermark) no rodapé
  const statsY = H - 258;
  drawRoundedRect(ctx, 48, statsY, W - 96, 174, 26);
  ctx.fillStyle = 'rgba(4, 47, 46, 0.56)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(167, 243, 208, 0.32)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Distância acumulada
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 8;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.font = '900 46px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `${payload.completedKm.toFixed(1)} / ${payload.totalKm.toLocaleString('pt-BR')} km`,
    80,
    statsY + 64
  );

  // Badge de porcentagem à direita
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(16, 185, 129, 0.9)';
  drawRoundedRect(ctx, W - 196, statsY + 24, 116, 48, 14);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 28px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${payload.pct}%`, W - 138, statsY + 58);
  ctx.textAlign = 'left';

  // Barra de progresso fina
  const barX = 80;
  const barY = statsY + 92;
  const barW = W - 160;
  drawRoundedRect(ctx, barX, barY, barW, 14, 7);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.fill();

  const fillW = Math.max(barW * (payload.pct / 100), payload.completedKm > 0 ? 24 : 0);
  if (fillW > 0) {
    drawRoundedRect(ctx, barX, barY, fillW, 14, 7);
    ctx.fillStyle = '#34D399';
    ctx.fill();
  }

  // Marco atual / próximo
  ctx.fillStyle = 'rgba(236, 253, 245, 0.92)';
  ctx.font = '700 24px system-ui, -apple-system, sans-serif';
  const milestoneText =
    payload.pct >= 100
      ? `Jornada concluída! Marco final: ${payload.currentCheckpointTitle}`
      : payload.nextCheckpointTitle
        ? `Marco atual: ${payload.currentCheckpointTitle} • Faltam ${payload.remainingToNextKm?.toLocaleString('pt-BR')} km para ${payload.nextCheckpointTitle}`
        : `Marco atual: ${payload.currentCheckpointTitle}`;
  ctx.fillText(milestoneText.slice(0, 68), 80, statsY + 144);
  ctx.restore();

  // Marca d'água discreta no rodapé
  ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
  ctx.font = '700 21px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('corredor-three.vercel.app  •  #PassoLargo  #TerraMedia', W / 2, H - 36);
  ctx.textAlign = 'left';

  const blob = await canvasToPngBlob(canvas);
  const text = `Estou na jornada "${payload.routeName}" no PassoLargo! Já percorri ${payload.completedKm.toFixed(1)} km de ${payload.totalKm.toLocaleString('pt-BR')} km (${payload.pct}%) na Terra-Média! 🏃‍♂️🗺️ #PassoLargo #TerraMedia`;
  return deliverShareFile(blob, `passolargo-terra-media-${payload.pct}pct.png`, payload.routeName, text);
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
  ctx.fillText('PASSOLARGO', 228, 162);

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
  ctx.fillText('corredor-three.vercel.app  •  #PassoLargo  #Corrida', W / 2, 1816);
  ctx.textAlign = 'left';

  const blob = await canvasToPngBlob(canvas);
  const text = `Treino concluído no PassoLargo: ${payload.title} — ${payload.distanceKm.toFixed(2)} km em ${payload.durationMinutes} min (pace ${payload.avgPace})! 🏃‍♂️🔥 #PassoLargo`;
  return deliverShareFile(blob, `passolargo-treino-${payload.distanceKm.toFixed(1)}km.png`, payload.title, text);
}

export interface ThirdPersonSharePayload {
  sceneImageUrl: string;
  backAvatarUrl: string;
  routeName: string;
  athleteName: string;
  guildName?: string;
  runTitle: string;
  runDistanceKm: number;
  runPace: string;
  totalJourneyKm: number;
  routeTotalKm: number;
  pct: number;
  currentCheckpointTitle: string;
  nextCheckpointTitle?: string;
  remainingToNextKm?: number;
}

/**
 * Gera e compartilha um card 1080x1920 em 3ª pessoa (personagem de costas
 * encarando a estrada 32-bit da Terra-Média) pronto para Stories / X / WhatsApp.
 */
export async function shareThirdPersonCard(
  payload: ThirdPersonSharePayload
): Promise<'shared' | 'downloaded'> {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas indisponível.');

  ctx.fillStyle = '#042F2E';
  ctx.fillRect(0, 0, W, H);

  // 1. Cenário 32-bit 9:16 em 3ª pessoa (full-bleed)
  const sceneImg = await loadImageSafe(payload.sceneImageUrl);
  if (sceneImg) {
    ctx.drawImage(sceneImg, 0, 0, W, H);
  }

  // 2. Personagem de costas posicionado na estrada em primeiro plano
  const backImg = await loadImageSafe(payload.backAvatarUrl);
  if (backImg) {
    const charSize = 420;
    const cx = (W - charSize) / 2;
    const cy = H - 760;
    // Sombra realista no chão da estrada
    ctx.save();
    ctx.fillStyle = 'rgba(10, 12, 10, 0.45)';
    ctx.beginPath();
    ctx.ellipse(W / 2, cy + charSize - 26, 118, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.drawImage(backImg, cx, cy, charSize, charSize);
  }

  // 3. Degradê superior sutil + marca d'água PassoLargo
  const topScrim = ctx.createLinearGradient(0, 0, 0, 290);
  topScrim.addColorStop(0, 'rgba(2, 24, 18, 0.78)');
  topScrim.addColorStop(0.65, 'rgba(2, 24, 18, 0.35)');
  topScrim.addColorStop(1, 'rgba(2, 24, 18, 0)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, W, 290);

  const elfImg = await loadImageSafe('/icons/elf-192.png');
  if (elfImg) {
    ctx.save();
    drawRoundedRect(ctx, 48, 48, 70, 70, 16);
    ctx.clip();
    ctx.drawImage(elfImg, 48, 48, 70, 70);
    ctx.restore();
  }

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 36px system-ui, -apple-system, sans-serif';
  ctx.fillText(payload.routeName, 134, 84);
  ctx.fillStyle = 'rgba(167, 243, 208, 0.92)';
  ctx.font = '700 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(`PASSOLARGO  •  ${payload.athleteName}`, 134, 116);
  ctx.restore();

  // 4. Degradê inferior + HUD translúcido da corrida + progresso
  const bottomScrim = ctx.createLinearGradient(0, H - 420, 0, H);
  bottomScrim.addColorStop(0, 'rgba(2, 24, 18, 0)');
  bottomScrim.addColorStop(0.4, 'rgba(2, 24, 18, 0.62)');
  bottomScrim.addColorStop(1, 'rgba(2, 24, 18, 0.92)');
  ctx.fillStyle = bottomScrim;
  ctx.fillRect(0, H - 420, W, 420);

  const cardY = H - 300;
  drawRoundedRect(ctx, 48, cardY, W - 96, 214, 28);
  ctx.fillStyle = 'rgba(4, 47, 46, 0.62)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(167, 243, 208, 0.34)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#6EE7B7';
  ctx.font = '800 26px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `+${payload.runDistanceKm.toFixed(2)} km nesta atividade  •  ${payload.runPace}`,
    80,
    cardY + 52
  );

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 44px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `${payload.totalJourneyKm.toFixed(1)} / ${payload.routeTotalKm.toLocaleString('pt-BR')} km`,
    80,
    cardY + 112
  );

  // Porcentagem
  ctx.fillStyle = '#10B981';
  drawRoundedRect(ctx, W - 196, cardY + 72, 116, 48, 14);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 28px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${payload.pct}%`, W - 138, cardY + 106);
  ctx.textAlign = 'left';

  // Barra
  const barX = 80;
  const barY = cardY + 138;
  const barW = W - 160;
  drawRoundedRect(ctx, barX, barY, barW, 14, 7);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fill();
  const fillW = Math.max(barW * (payload.pct / 100), payload.totalJourneyKm > 0 ? 24 : 0);
  if (fillW > 0) {
    drawRoundedRect(ctx, barX, barY, fillW, 14, 7);
    ctx.fillStyle = '#34D399';
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(236, 253, 245, 0.94)';
  ctx.font = '700 24px system-ui, -apple-system, sans-serif';
  const locText =
    payload.pct >= 100
      ? `Destino alcançado: ${payload.currentCheckpointTitle}!`
      : payload.nextCheckpointTitle
        ? `Rumo a ${payload.nextCheckpointTitle} • Faltam ${payload.remainingToNextKm?.toLocaleString('pt-BR')} km`
        : `Marco atual: ${payload.currentCheckpointTitle}`;
  ctx.fillText(locText.slice(0, 62), 80, cardY + 188);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.font = '700 21px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('corredor-three.vercel.app  •  #PassoLargo  #TerraMedia', W / 2, H - 36);
  ctx.textAlign = 'left';

  const blob = await canvasToPngBlob(canvas);
  const text = `Mais +${payload.runDistanceKm.toFixed(2)} km pela Terra-Média no PassoLargo! Agora estou em ${payload.totalJourneyKm.toFixed(1)} km na rota "${payload.routeName}"! 🏃‍♂️🗺️ #PassoLargo #TerraMedia`;
  return deliverShareFile(
    blob,
    `passolargo-estrada-${payload.totalJourneyKm.toFixed(1)}km.png`,
    payload.routeName,
    text
  );
}

export interface SideRunnerSharePayload {
  sceneImageUrl: string;
  sideAvatarUrl: string;
  routeName: string;
  athleteName: string;
  guildName?: string;
  runTitle: string;
  dateLabel: string;
  sportLabel?: string;
  runDistanceKm: number;
  durationMinutes: number;
  runPace: string;
  elevationGainM?: number;
  avgHeartRate?: number;
  rpe?: number;
  totalJourneyKm: number;
  routeTotalKm: number;
  pct: number;
}

function formatDurationShare(minutes: number): string {
  const m = Math.round(minutes);
  if (m <= 0) return '--';
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return h > 0 ? `${h}h ${rem}m` : `${rem} min`;
}

/**
 * Gera e compartilha um card 1080x1920 personalizado com o personagem
 * correndo de lado em alta definição e os dados da atividade flutuando na tela.
 */
export async function shareSideRunnerCard(
  payload: SideRunnerSharePayload
): Promise<'shared' | 'downloaded'> {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas indisponível.');

  // 1. Cenário 32-bit de fundo + vinheta dramática
  ctx.fillStyle = '#04231C';
  ctx.fillRect(0, 0, W, H);
  const sceneImg = await loadImageSafe(payload.sceneImageUrl);
  if (sceneImg) {
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.drawImage(sceneImg, 0, 0, W, H);
    ctx.restore();
  }

  // Degradê cinematográfico para destacar o corredor e os dados flutuantes
  const overlay = ctx.createLinearGradient(0, 0, 0, H);
  overlay.addColorStop(0, 'rgba(3, 24, 19, 0.84)');
  overlay.addColorStop(0.32, 'rgba(3, 24, 19, 0.34)');
  overlay.addColorStop(0.62, 'rgba(3, 24, 19, 0.25)');
  overlay.addColorStop(0.84, 'rgba(3, 24, 19, 0.72)');
  overlay.addColorStop(1, 'rgba(2, 18, 14, 0.96)');
  ctx.fillStyle = overlay;
  ctx.fillRect(0, 0, W, H);

  // 2. Cabeçalho PassoLargo + título da atividade
  const elfImg = await loadImageSafe('/icons/elf-192.png');
  if (elfImg) {
    ctx.save();
    drawRoundedRect(ctx, 56, 58, 72, 72, 18);
    ctx.clip();
    ctx.drawImage(elfImg, 56, 58, 72, 72);
    ctx.restore();
  }

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#6EE7B7';
  ctx.font = '800 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `PASSOLARGO  •  ${(payload.sportLabel || 'CORRIDA').toUpperCase()}`,
    148,
    88
  );
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 34px system-ui, -apple-system, sans-serif';
  ctx.fillText(payload.athleteName, 148, 126);

  if (payload.guildName && payload.guildName.trim()) {
    const nameWidth = ctx.measureText(payload.athleteName).width;
    const guildText = `⚔️ ${payload.guildName.trim()}`;
    ctx.font = '800 22px system-ui, -apple-system, sans-serif';
    const pillPadX = 16;
    const pillW = Math.min(460, ctx.measureText(guildText).width + pillPadX * 2);
    const pillX = 148 + nameWidth + 18;
    const pillY = 96;
    const pillH = 38;

    ctx.save();
    ctx.shadowBlur = 0;
    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 19);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#FDE68A';
    ctx.fillText(guildText.slice(0, 32), pillX + pillPadX, pillY + 26);
    ctx.restore();
  }

  // Título da atividade
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 50px system-ui, -apple-system, sans-serif';
  ctx.fillText(payload.runTitle.slice(0, 32), 56, 214);
  ctx.fillStyle = 'rgba(209, 250, 229, 0.88)';
  ctx.font = '700 26px system-ui, -apple-system, sans-serif';
  ctx.fillText(`${payload.dateLabel}  •  ${payload.routeName}`, 56, 256);
  ctx.restore();

  // 3. Helper para desenhar cards flutuantes translúcidos ao redor do corredor
  const drawFloatingStat = (
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    value: string,
    accent: string
  ) => {
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    drawRoundedRect(ctx, x, y, w, h, 28);
    ctx.fillStyle = 'rgba(6, 38, 30, 0.72)';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Ponto luminoso de destaque
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(x + 34, y + 40, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(209, 250, 229, 0.85)';
    ctx.font = '800 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(label, x + 54, y + 48);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 54px system-ui, -apple-system, sans-serif';
    ctx.fillText(value, x + 32, y + 118);
    ctx.restore();
  };

  // Cards flutuantes superiores (espalhados com leve desnível dinâmico)
  drawFloatingStat(
    56,
    330,
    460,
    152,
    'DISTÂNCIA',
    `${payload.runDistanceKm.toFixed(2)} km`,
    '#34D399'
  );
  drawFloatingStat(
    564,
    390,
    460,
    152,
    'PACE MÉDIO',
    payload.runPace.replace(' /km', '') + ' /km',
    '#FBBF24'
  );

  // Cards flutuantes intermediários
  drawFloatingStat(
    56,
    535,
    430,
    146,
    'TEMPO',
    formatDurationShare(payload.durationMinutes),
    '#60A5FA'
  );

  if (payload.elevationGainM && payload.elevationGainM > 0) {
    drawFloatingStat(
      594,
      595,
      430,
      146,
      'ELEVAÇÃO (D+)',
      `+${payload.elevationGainM} m`,
      '#34D399'
    );
  } else if (payload.avgHeartRate && payload.avgHeartRate > 0) {
    drawFloatingStat(
      594,
      595,
      430,
      146,
      'FC MÉDIA',
      `${payload.avgHeartRate} bpm`,
      '#FB7185'
    );
  } else if (payload.rpe !== undefined) {
    drawFloatingStat(
      594,
      595,
      430,
      146,
      'ESFORÇO (RPE)',
      `${payload.rpe} / 10`,
      '#A78BFA'
    );
  }

  // 4. Linhas de velocidade e poeira atrás do personagem correndo para a direita sobre a estrada lateral
  const charSize = 580;
  const charX = Math.round((W - charSize) / 2) + 20;
  const charY = H - 835;

  ctx.save();
  // Brilho suave atrás do corredor
  const halo = ctx.createRadialGradient(
    W / 2,
    charY + charSize * 0.52,
    40,
    W / 2,
    charY + charSize * 0.52,
    340
  );
  halo.addColorStop(0, 'rgba(52, 211, 153, 0.28)');
  halo.addColorStop(0.6, 'rgba(251, 191, 36, 0.10)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, charY - 80, W, charSize + 180);

  // Linhas de movimento cinematográficas à esquerda do corredor
  const streaks = [
    { x: 68, y: charY + 185, len: 210, w: 6, alpha: 0.42 },
    { x: 40, y: charY + 265, len: 270, w: 8, alpha: 0.55 },
    { x: 96, y: charY + 345, len: 190, w: 5, alpha: 0.36 },
    { x: 52, y: charY + 425, len: 240, w: 7, alpha: 0.48 },
  ];
  for (const s of streaks) {
    const sg = ctx.createLinearGradient(s.x, s.y, s.x + s.len, s.y);
    sg.addColorStop(0, 'rgba(167, 243, 208, 0)');
    sg.addColorStop(1, `rgba(167, 243, 208, ${s.alpha})`);
    ctx.strokeStyle = sg;
    ctx.lineWidth = s.w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x + s.len, s.y);
    ctx.stroke();
  }

  // Sombra elíptica no piso
  ctx.fillStyle = 'rgba(4, 10, 8, 0.52)';
  ctx.beginPath();
  ctx.ellipse(W / 2 + 12, charY + charSize - 36, 210, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Sprite ultra-detalhado do personagem correndo de lado
  const sideImg = await loadImageSafe(payload.sideAvatarUrl);
  if (sideImg) {
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 12;
    ctx.drawImage(sideImg, charX, charY, charSize, charSize);
    ctx.restore();
  }

  // 5. Faixa inferior com progresso na Terra-Média
  const footY = H - 236;
  drawRoundedRect(ctx, 56, footY, W - 112, 136, 26);
  ctx.fillStyle = 'rgba(4, 47, 46, 0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(167, 243, 208, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#A7F3D0';
  ctx.font = '800 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(`JORNADA NA TERRA-MÉDIA  •  ${payload.routeName.toUpperCase()}`, 88, footY + 46);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 36px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `${payload.totalJourneyKm.toFixed(1)} / ${payload.routeTotalKm.toLocaleString('pt-BR')} km`,
    88,
    footY + 96
  );

  ctx.fillStyle = '#10B981';
  drawRoundedRect(ctx, W - 200, footY + 56, 112, 46, 14);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 26px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${payload.pct}%`, W - 144, footY + 89);

  // Marca d'água final
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  ctx.fillText('corredor-three.vercel.app  •  #PassoLargo  #TerraMedia', W / 2, H - 42);
  ctx.textAlign = 'left';

  const blob = await canvasToPngBlob(canvas);
  const text = `Acabei de correr ${payload.runDistanceKm.toFixed(2)} km (${payload.runPace}) pela Terra-Média no PassoLargo! 🏃‍♂️⚔️ #PassoLargo #TerraMedia`;
  return deliverShareFile(
    blob,
    `passolargo-corredor-${payload.runDistanceKm.toFixed(2)}km.png`,
    payload.runTitle,
    text
  );
}
