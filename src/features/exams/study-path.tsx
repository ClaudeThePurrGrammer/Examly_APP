import { useEffect, useRef } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { FadeIn } from '@/components/ui/fade-in';
import { Icon, type IconName } from '@/components/ui/icon';
import { TactilePressable, tactileColors, type TactileTone } from '@/components/ui/tactile';
import { Text } from '@/components/ui/text';
import { useReducedMotion } from '@/components/ui/use-reduced-motion';
import { bubbleLabel, buildPath, type PathNode, type PathStage } from '@/features/exams/study-path-model';
import { useTheme } from '@/hooks/use-theme';
import type { Topic } from '@/types';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const NODE = 72;
const NODE_DEPTH = 6;
/** Space between a node's face and the ring around the current one, and the ring's stroke. */
const RING_GAP = 9;
const RING_STROKE = 6;
const RING_RADIUS = NODE / 2 + RING_GAP + RING_STROKE / 2;
const RING_BOX = 2 * (RING_RADIUS + RING_STROKE / 2);
/** Nodes past this one appear together: they are below the fold when the page opens. */
const STAGGER_CAP = 8;

export type StudyPathProps = {
  topics: Topic[];
  /** True while the topics are generic stand-ins: the exam has no programme or material yet. */
  placeholder: boolean;
  onOpen: (topic: Topic) => void;
  onMenu: (topic: Topic) => void;
  /** The book button on the first banner: where the programme and the material live. */
  onGuide: () => void;
  /** Text under the trophy that closes the path ("Esame · 12 dic"); no trophy without it. */
  finishLabel?: string;
  /**
   * Called with the current node's distance from the top of the path, once it is laid out, so the
   * page can scroll to it. Not called when no node is current.
   */
  onCurrentLayout?: (y: number) => void;
};

/**
 * The exam's topics as a Duolingo-style path: stages ("tappe") headed by a green banner, nodes that
 * sway in an S and sink when pressed, a ring and a bobbing "Inizia" over the node to pick up from,
 * and a trophy for the exam at the end. Only generic stand-ins are locked.
 */
export function StudyPath({
  topics,
  placeholder,
  onOpen,
  onMenu,
  onGuide,
  finishLabel,
  onCurrentLayout,
}: StudyPathProps) {
  const theme = useTheme();
  const model = buildPath(topics, placeholder);
  const stageTop = useRef(0);
  const nodeTop = useRef<number | null>(null);

  const delayFor = (index: number) => 60 + Math.min(index, STAGGER_CAP) * theme.motion.duration.stagger;

  const reportCurrent = () => {
    if (nodeTop.current !== null) onCurrentLayout?.(stageTop.current + nodeTop.current);
  };

  return (
    <View style={{ gap: theme.spacing.lg }}>
      {model.stages.map((stage, stageIndex) => (
        <View
          key={stage.number}
          style={{ alignItems: 'center' }}
          onLayout={(event: LayoutChangeEvent) => {
            if (stage.number !== model.currentStage) return;
            stageTop.current = event.nativeEvent.layout.y;
            reportCurrent();
          }}>
          <FadeIn style={{ alignSelf: 'stretch' }} delay={delayFor(stage.nodes[0]?.index ?? 0)}>
            <StageBanner
              stage={stage}
              locked={placeholder}
              onGuide={stageIndex === 0 ? onGuide : undefined}
            />
          </FadeIn>

          {stage.nodes.map((node) => (
            <FadeIn
              key={node.topic.id}
              delay={delayFor(node.index)}
              style={{ alignItems: 'center' }}
              onLayout={
                node.state === 'current'
                  ? (event: LayoutChangeEvent) => {
                      nodeTop.current = event.nativeEvent.layout.y;
                      reportCurrent();
                    }
                  : undefined
              }>
              <View style={{ alignItems: 'center', transform: [{ translateX: node.offset }] }}>
                <PathNodeView
                  node={node}
                  onOpen={() => onOpen(node.topic)}
                  onMenu={() => onMenu(node.topic)}
                />
              </View>
            </FadeIn>
          ))}
        </View>
      ))}

      {finishLabel && model.stages.length > 0 ? (
        <FadeIn delay={delayFor(model.total)} style={{ alignItems: 'center' }}>
          <FinishNode label={finishLabel} reached={model.allSolid} />
        </FadeIn>
      ) : null}
    </View>
  );
}

