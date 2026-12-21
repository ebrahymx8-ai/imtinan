'use client';

import React from 'react';
import type { HabitIconKey } from './imtinan-logic';

export const ICON_META: Record<HabitIconKey, { label: string }> = {
  study: { label: 'المذاكرة' },
  coffee: { label: 'القهوة' },
  water: { label: 'الماء' },
  sleep: { label: 'النوم' },
  sparkles: { label: 'إشراقة' },
  heart: { label: 'عناية' },
  flower: { label: 'زهرة' },
  fitness: { label: 'نشاط' }
};

export const ICON_KEYS: HabitIconKey[] = [
  'study',
  'coffee',
  'water',
  'sleep',
  'sparkles',
  'heart',
  'flower',
  'fitness'
];

export function HabitIcon({ icon, size = 24 }: { icon: string; size?: number }) {
  const props = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true
  };

  switch (icon) {
    case 'study':
      return (
        <svg {...props}>
          <path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H11v16H4.5A2.5 2.5 0 0 0 2 21.5V5.5z" />
          <path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H13v16h6.5a2.5 2.5 0 0 1 2.5 2.5V5.5z" />
          <path d="M6.5 7.5h2M6.5 11h2M15.5 7.5h2" />
        </svg>
      );
    case 'coffee':
      return (
        <svg {...props}>
          <path d="M17 8h1.5a3.5 3.5 0 0 1 0 7H17" />
          <path d="M4 8h13v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8z" />
          <path d="M8 2.5c0 1.3 1 1.8 1 3M12 2.5c0 1.3 1 1.8 1 3" />
        </svg>
      );
    case 'water':
      return (
        <svg {...props}>
          <path d="M12 2.5s6.5 7.2 6.5 12a6.5 6.5 0 1 1-13 0c0-4.8 6.5-12 6.5-12z" />
          <path d="M9.5 15.5a3 3 0 0 0 2.5 2.5" />
        </svg>
      );
    case 'sleep':
      return (
        <svg {...props}>
          <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" />
          <path d="M16 4v3M14.5 5.5h3M19 8v2M18 9h2" />
        </svg>
      );
    case 'heart':
      return (
        <svg {...props}>
          <path d="M12 20.5s-8-5.1-8-11a4.7 4.7 0 0 1 8-3.3 4.7 4.7 0 0 1 8 3.3c0 5.9-8 11-8 11z" />
        </svg>
      );
    case 'flower':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="2.5" />
          <path d="M12 9.5a3 3 0 1 0-3-3c0 1.7 1.3 3 3 3zM14.5 12a3 3 0 1 0 3-3c-1.7 0-3 1.3-3 3zM12 14.5a3 3 0 1 0 3 3c0-1.7-1.3-3-3-3zM9.5 12a3 3 0 1 0-3 3c1.7 0 3-1.3 3-3z" />
        </svg>
      );
    case 'fitness':
      return (
        <svg {...props}>
          <path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11" />
        </svg>
      );
    case 'sparkles':
    default:
      return (
        <svg {...props}>
          <path d="M12 3l1.8 4.6L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.9L12 3z" />
          <path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z" />
        </svg>
      );
  }
}
