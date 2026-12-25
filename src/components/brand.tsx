import { Image } from 'expo-image';

import { Box } from '@/components/gluestack/box';
import { ar } from '@/i18n/ar';
import { useTheme } from '@/theme';

// Keyed from assets/brand/source/logo.png: navy ink for light surfaces, white ink for dark ones.
const MARK = { dark: require('../../assets/brand/mark.png'), light: require('../../assets/brand/mark-light.png') };
const WORDMARK = {
  dark: require('../../assets/brand/wordmark.png'),
  light: require('../../assets/brand/wordmark-light.png'),
};
const MARK_RATIO = 384 / 368;
const WORDMARK_RATIO = 1211 / 307;

/** The Rizerv logo: R mark + wordmark. `size` is the mark's height. */
export function BrandMark({ size = 44, onInk }: { size?: number; onInk?: boolean }) {
  const { scheme } = useTheme();
  const ink = onInk || scheme === 'dark' ? 'light' : 'dark';
  const wordHeight = size * 0.62;
  return (
    // The logo is Latin: row-reverse undoes the forced RTL so the R sits left of the wordmark.
    <Box className="flex-row-reverse items-center gap-2.5 self-start" accessible accessibilityRole="image" accessibilityLabel={ar.appName}>
      <Image source={MARK[ink]} accessible={false} contentFit="contain" style={{ width: size * MARK_RATIO, height: size }} />
      <Image
        source={WORDMARK[ink]}
        accessible={false}
        contentFit="contain"
        style={{ width: wordHeight * WORDMARK_RATIO, height: wordHeight }}
      />
    </Box>
  );
}