function StageBanner({
  stage,
  locked,
  onGuide,
}: {
  stage: PathStage;
  locked: boolean;
  onGuide?: () => void;
}) {
  const theme = useTheme();
  const fill = locked ? theme.tactile.idleFace : theme.colors.accentFill;
  const edge = locked ? theme.tactile.idleEdge : theme.tactile.fillEdge;
  const strong = locked ? theme.colors.text : theme.hero.on;
  const soft = locked ? theme.colors.textMuted : theme.hero.onMuted;

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.md,
        paddingVertical: 14,
        paddingLeft: 18,
        paddingRight: onGuide ? 12 : 18,
        marginBottom: 4,
        borderRadius: theme.radius.md,
        backgroundColor: fill,
        boxShadow: `0 4px 0 ${edge}`,
      }}>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text style={{ ...theme.typeV2.sectionLabel, color: soft, textTransform: 'uppercase' }}>
          {stage.eyebrow}
        </Text>
        <Text
          numberOfLines={1}
          accessibilityRole="header"
          style={{ ...theme.typeV2.cardHeading, color: strong }}>
          {stage.title}
        </Text>
        <Text style={{ ...theme.typeV2.footnote, color: soft }}>{stage.subtitle}</Text>
      </View>
      {onGuide ? (
        <TactilePressable
          tone={locked ? 'tile' : 'onFill'}
          depth={4}
          radius={14}
          onPress={onGuide}
          accessibilityLabel="Programma e materiale"
          faceStyle={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
          <Icon
            name="book"
            size={22}
            color={locked ? theme.colors.text : theme.hero.onButton}
            strokeWidth={2}
          />
        </TactilePressable>
      ) : null}
    </View>
  );
}

function PathNodeView({ node, onOpen, onMenu }: { node: PathNode; onOpen: () => void; onMenu: () => void }) {
  const theme = useTheme();
  const { state, topic } = node;
  const current = state === 'current';

  const icon: IconName =
    state === 'done'
      ? 'check'
      : current
        ? 'play'
        : state === 'started'
          ? 'topic'
          : state === 'locked'
            ? 'lock'
            : 'book';
  const tone: TactileTone =
    state === 'done' || current ? 'primary' : state === 'started' ? 'started' : 'idle';
  const ink = tactileColors(theme, tone).ink;

  const box = current ? RING_BOX : NODE;
  const label = `${topic.title}. ${node.caption}${current ? '. Prossimo passo' : ''}`;

  return (
    <View style={{ alignItems: 'center', paddingVertical: 10 }}>
      {current ? <StartBubble label={bubbleLabel(topic.mastery)} /> : null}

      <View style={{ width: box, height: box + NODE_DEPTH, alignItems: 'center', justifyContent: 'center' }}>
        {current ? <NodeRing value={node.ring} /> : null}
        <TactilePressable
          tone={tone}
          depth={NODE_DEPTH}
          radius={NODE / 2}
          onPress={onOpen}
          onLongPress={onMenu}
          delayLongPress={350}
          hitSlop={8}
          accessibilityLabel={label}
          faceStyle={{ width: NODE, height: NODE, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={30} color={ink} strokeWidth={2} />
        </TactilePressable>
      </View>

      <View style={{ maxWidth: 150, alignItems: 'center', gap: 1, marginTop: 4 }}>
        <Text
          numberOfLines={2}
          style={{ ...theme.typeV2.rowTitle, color: theme.colors.text, textAlign: 'center' }}>
          {topic.title}
        </Text>
        <Text
          style={{ ...theme.typeV2.footnote, color: current ? theme.colors.accent : theme.colors.textMuted }}>
          {node.caption}
        </Text>
      </View>
    </View>
  );
}

/** The ring around the current node: mastery out of four, drawn once from twelve o'clock. */
function NodeRing({ value }: { value: number }) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(0);
  const circumference = 2 * Math.PI * RING_RADIUS;
  const center = RING_BOX / 2;

  useEffect(() => {
    progress.set(
      withDelay(
        reducedMotion ? 0 : 240,
        withTiming(value, { duration: reducedMotion ? 0 : 560, easing: theme.motion.easing.out }),
      ),
    );
  }, [value, reducedMotion, progress, theme.motion.easing.out]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - progress.value),
  }));

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      // The node is its face plus a NODE_DEPTH edge under it: half the depth down centres the ring
      // on the whole platform, not only on its face.
      style={{ position: 'absolute', top: NODE_DEPTH / 2, left: 0 }}>
      <Svg width={RING_BOX} height={RING_BOX}>
        <Circle
          cx={center}
          cy={center}
          r={RING_RADIUS}
          stroke={theme.colors.accentMuted}
          strokeWidth={RING_STROKE}
          fill="none"
        />
        {value > 0 ? (
          <AnimatedCircle
            cx={center}
            cy={center}
            r={RING_RADIUS}
            stroke={theme.colors.accent}
            strokeWidth={RING_STROKE}
            fill="none"
            strokeDasharray={`${circumference} ${circumference}`}
            animatedProps={animatedProps}
            strokeLinecap="round"
            rotation={-90}
            originX={center}
            originY={center}
          />
        ) : null}
      </Svg>
    </View>
  );
}

