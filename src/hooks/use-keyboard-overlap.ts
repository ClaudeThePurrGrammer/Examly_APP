import { useEffect, useRef, useState } from "react";
import { Keyboard, Platform, View } from "react-native";
import {
  cancelAnimation,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

/**
 * How much of a container the iOS keyboard covers, measured in window
 * coordinates.
 *
 * Why not `KeyboardAvoidingView`: it compares the keyboard's *screen* Y with
 * its own frame from `onLayout`, which is relative to its parent. That only
 * works when the parent starts at the top of the screen and nothing else is
 * added on top. Below a header it double-counted `keyboardVerticalOffset`
 * (Aurey full screen: the composer floated a header's height above the
 * keyboard), and inside a native formSheet, which does not start at the top
 * of the screen, the result was unreliable (the "Aggiungi" sheets).
 *
 * Here the container measures itself with `measureInWindow`, so the overlap
 * is right wherever it sits. Put `ref` on a container whose size does not
 * change with the keyboard, and apply `overlap` to a child (padding or
 * margin), never to that container.
 *
 * Android is a no-op: Expo apps resize the window for the keyboard there
 * (`adjustResize`), so subtracting the keyboard again would double it.
 */
export function useKeyboardOverlap() {
  const ref = useRef<View>(null);
  const overlap = useSharedValue(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (Platform.OS !== "ios") return;

    const show = Keyboard.addListener("keyboardWillShow", (event) => {
      const keyboardTop = event.endCoordinates.screenY;
      const duration = event.duration || 250;
      setVisible(true);
      const node = ref.current;
      if (!node) return;
      node.measureInWindow((_x, y, _width, height) => {
        overlap.set(
          withTiming(Math.max(0, y + height - keyboardTop), { duration }),
        );
      });
    });
    const hide = Keyboard.addListener("keyboardWillHide", (event) => {
      setVisible(false);
      overlap.set(withTiming(0, { duration: event.duration || 250 }));
    });

    return () => {
      show.remove();
      hide.remove();
      cancelAnimation(overlap);
    };
  }, [overlap]);

  return { ref, overlap, visible };
}
