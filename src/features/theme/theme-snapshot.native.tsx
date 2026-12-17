import {
  Canvas,
  Group,
  Image as SkiaImage,
  makeImageFromView,
  type SkImage,
} from '@shopify/react-native-skia';
import { useRef, type RefObject } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Easing,
  useAnimatedReaction,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { ThemeSweepProps } from '@/features/theme/theme-snapshot';

/**
 * Native half of the theme change: a photograph of the old interface, drawn
 * on top of the live (already recoloured) one and eaten away by a circle that
 * grows out of the touch. See the note at the top of `theme-context.tsx`.
 *
 * This file only exists on iOS and Android (`.native.tsx`). The web build
 * resolves `theme-snapshot.tsx` instead, which has no Skia in it, so the web
 * bundle never loads the canvas.
 */

export type ThemeSnapshot = SkImage;

/** Total travel time of the circle, in ms. */
const SWEEP_MS = 500;
/**
 * Deliberately not an ease-out: the area a circle covers grows with the square
 * of its radius, so a radius that starts fast swallows the screen in a few
 * frames and the move reads as the blink it was meant to replace.
 */
const SWEEP_EASING = Easing.bezier(0.35, 0, 0.25, 1);

/**
 * Photographs `viewRef` as it is right now. Resolves to null — never rejects —
 * when the platform can't do it, so the caller has exactly one failure path.
 */
export async function captureThemeSnapshot(viewRef: RefObject<View | null>): Promise<ThemeSnapshot | null> {
  try {
    return await makeImageFromView(viewRef);
  } catch {
    return null;
  }
}

export function ThemeSweep({
  snapshot,
  origin,
  reach,
  width,
  height,
  statusRadius,
  onStatusReached,
  onDone,
}: ThemeSweepProps<ThemeSnapshot>) {
  const radius = useSharedValue(0);
  const started = useRef(false);

  // The old image minus a circle: `invertClip` keeps everything OUTSIDE the
  // circle, so the old theme survives only beyond its edge and the live, new
  // interface shows through inside it. Rebuilt on the UI thread every frame.
  // The circle is a rounded rectangle whose corner radius is half its side, written
  // as plain numbers: Skia 2.x moved `addCircle` from `SkPath` (now immutable) to
  // `SkPathBuilder`, and nothing here needs a path object.
  const clip = useDerivedValue(() => {
    const r = radius.get();
    // Nothing eaten yet: no clip at all, so the first frame is the whole old image.
    if (r <= 0) return undefined;
    return { rect: { x: origin.x - r, y: origin.y - r, width: 2 * r, height: 2 * r }, rx: r, ry: r };
  });

  // The status-bar glyphs belong to the OS and flip with the palette at once,
  // while the old theme is still behind them at the top. The caller holds them
  // back, and this releases them when the circle has reached the top edge.
  useAnimatedReaction(
    () => radius.get() >= statusRadius,
    (reached, wasReached) => {
      if (reached && !wasReached) scheduleOnRN(onStatusReached);
    },
  );

  // An event handler, not an effect: the animation begins when the layer has
  // been laid out, and until then the radius is 0, i.e. the whole old image is
  // showing — so the first frame matches what was on screen a moment ago.
  const start = () => {
    if (started.current) return;
    started.current = true;
    radius.set(
      withTiming(reach, { duration: SWEEP_MS, easing: SWEEP_EASING }, (finished) => {
        if (finished) scheduleOnRN(onDone);
      }),
    );
  };

  return (
    <View
      testID="theme-sweep"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
      onLayout={start}>
      <Canvas style={{ width, height }}>
        <Group clip={clip} invertClip>
          <SkiaImage image={snapshot} x={0} y={0} width={width} height={height} fit="fill" />
        </Group>
      </Canvas>
    </View>
  );
}
