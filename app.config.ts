import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * app.json holds the config. This only adds what depends on the build:
 * ANDROID_ARCHS (set per profile in eas.json) limits the CPU types an APK ships, so a
 * test APK carries only arm64 instead of four copies of every native library.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const archs = process.env.ANDROID_ARCHS?.split(',').map((a) => a.trim()).filter(Boolean);
  if (!archs?.length) return config as ExpoConfig;
  return {
    ...config,
    plugins: [...(config.plugins ?? []), ['expo-build-properties', { android: { buildArchs: archs } }]],
  } as ExpoConfig;
};
