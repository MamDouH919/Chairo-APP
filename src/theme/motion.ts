/**
 * Every animation setting in the app: durations, springs, screen transitions and entrance presets.
 * Tune motion here and nowhere else.
 */
import type { Stack } from 'expo-router';
import type { ComponentProps } from 'react';
import { I18nManager, Platform } from 'react-native';
import { FadeIn, FadeInDown, FadeInUp, FadeOutUp, ZoomIn } from 'react-native-reanimated';

/** Milliseconds. */
export const motion = {
  press: 120,
  /** leaving surfaces (sheets): quicker than arriving */
  fast: 180,
  base: 260,
  /** content entering a screen */
  enter: 300,
  /** switching between tabs */
  tabFade: 200,
  /** short fades for content that replaces a placeholder, and overlays */
  fade: 200,
  /** delay between consecutive items entering a list */
  stagger: 45,
  /** list items from this index on don't animate, so long lists never keep the user waiting */
  staggerCap: 6,
  /** one half of the skeleton pulse */
  pulse: 800,
  /** show a screen's content anyway if the end-of-transition event hasn't arrived by now */
  transitionFallback: 600,
} as const;

/** Spring presets (Reanimated `withSpring`). Interruptible by nature: a new target just retargets. */
export const springs = {
  /** touch feedback: quick, barely any overshoot */
  press: { damping: 18, stiffness: 320, mass: 0.6 },
  /** selection indicators (tab lens, segmented thumb) */
  select: { damping: 20, stiffness: 220, mass: 0.8 },
  /** large surfaces (sheets): settles without bouncing */
  sheet: { damping: 28, stiffness: 280, mass: 0.9 },
} as const;

/** Delay for the nth sibling in a staggered group. */
export const staggerDelay = (index: number) => Math.min(index, motion.staggerCap) * motion.stagger;

/**
 * Reanimated layout animations (UI thread). Keep to stock presets: on web, `.withInitialValues()` leaves
 * the view absolutely positioned and custom `.easing()` is unsupported.
 */
export const entering = {
  /** the default entrance: fades in while rising a few dp */
  rise: (delay = 0) => FadeInDown.duration(motion.enter).delay(delay),
  fade: () => FadeIn.duration(motion.fade),
  /** an icon popping into an empty state */
  zoom: () => ZoomIn.duration(motion.base),
  /** the one celebratory moment (booking confirmed) */
  celebrate: () => ZoomIn.springify().damping(14),
  /** toasts and banners dropping in from the top */
  drop: () => FadeInUp.duration(motion.fade),
};

export const exiting = {
  lift: () => FadeOutUp.duration(motion.fade),
};

type ScreenOptions = Exclude<
  NonNullable<ComponentProps<typeof Stack.Screen>['options']>,
  (...args: never[]) => unknown
>;

/**
 * Screen transitions, named by what the navigation *means* so every stack moves the same way.
 * `animationDuration` applies on iOS only, and not to the default push or to `presentation: 'modal'`;
 * Android durations come from the system.
 */
export const stackTransitions = {
  /**
   * Going deeper (list → detail). iOS keeps its native push, which mirrors itself in RTL and supports the
   * edge swipe back. Android slides in from the reading direction's trailing side: react-native-screens
   * doesn't mirror `slide_from_right`, so RTL needs `slide_from_left`. (Android swipe back is the system
   * back gesture; `gestureEnabled` only affects iOS.)
   */
  push: {
    animation: Platform.select({
      android: I18nManager.isRTL ? 'slide_from_left' : 'slide_from_right',
      default: 'default',
    }),
    gestureEnabled: true,
  },
  /**
   * Self-contained tasks: forms, settings editors, the scanner. They stay ordinary cards rather than
   * `presentation: 'modal'`, because an iOS modal would cover the root-level toast and offline banner.
   */
  form: {
    animation: 'fade_from_bottom',
    animationDuration: motion.base,
  },
  /** Reference text presented over the current screen (the policy). */
  modal: {
    presentation: 'modal',
    animation: Platform.OS === 'android' ? 'fade_from_bottom' : 'default',
  },
  /**
   * Replacing the whole context (sign-in → app, customer ⇄ shop mode, success): cross-fade, because there
   * is no spatial relationship to express.
   */
  swap: {
    animation: 'fade',
    animationDuration: motion.base,
  },
} satisfies Record<string, ScreenOptions>;
