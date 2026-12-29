// Тема 1.1.1: Пресеты качества графики (Авто / Низкое / Среднее / Высокое)

const STORAGE_KEY = 'tormoz52_quality_mode';

export const QUALITY_PRESETS = {
  low: {
    id: 'low',
    label: 'Низкое',
    maxDpr: 1.0,
    shadows: false,
    shadowMapSize: 512,
    dustCount: 0,
    fogDensity: 0.072,
    volumetricCone: false,
    textureSize: 256,
  },
  medium: {
    id: 'medium',
    label: 'Среднее',
    maxDpr: 1.25,
    shadows: false,
    shadowMapSize: 512,
    dustCount: 25,
    fogDensity: 0.058,
    volumetricCone: true,
    textureSize: 512,
  },
  high: {
    id: 'high',
    label: 'Высокое',
    maxDpr: 1.5,
    shadows: true,
    shadowMapSize: 2048,
    dustCount: 110,
    fogDensity: 0.05,
    volumetricCone: true,
    textureSize: 512,
  },
};

export function detectAutoPreset() {
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 4;
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  if (memory <= 2 || cores <= 2) return 'low';
  if (isMobile) return 'medium';
  if (!isMobile && memory >= 6 && cores >= 6) return 'high';
  return 'medium';
}

export function loadSavedQualityMode() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && (saved === 'auto' || QUALITY_PRESETS[saved])) {
      return saved;
    }
  } catch {
    // localStorage может быть недоступен в приватном режиме
  }
  return 'auto';
}

export function saveQualityMode(mode) {
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // игнорируем
  }
}

export function resolveQualityPreset(mode) {
  const resolvedId = mode === 'auto' ? detectAutoPreset() : mode;
  const preset = QUALITY_PRESETS[resolvedId] || QUALITY_PRESETS.medium;
  return { mode, ...preset };
}
