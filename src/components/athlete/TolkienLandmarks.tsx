'use client';

import React from 'react';
import { TolkienLandmarkId } from '@/lib/journeyData';

interface TolkienLandmarkProps {
  landmark: TolkienLandmarkId;
  x: number;
  y: number;
  scale?: number;
  unlocked?: boolean;
}

/**
 * Sprites PNG em Pixel Art 32 bits com fundo transparente para todos os
 * 17 marcos da Terra-Média (/public/maps/landmarks/<landmark>.png).
 */
export function TolkienLandmark({
  landmark,
  x,
  y,
  scale = 1,
  unlocked = false,
}: TolkienLandmarkProps) {
  const spriteSize = 52;
  const half = spriteSize / 2;

  return (
    <g
      transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${scale})`}
      pointerEvents="none"
    >
      {/* Aura sutil esmeralda quando o marco já foi alcançado */}
      {unlocked && (
        <ellipse
          cx="0"
          cy="4"
          rx="22"
          ry="16"
          fill="#10B981"
          opacity="0.28"
        />
      )}

      {/* Sombra de contato no terreno 32 bits */}
      <ellipse cx="0" cy={half - 4} rx="18" ry="4.5" fill="#0C0A09" opacity="0.42" />

      {/* Sprite 32-bit transparente de alta definição */}
      <image
        href={`/maps/landmarks/${landmark}.png`}
        x={-half}
        y={-half}
        width={spriteSize}
        height={spriteSize}
        preserveAspectRatio="xMidYMid meet"
        style={{ imageRendering: 'pixelated' }}
      />
    </g>
  );
}
