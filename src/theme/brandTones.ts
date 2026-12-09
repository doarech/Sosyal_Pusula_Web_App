import type { BrandToneKey } from '../types/models';

export interface BrandToneConfig {
  key: BrandToneKey;
  displayName: string;
  subtitle: string;
  logoUrl: string;
  previewSurface: string;
  previewAccent: string;
}

export const BRAND_TONES: BrandToneConfig[] = [
  {
    key: 'olive',
    displayName: 'Zeytin Yeşili',
    subtitle: 'Varsayılan · Doğal denge',
    logoUrl: '/logos/olive.png',
    previewSurface: '#2D3622',
    previewAccent: '#D9DEC8',
  },
  {
    key: 'bronze',
    displayName: 'Bronz & Altın',
    subtitle: 'Sıcak toprak tonları',
    logoUrl: '/logos/bronze.png',
    previewSurface: '#4A3321',
    previewAccent: '#E7C793',
  },
  {
    key: 'obsidian',
    displayName: 'Siyah & Metal',
    subtitle: 'Sade monokrom odak',
    logoUrl: '/logos/obsidian.png',
    previewSurface: '#222426',
    previewAccent: '#B4B8BF',
  },
  {
    key: 'navy',
    displayName: 'Lacivert & Mavi',
    subtitle: 'Ferah gökyüzü tonları',
    logoUrl: '/logos/navy.png',
    previewSurface: '#162D3D',
    previewAccent: '#9ACCF3',
  },
];

export function getBrandTone(key: string | null | undefined): BrandToneConfig {
  return BRAND_TONES.find((t) => t.key === key) ?? BRAND_TONES[0];
}

export const SCORE_LOW = '#1B8A6B';
export const SCORE_MEDIUM = '#D1861E';
export const SCORE_HIGH = '#D9642A';
export const SCORE_SEVERE = '#C93B4E';
export const SCREEN_TIME_COLOR = '#5369B8';

export function getScoreColor(score: number): string {
  if (score >= 76) return SCORE_SEVERE;
  if (score >= 51) return SCORE_HIGH;
  if (score >= 26) return SCORE_MEDIUM;
  return SCORE_LOW;
}

export function getCategoryTagColors(category: string): { bg: string; text: string } {
  const lower = category.toLocaleLowerCase('tr-TR');
  if (lower.includes('sosyal')) {
    return { bg: '#D1F4E5', text: '#005B3F' };
  }
  if (lower.includes('detoks') || lower.includes('ekran')) {
    return { bg: '#FFE4E6', text: '#9F1239' };
  }
  if (lower.includes('aktivite')) {
    return { bg: '#FEF3C7', text: '#92400E' };
  }
  return { bg: '#E0E7FF', text: '#3730A3' };
}
