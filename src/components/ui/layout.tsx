import { router } from 'expo-router';
import { BottomTabBarHeightContext } from 'expo-router/tabs';
import { useContext, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  TextInput,
  View,
  type FlatListProps,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { withUniwind } from 'uniwind';

import { Box } from '@/components/gluestack/box';
import { HStack } from '@/components/gluestack/hstack';
import { VStack } from '@/components/gluestack/vstack';

import { space, useTheme } from '@/theme';

import { IconButton } from './button';
import { Backdrop } from './glass';
import { ChevronBack } from './icon';
import { ScrollProvider } from './motion';
import { useOpenSheets } from './sheet';
import { Text } from './text';

export const MAX_WIDTH = 640;

const AView = withUniwind(Animated.View);

type ScreenList<T> = Pick<
  FlatListProps<T>,
  | 'data'
  | 'renderItem'
  | 'keyExtractor'
  | 'ItemSeparatorComponent'
  | 'ListHeaderComponent'
  | 'ListEmptyComponent'
  | 'ListFooterComponent'
>;

interface ScreenProps<T> {
  children?: ReactNode;
  scroll?: boolean;
  /**
   * For long lists: the page scrolls as a virtualized FlatList instead of a ScrollView. Rows replace the
   * page body; `children` still renders (use it for sheets).
   */
  list?: ScreenList<T>;
  /** sticky bottom content (CTA) on a floating glass bar; scroll content gets matching bottom inset */
  footer?: ReactNode;
  header?: ReactNode;
  /** Pull to refresh. Return the refetch promise: the spinner stays until it settles. */
  onRefresh?: () => Promise<unknown>;
  padded?: boolean;
  /** tabs render their own bottom bar; don't add the home-indicator inset twice */
  edgeBottom?: boolean;
  /** page has text fields: the footer rides above the keyboard and the focused field scrolls into view */
  keyboard?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  /** compact title bar that fades in at the top once the page's own large title has scrolled away */
  scrollTitle?: string;
  /** scroll offset (dp) at which `scrollTitle` starts to appear */
  scrollTitleAt?: number;
  /** hairline under the header that appears once content scrolls beneath it */
  headerDivider?: boolean;
  /** pinned above everything and outside the scroll view (e.g. a floating back button) */
  overlay?: ReactNode;
}

const TITLE_BAR_H = 52;

/** Hide the pull spinner by now even if the refetch hasn't settled (offline refetches wait for the network). */
const MAX_PULL_MS = 10_000;

/** Kept visible around a focused field: its label above; helper / error and the show-password button below. */
const FIELD_ROOM = { above: 36, below: 72 };

/** Safe-area aware page. Content is width-capped and centred on tablets/web. */
export function Screen<T>({
  children,
  scroll = true,
  list,
  footer,
  header,
  onRefresh,
  padded = true,
  edgeBottom = true,
  keyboard,
  contentStyle,
  scrollTitle,
  scrollTitleAt = 36,
  headerDivider = true,
  overlay,
}: ScreenProps<T>) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  // Inside the tabs layout the glass tab bar floats over content; leave room so the last row stays reachable.
  const tabBar = useContext(BottomTabBarHeightContext) ?? 0;
  // Only a pull shows the spinner. Background refetches stay silent: on iOS, a RefreshControl that is told to
  // refresh while its screen is still mounting or hidden can stay stuck on.
  const [pulling, setPulling] = useState(false);
  const pull = (refresh: () => Promise<unknown>) => {
    setPulling(true);
    const stop = () => {
      clearTimeout(timer);
      setPulling(false);
    };
    const timer = setTimeout(stop, MAX_PULL_MS);
    refresh().then(stop, stop);
  };
  const [footerH, setFooterH] = useState(0);
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.set(e.contentOffset.y);
  });
  const bottomInset = edgeBottom ? insets.bottom : 0;
  const innerClass = `w-full max-w-160 self-center ${padded ? 'px-5' : ''}`;
  // With a keyboard the footer sits under the scroll area instead of floating over it, so it can't cover a field.
  const floatingFooter = !!footer && !keyboard;
  const bottomRoom = footer ? (floatingFooter ? footerH : 0) + space.lg : space.xxxl + Math.max(bottomInset, tabBar);

  const scrollRef = useRef<ComponentRef<typeof Animated.ScrollView>>(null);
  const contentRef = useRef<ComponentRef<typeof View>>(null);
  const viewportH = useRef(0);
  // Runs when a field gets focus and again when the keyboard has shrunk the scroll area.
  const revealFocusedField = () => {
    requestAnimationFrame(() => {
      const field = TextInput.State.currentlyFocusedInput();
      const page = contentRef.current;
      // a field inside a sheet lives in another window; the sheet handles its own keyboard
      if (!field || !page || useOpenSheets.getState().count > 0) return;
      field.measureLayout(page, (_x, y, _w, h) => {
        const top = Math.max(0, y - FIELD_ROOM.above);
        const lowest = y + h + FIELD_ROOM.below - viewportH.current;
        const current = scrollY.get();
        // when both don't fit, the field and its label win over what's below
        const target = Math.min(top, Math.max(current, lowest));
        if (Math.abs(target - current) > 1) scrollRef.current?.scrollTo({ y: target, animated: true });
      });
    });
  };

  const scrollProps = {
    onScroll,
    scrollEventThrottle: 16,
    keyboardShouldPersistTaps: 'handled' as const,
    // iOS: drag the keyboard away with the finger; Android has no interactive dismissal
    keyboardDismissMode: Platform.OS === 'ios' ? ('interactive' as const) : ('on-drag' as const),
    // `keyboard` pages already shrink above the keyboard; insets on top of that would count it twice
    automaticallyAdjustKeyboardInsets: Platform.OS === 'ios' && !keyboard,
    refreshControl: onRefresh ? (
      <RefreshControl
        refreshing={pulling}
        onRefresh={() => pull(onRefresh)}
        tintColor={colors.primaryStrong}
        colors={[colors.primaryStrong]}
      />
    ) : undefined,
  };

  const body = list ? (
    <Animated.FlatList
      {...scrollProps}
      {...list}
      // same width cap and gutters as the ScrollView page below
      contentContainerStyle={[
        {
          width: '100%',
          maxWidth: MAX_WIDTH,
          alignSelf: 'center',
          paddingHorizontal: padded ? space.xl : 0,
          paddingBottom: bottomRoom,
        },
        contentStyle,
      ]}
    />
  ) : scroll ? (
    <Animated.ScrollView ref={scrollRef} {...scrollProps} contentContainerStyle={{ paddingBottom: bottomRoom }}>
      <Box ref={contentRef} collapsable={false} className={innerClass} style={contentStyle}>
        {children}
      </Box>
    </Animated.ScrollView>
  ) : (
    <Box className={`flex-1 ${innerClass}`} style={[{ paddingBottom: floatingFooter ? footerH : 0 }, contentStyle]}>
      {children}
    </Box>
  );

  const content = (
    <Box className="flex-1">
      <Backdrop />
      {header ?? <View style={{ height: insets.top }} />}
      <View
        style={{ flex: 1 }}
        onFocus={keyboard ? revealFocusedField : undefined}
        onLayout={
          keyboard
            ? (e) => {
                viewportH.current = e.nativeEvent.layout.height;
                revealFocusedField();
              }
            : undefined
        }>
        {body}
        {scroll && headerDivider && !scrollTitle && <HeaderDivider scrollY={scrollY} />}
      </View>
      {scroll && scrollTitle ? (
        <ScrollTitleBar title={scrollTitle} at={scrollTitleAt} scrollY={scrollY} top={insets.top} />
      ) : null}
      {overlay}
      {footer && (
        <Box
          pointerEvents="box-none"
          onLayout={(e) => setFooterH(Math.round(e.nativeEvent.layout.height))}
          className={`bg-background px-5 pt-3 ${floatingFooter ? 'absolute inset-x-0 bottom-0' : ''}`}
          style={{ paddingBottom: Math.max(bottomInset, space.lg) }}>
          <Box className="w-full max-w-160 gap-2 self-center">{footer}</Box>
        </Box>
      )}
    </Box>
  );

  return (
    <ScrollProvider value={scrollY}>
      {keyboard ? (
        // Android is edge-to-edge (the window no longer resizes), so it needs `padding` too
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
          {content}
        </KeyboardAvoidingView>
      ) : (
        content
      )}
    </ScrollProvider>
  );
}

