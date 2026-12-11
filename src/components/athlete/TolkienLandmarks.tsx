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
 * Ilustrações SVG minimalistas estilo gravura/pergaminho de Tolkien
 * para cada marco da Terra-Média.
 */
export function TolkienLandmark({
  landmark,
  x,
  y,
  scale = 1,
  unlocked = false,
}: TolkienLandmarkProps) {
  const ink = '#4A3B28';
  const stone = '#78716C';
  const stoneLight = '#A8A29E';
  const accent = unlocked ? '#059669' : '#7C6848';

  return (
    <g
      transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${scale})`}
      opacity={unlocked ? 0.96 : 0.84}
      pointerEvents="none"
    >
      {/* Sombra sutil no pergaminho */}
      <ellipse cx="0" cy="11" rx="16" ry="3.2" fill="#8B7355" opacity="0.2" />

      {landmark === 'hobbit_door' && (
        <g>
          {/* Colina gramada de Bolsão */}
          <path d="M -17 10 Q -15 -7 0 -9 Q 15 -7 17 10 Z" fill="#10B981" opacity="0.32" />
          <path
            d="M -17 10 Q -15 -7 0 -9 Q 15 -7 17 10"
            fill="none"
            stroke="#047857"
            strokeWidth="1.4"
          />
          {/* Chaminé + fumacinha */}
          <rect x="6" y="-12" width="3" height="6" rx="0.6" fill={ink} />
          <path
            d="M 8 -14 Q 10 -17 7 -19"
            fill="none"
            stroke={stoneLight}
            strokeWidth="1.1"
            strokeLinecap="round"
          />
          {/* Porta redonda Hobbit */}
          <circle cx="0" cy="2" r="7.5" fill="#059669" stroke={ink} strokeWidth="1.4" />
          <line x1="-6.5" y1="2" x2="6.5" y2="2" stroke="#064E3B" strokeWidth="0.7" opacity="0.5" />
          <line x1="0" y1="-5" x2="0" y2="9" stroke="#064E3B" strokeWidth="0.7" opacity="0.5" />
          {/* Maçaneta dourada no centro */}
          <circle cx="0" cy="2" r="1.4" fill="#FBBF24" />
        </g>
      )}

      {landmark === 'bree_inn' && (
        <g>
          {/* Telhado da estalagem Pônei Saltitante */}
          <polygon points="-13,1 0,-11 13,1" fill="#92400E" opacity="0.82" stroke={ink} strokeWidth="1.2" />
          <rect x="-10" y="1" width="20" height="9" fill="#FEF3C7" stroke={ink} strokeWidth="1.2" />
          {/* Janelas iluminadas */}
          <rect x="-7" y="3.5" width="4" height="3.5" rx="0.5" fill="#F59E0B" />
          <rect x="3" y="3.5" width="4" height="3.5" rx="0.5" fill="#F59E0B" />
          {/* Poste + placa pendurada */}
          <line x1="12" y1="-2" x2="12" y2="10" stroke={ink} strokeWidth="1.2" />
          <line x1="12" y1="-1" x2="17" y2="-1" stroke={ink} strokeWidth="1.1" />
          <rect x="13.5" y="0" width="4.5" height="3.5" rx="0.5" fill="#D97706" stroke={ink} strokeWidth="0.7" />
        </g>
      )}

      {landmark === 'weathertop' && (
        <g>
          {/* Monte Amon Sûl */}
          <path d="M -17 10 L -11 -1 L 11 -1 L 17 10 Z" fill={stoneLight} opacity="0.45" />
          {/* Ruínas da torre de vigia */}
          <path
            d="M -10 -1 L -10 -11 L -6 -8 L -6 -1 M -2 -1 L -2 -14 L 2 -11 L 2 -1 M 6 -1 L 6 -9 L 10 -6 L 10 -1"
            fill={stone}
            stroke={ink}
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <line x1="-12" y1="-1" x2="12" y2="-1" stroke={ink} strokeWidth="1.3" />
        </g>
      )}

      {landmark === 'three_trolls' && (
        <g>
          {/* Os 3 Trolls Petrificados (Tom, Bert e William) */}
          {/* Troll 1 (esquerda, mais baixo) */}
          <ellipse cx="-10" cy="4" rx="4.2" ry="5.5" fill={stone} stroke={ink} strokeWidth="1" />
          <circle cx="-10" cy="-3.2" r="2.7" fill={stone} stroke={ink} strokeWidth="1" />
          {/* Troll 2 (centro, o maior) */}
          <ellipse cx="0" cy="2" rx="5.2" ry="7.2" fill="#57534E" stroke={ink} strokeWidth="1.1" />
          <circle cx="0" cy="-7" r="3.2" fill="#57534E" stroke={ink} strokeWidth="1.1" />
          {/* Clava apoiada */}
          <line x1="4.5" y1="-2" x2="6.5" y2="9" stroke={ink} strokeWidth="1.4" strokeLinecap="round" />
          {/* Troll 3 (direita, curvado) */}
          <ellipse cx="10.5" cy="4.2" rx="4.3" ry="5.4" fill={stoneLight} stroke={ink} strokeWidth="1" />
          <circle cx="10.5" cy="-3" r="2.6" fill={stoneLight} stroke={ink} strokeWidth="1" />
          {/* Fogueira apagada de pedras */}
          <circle cx="0" cy="10" r="1.4" fill="#EA580C" opacity="0.7" />
        </g>
      )}

      {landmark === 'rivendell' && (
        <g>
          {/* Arcos élficos esguios + cachoeira */}
          <path d="M -13 10 L -13 -3 Q -7 -12 0 -3 Q 7 -12 13 -3 L 13 10" fill="#FEFCE8" stroke={ink} strokeWidth="1.2" />
          <path d="M -7 10 L -7 2 Q -3.5 -3 0 2 L 0 10" fill="none" stroke={accent} strokeWidth="1.1" />
          <path d="M 0 10 L 0 2 Q 3.5 -3 7 2 L 7 10" fill="none" stroke={accent} strokeWidth="1.1" />
          {/* Pináculo central élfico */}
          <path d="M 0 -14 L -3 -5 L 3 -5 Z" fill={accent} />
          {/* Fios d'água da cachoeira ao lado */}
          <line x1="-16" y1="-6" x2="-16" y2="10" stroke="#38BDF8" strokeWidth="1.4" strokeDasharray="3 1.5" />
          <line x1="16" y1="-6" x2="16" y2="10" stroke="#38BDF8" strokeWidth="1.4" strokeDasharray="3 1.5" />
        </g>
      )}

      {landmark === 'moria_gates' && (
        <g>
          {/* Penhasco com as Portas de Durin */}
          <path d="M -15 10 L -13 -10 L 0 -14 L 13 -10 L 15 10 Z" fill="#44403C" stroke={ink} strokeWidth="1.2" />
          {/* Arco gravado em mithril */}
          <path
            d="M -7.5 10 L -7.5 0 A 7.5 7.5 0 0 1 7.5 0 L 7.5 10"
            fill="#1C1917"
            stroke="#E2E8F0"
            strokeWidth="1.2"
          />
          <line x1="0" y1="-7.5" x2="0" y2="10" stroke="#E2E8F0" strokeWidth="0.7" opacity="0.6" />
          {/* Estrela de Fëanor / Lua crescente */}
          <circle cx="0" cy="-2" r="2" fill="none" stroke="#93C5FD" strokeWidth="1" />
          <circle cx="0" cy="-2" r="0.7" fill="#FFFFFF" />
        </g>
      )}

      {landmark === 'lothlorien' && (
        <g>
          {/* Árvore Mallorn dourada */}
          <path d="M -2.2 10 L -1.5 -2 L 1.5 -2 L 2.2 10 Z" fill="#94A3B8" stroke={ink} strokeWidth="0.9" />
          <circle cx="0" cy="-7" r="7.5" fill="#FBBF24" opacity="0.88" stroke="#B45309" strokeWidth="1" />
          <circle cx="-6.5" cy="-3" r="5" fill="#F59E0B" opacity="0.82" stroke="#B45309" strokeWidth="0.9" />
          <circle cx="6.5" cy="-3" r="5" fill="#F59E0B" opacity="0.82" stroke="#B45309" strokeWidth="0.9" />
          {/* Plataforma Talan élfica */}
          <line x1="-6" y1="0" x2="6" y2="0" stroke={ink} strokeWidth="1.4" />
        </g>
      )}

      {landmark === 'argonath' && (
        <g>
          {/* Os Argonath — Duas estátuas gigantes de reis flanqueando o Rio Anduin */}
          {/* Faixa azul do rio no meio */}
          <path d="M -3.5 -10 L -5 11 L 5 11 L 3.5 -10 Z" fill="#60A5FA" opacity="0.55" />
          {/* Rei da Esquerda (Isildur) */}
          <path
            d="M -15 11 L -14 -5 L -11 -11 L -8 -11 L -6.5 -5 L -6 11 Z"
            fill={stone}
            stroke={ink}
            strokeWidth="1.1"
          />
          <circle cx="-9.5" cy="-13.5" r="2.6" fill={stone} stroke={ink} strokeWidth="1" />
          {/* Braço erguido em sinal de alerta */}
          <line x1="-6.5" y1="-6" x2="-3.5" y2="-11" stroke={ink} strokeWidth="1.6" strokeLinecap="round" />
          {/* Rei da Direita (Anárion) */}
          <path
            d="M 6 11 L 6.5 -5 L 8 -11 L 11 -11 L 14 -5 L 15 11 Z"
            fill={stone}
            stroke={ink}
            strokeWidth="1.1"
          />
          <circle cx="9.5" cy="-13.5" r="2.6" fill={stone} stroke={ink} strokeWidth="1" />
          {/* Braço erguido */}
          <line x1="6.5" y1="-6" x2="3.5" y2="-11" stroke={ink} strokeWidth="1.6" strokeLinecap="round" />
        </g>
      )}

      {landmark === 'fangorn' && (
        <g>
          {/* Silhueta de um Ent (Barbárvore) */}
          <path
            d="M -5 10 L -3 2 L -4 -6 L 4 -6 L 3 2 L 5 10 M -1 10 L -1 3 M 1 10 L 1 3"
            fill="#5C4033"
            stroke={ink}
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          {/* Galhos / braços */}
          <path d="M -4 -3 L -11 -8 M 4 -3 L 11 -8" stroke="#5C4033" strokeWidth="1.6" strokeLinecap="round" />
          {/* Copa folhosa */}
          <circle cx="0" cy="-10" r="6" fill="#047857" opacity="0.88" />
          <circle cx="-9" cy="-9" r="3.5" fill="#059669" opacity="0.85" />
          <circle cx="9" cy="-9" r="3.5" fill="#059669" opacity="0.85" />
          {/* Olhos sábios */}
          <circle cx="-1.5" cy="-3.5" r="0.8" fill="#FDE68A" />
          <circle cx="1.5" cy="-3.5" r="0.8" fill="#FDE68A" />
        </g>
      )}

      {landmark === 'helms_deep' && (
        <g>
          {/* Muralha Curva do Abismo de Helm + Torre de Trombeta */}
          <path d="M -16 10 Q 0 5 16 10 L 16 2 Q 0 -2 -16 2 Z" fill={stone} stroke={ink} strokeWidth="1.1" />
          {/* Ameias */}
          <path d="M -13 2 L -13 0 L -9 0 L -9 2 M -4 1 L -4 -1 L 0 -1 L 0 1 M 5 1 L 5 -1 L 9 -1 L 9 1" fill="none" stroke={ink} strokeWidth="1.1" />
          {/* Torre principal (Hornburg) */}
          <rect x="6" y="-12" width="6.5" height="14" fill="#57534E" stroke={ink} strokeWidth="1.1" />
          <polygon points="5,-12 9.25,-17 13.5,-12" fill={ink} />
        </g>
      )}

      {landmark === 'minas_tirith' && (
        <g>
          {/* Cidade Branca em 7 níveis escalonados */}
          <rect x="-15" y="6" width="30" height="4" fill="#FFFFFF" stroke={ink} strokeWidth="1" />
          <rect x="-12" y="2" width="24" height="4" fill="#F8FAFC" stroke={ink} strokeWidth="1" />
          <rect x="-9" y="-2" width="18" height="4" fill="#FFFFFF" stroke={ink} strokeWidth="1" />
          <rect x="-6" y="-6" width="12" height="4" fill="#F8FAFC" stroke={ink} strokeWidth="1" />
          {/* Esporão de pedra central */}
          <polygon points="-1.5,10 0,-7 1.5,10" fill={stoneLight} />
          {/* Torre Branca de Ecthelion */}
          <rect x="-2" y="-15" width="4" height="9" fill="#FFFFFF" stroke={ink} strokeWidth="1" />
          <polygon points="-2.5,-15 0,-19 2.5,-15" fill="#FBBF24" />
        </g>
      )}

      {landmark === 'osgiliath' && (
        <g>
          {/* Ponte em ruínas sobre o Rio Anduin */}
          <path d="M -16 10 L -16 1 Q -11 -4 -6 1 L -6 10" fill={stoneLight} stroke={ink} strokeWidth="1.1" />
          <path d="M 4 10 L 4 1 Q 10 -4 16 1 L 16 10" fill={stoneLight} stroke={ink} strokeWidth="1.1" />
          {/* Arco quebrado no centro */}
          <line x1="-16" y1="0" x2="-4" y2="0" stroke={ink} strokeWidth="1.5" />
          <line x1="3" y1="0" x2="16" y2="0" stroke={ink} strokeWidth="1.5" />
          {/* Água passando por baixo */}
          <path d="M -15 9 Q 0 11 15 9" fill="none" stroke="#38BDF8" strokeWidth="1.6" />
        </g>
      )}

      {landmark === 'minas_morgul' && (
        <g>
          {/* Aura fantasmagórica esverdeada */}
          <circle cx="0" cy="-3" r="12" fill="#34D399" opacity="0.22" />
          {/* Torre pontiaguda de Minas Morgul */}
          <polygon points="-9,10 -5,-7 0,-17 5,-7 9,10" fill="#1E293B" stroke="#10B981" strokeWidth="1.1" />
          <polygon points="-13,10 -10,-2 -7,10" fill="#334155" stroke={ink} strokeWidth="0.9" />
          <polygon points="7,10 10,-2 13,10" fill="#334155" stroke={ink} strokeWidth="0.9" />
          {/* Janela verde-pálida */}
          <circle cx="0" cy="-6" r="1.6" fill="#6EE7B7" />
        </g>
      )}

      {landmark === 'cirith_ungol' && (
        <g>
          {/* Torre de Cirith Ungol */}
          <rect x="-11" y="-8" width="9" height="18" fill="#44403C" stroke={ink} strokeWidth="1.1" />
          <polygon points="-12,-8 -9.5,-13 -7,-8 -4.5,-13 -2,-8" fill="#292524" />
          {/* Teia minimalista da Laracna ao lado */}
          <g stroke={ink} strokeWidth="0.8" opacity="0.7">
            <line x1="0" y1="2" x2="13" y2="-6" />
            <line x1="0" y1="2" x2="14" y2="2" />
            <line x1="0" y1="2" x2="12" y2="9" />
            <path d="M 5 -1 Q 6 2 5 5" fill="none" />
            <path d="M 9 -3.5 Q 10.5 2 9 7" fill="none" />
          </g>
        </g>
      )}

      {landmark === 'gorgoroth' && (
        <g>
          {/* Torre Negra de Barad-dûr + Olho de Sauron */}
          <polygon points="-8,10 -4,-6 -2,-10 -2,-15 -5,-10 -1,-4 1,-4 5,-10 2,-15 2,-10 4,-6 8,10" fill="#1C1917" stroke={ink} strokeWidth="0.9" />
          {/* Olho Flamejante entre os chifres da torre */}
          <ellipse cx="0" cy="-12.5" rx="4.2" ry="2.2" fill="#F97316" />
          <ellipse cx="0" cy="-12.5" rx="1" ry="2" fill="#1C1917" />
        </g>
      )}

      {landmark === 'dead_marshes' && (
        <g>
          {/* Águas rasas do pântano */}
          <ellipse cx="0" cy="7" rx="15" ry="4" fill="#64748B" opacity="0.35" />
          {/* Juncos */}
          <path d="M -9 8 L -11 -2 M -6 8 L -5 -1 M 8 8 L 10 -3 M 5 8 L 4 0" stroke="#4D7C0F" strokeWidth="1.2" strokeLinecap="round" />
          {/* Luzes fantasmagóricas (velas do pântano) */}
          <circle cx="-4" cy="2" r="1.8" fill="#5EEAD4" opacity="0.9" />
          <circle cx="2" cy="-2" r="2.1" fill="#FDE047" opacity="0.9" />
          <circle cx="8" cy="3" r="1.6" fill="#5EEAD4" opacity="0.9" />
        </g>
      )}

      {landmark === 'mount_doom' && (
        <g>
          {/* Vulcão Orodruin */}
          <polygon points="-16,10 -5,-9 5,-9 16,10" fill="#44403C" stroke={ink} strokeWidth="1.2" />
          {/* Fenda de lava */}
          <path d="M -2 -9 L 1 -1 L -2 5 L 2 9" fill="none" stroke="#F97316" strokeWidth="1.6" strokeLinecap="round" />
          {/* Fumaça e brilho na cratera */}
          <ellipse cx="0" cy="-9" rx="5" ry="1.8" fill="#EA580C" />
          <path d="M -2 -12 Q -5 -16 0 -18 Q 6 -16 3 -12" fill="none" stroke="#78716C" strokeWidth="1.4" opacity="0.7" />
        </g>
      )}
    </g>
  );
}
