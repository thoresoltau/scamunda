declare const __OFFLINE_BUNDLE__: boolean | undefined;

export const IS_OFFLINE_BUNDLE: boolean =
  (typeof __OFFLINE_BUNDLE__ !== 'undefined' && __OFFLINE_BUNDLE__) ||
  (typeof window !== 'undefined' && window.location.protocol === 'file:');

const BASE = import.meta.env.BASE_URL;

export const HUB_FROM_TRAINER_HREF = IS_OFFLINE_BUNDLE ? '../index.html' : BASE;
export const ZEEBE_DRILL_HREF = IS_OFFLINE_BUNDLE
  ? './zeebe-drill/index.html'
  : `${BASE}zeebe-drill/`;
export const C8_TRAINER_HREF = IS_OFFLINE_BUNDLE
  ? './c8-trainer/index.html'
  : `${BASE}c8-trainer/`;