/** Separates a fixed header from the content sliding under it; invisible while the page is at the top. */
function HeaderDivider({ scrollY }: { scrollY: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, 16], [0, 1], Extrapolation.CLAMP),
  }));
  return <AView pointerEvents="none" className="absolute inset-x-0 top-0 h-px bg-border" style={style} />;
}

/** iOS-style collapsed title: fades and settles into place as the large in-page title scrolls away. */
function ScrollTitleBar({
  title,
  at,
  scrollY,
  top,
}: {
  title: string;
  at: number;
  scrollY: SharedValue<number>;
  top: number;
}) {
  const bar = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [at, at + 28], [0, 1], Extrapolation.CLAMP),
  }));
  const label = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(scrollY.value, [at, at + 40], [8, 0], Extrapolation.CLAMP) }],
  }));
  return (
    <AView
      pointerEvents="none"
      // the in-page title is the accessible heading; this bar only repeats it visually
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      // px-18 keeps the title clear of a floating back button / trailing actions
      className="absolute inset-x-0 top-0 justify-center border-b border-border bg-background px-18"
      style={[{ height: top + TITLE_BAR_H, paddingTop: top }, bar]}>
      <Animated.View style={label}>
        <Text variant="bodyStrong" align="center" numberOfLines={1}>
          {title}
        </Text>
      </Animated.View>
    </AView>
  );
}

/** Top bar with back button + title. Back points the right way in RTL. */
export function ScreenHeader({ title, right, onBack }: { title?: string; right?: ReactNode; onBack?: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Box
      className="w-full max-w-170 flex-row items-center gap-3 self-center px-4 pb-2"
      style={{ paddingTop: insets.top + space.xs }}>
      <IconButton
        icon={ChevronBack}
        label="رجوع"
        onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
      />
      <Text variant="heading" numberOfLines={1} className="flex-1" accessibilityRole="header">
        {title ?? ''}
      </Text>
      <Box className="min-w-11 items-end">{right}</Box>
    </Box>
  );
}

/**
 * Horizontal group. Prefer `className="gap-3 ..."`; the numeric `gap` stays for callers that compute it.
 */
export function Row({
  children,
  gap,
  className = '',
  style,
  ...rest
}: ViewProps & { gap?: number; className?: string }) {
  return (
    <HStack
      accessible={!!rest.accessibilityLabel || undefined}
      {...rest}
      className={`items-center ${gap === undefined ? 'gap-2' : ''} ${className}`}
      style={[gap === undefined ? null : { gap }, style]}>
      {children}
    </HStack>
  );
}

export function Stack({
  children,
  gap,
  className = '',
  style,
}: {
  children: ReactNode;
  gap?: number;
  className?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <VStack
      className={`${gap === undefined ? 'gap-3' : ''} ${className}`}
      style={[gap === undefined ? null : { gap }, style]}>
      {children}
    </VStack>
  );
}
