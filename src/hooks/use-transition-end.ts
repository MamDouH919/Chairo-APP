import { useNavigation, type NativeStackNavigationProp } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { motion } from '@/theme';

/**
 * False while the screen is still animating in. Render a skeleton until it turns true, so mounting a heavy
 * tree doesn't delay or stutter the transition. Queries should still start right away: only rendering waits.
 *
 * Only for screens that sit directly in a native stack (tab screens never get `transitionEnd`).
 * `InteractionManager` is not an option: React Native removed it.
 */
export function useTransitionEnd(): boolean {
  const navigation = useNavigation<NativeStackNavigationProp<Record<string, undefined>>>();
  // the web stack has no native transition to wait for
  const [done, setDone] = useState(Platform.OS === 'web');

  useEffect(() => {
    if (done) return;
    const unsubscribe = navigation.addListener('transitionEnd', (e) => {
      if (!e.data.closing) setDone(true);
    });
    // never leave a skeleton up if the event was missed (e.g. a deep link opening straight onto the screen)
    const fallback = setTimeout(() => setDone(true), motion.transitionFallback);
    return () => {
      unsubscribe();
      clearTimeout(fallback);
    };
  }, [navigation, done]);

  return done;
}