/**
 * The bubble over the node to pick up from. It floats 4 pt up and down on the app's breath curve,
 * to draw the eye to the one next step; it holds still under "Riduci movimento".
 */
function StartBubble({ label }: { label: string }) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const bob = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) return;
    bob.set(withRepeat(withTiming(-4, { duration: 1100, easing: theme.motion.easing.breath }), -1, true));
    return () => cancelAnimation(bob);
  }, [reducedMotion, bob, theme.motion.easing.breath]);

  const floatStyle = useAnimatedStyle(() => ({ transform: [{ translateY: bob.value }] }));

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ alignItems: 'center', marginBottom: 6 }, floatStyle]}>
      <View
        style={{
          height: 38,
          paddingHorizontal: 14,
          justifyContent: 'center',
          borderRadius: 12,
          borderWidth: theme.borderWidth.thick,
          borderColor: theme.tactile.tileEdge,
          backgroundColor: theme.colors.card,
        }}>
        <Text
          style={{
            fontFamily: theme.fontFamily.bold,
            fontSize: 14,
            lineHeight: 18,
            letterSpacing: 0.9,
            textTransform: 'uppercase',
            color: theme.colors.accent,
          }}>
          {label}
        </Text>
        <View
          style={{
            position: 'absolute',
            bottom: -8,
            alignSelf: 'center',
            width: 12,
            height: 12,
            backgroundColor: theme.colors.card,
            borderRightWidth: theme.borderWidth.thick,
            borderBottomWidth: theme.borderWidth.thick,
            borderColor: theme.tactile.tileEdge,
            transform: [{ rotate: '45deg' }],
          }}
        />
      </View>
    </Animated.View>
  );
}

/** The trophy that closes the path: the exam. It is a marker, not a button, so it does not sink. */
function FinishNode({ label, reached }: { label: string; reached: boolean }) {
  const theme = useTheme();
  const colors = tactileColors(theme, reached ? 'primary' : 'idle');

  return (
    <View
      accessible
      accessibilityLabel={reached ? `${label}. Tutti gli argomenti sono consolidati` : label}
      style={{ alignItems: 'center', gap: 8, paddingTop: 10, paddingBottom: NODE_DEPTH }}>
      <View
        style={{
          width: NODE,
          height: NODE,
          borderRadius: NODE / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.face,
          boxShadow: `0 ${NODE_DEPTH}px 0 ${colors.edge}`,
        }}>
        <Icon name="trophy" size={30} color={colors.ink} strokeWidth={2} />
      </View>
      <Text style={{ ...theme.typeV2.rowTitle, color: theme.colors.text }}>{label}</Text>
    </View>
  );
}
