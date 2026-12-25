import { defaultConfig } from 'tailwind-variants';

/**
 * tailwind-merge doesn't know the custom type scale in global.css, so it read `text-body` as a color and
 * dropped either it or the real color (`text-body text-primary-strong` → one survives). Every `tva`
 * reads this object when it is created, so this module must load before any component (see index.ts).
 */
export const TEXT_SIZES = ['jumbo', 'hero', 'display', 'title', 'heading', 'body', 'label', 'caption', 'overline'];

defaultConfig.twMergeConfig = {
  classGroups: {
    'font-size': [{ text: TEXT_SIZES }],
    'font-family': [{ font: ['body', 'sans', 'regular'] }],
  },
};
