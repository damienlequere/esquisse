import type { SceneImages } from "@esquisse/content/worlds/images.ts";
import {
  BACK_ARROW,
  type Box,
  ENTER_ARROW,
  type GameAction,
  type GameState,
  INTRO,
  INTRO_HOLD,
  inObjectBox,
  isNight,
  type MapSight,
  NIGHT_FADE,
  type ObjectAction,
  objectActions,
  objectMenuPlace,
  placeStyle,
  RING_ICONS,
  remainingTopics,
  ringSizes,
  type SceneData,
  type SceneObject,
  sceneLayout,
  sceneText,
  WAIT_ICONS,
} from "@esquisse/engine";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { cssInterop } from "nativewind";
import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  BackHandler,
  Image,
  type ImageSourcePropType,
  type LayoutRectangle,
  Platform,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  Text,
  View,
} from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  type SharedValue,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";
import { Effects } from "./Effects.tsx";
import { RingMenu } from "./RingMenu.tsx";
import { Toast } from "./Toast.tsx";
import { Veil } from "./Veil.tsx";

// Same scene as the web one (apps/web/components/Scene.tsx): the background
// covers the screen, each object is one action, each character opens a dialogue.
// Everything is placed in % of the image (see sceneLayout in packages/engine),
// so it follows the cropping. What it shows as it is played is the game's (see
// Game), as playGame plays it, shared with the web site.

// In landscape, a conversation is a panel on the right, 256 wide but never more
// than 30% of the screen (the web's Scene.module.css has the same).

// The look of every box over the scene (the tip, the windows, the dialogue, an
// object's menu), as the ring menu's: a thin pale stroke on a dark, slightly
// translucent ground (the web's Scene.module.css has the same).
const BOX_LOOK = "border-stone-100/30 bg-stone-950/85";

// The same, as a style: NativeWind drops a className's border when the view
// also gets a style, as an object's menu, placed where it was pressed.
const BOX_STYLE = {
  borderWidth: 1,
  borderColor: "rgba(245,245,244,0.3)",
  backgroundColor: "rgba(12,10,9,0.85)",
};

const panelWidth = (screenWidth: number) => Math.min(256, screenWidth * 0.3);

const place = (box: Box) => ({ position: "absolute" as const, ...placeStyle(box) });

// A pressed object: a slight overexposure of the image, no outline (the web's
// Scene.module.css has the same).
const OVEREXPOSED = "radial-gradient(closest-side, rgba(255,255,255,0.18), rgba(255,255,255,0))";

// NativeWind styles only the components it knows.
cssInterop(Animated.View, { className: "style" });
cssInterop(Animated.Text, { className: "style" });

// The arrow to enter fades in, with an animated style that NativeWind breaks on
// the Animated.View it styles: this one it does not know.
const Fading = Animated.createAnimatedComponent(View);

// The action's label, above what it names, centered and on one line even when
// wider than it.
const Tip = ({ label }: { label: string }) => (
  <View
    pointerEvents="none"
    className="absolute bottom-full mb-1.5 items-center"
    style={{ left: -200, right: -200 }}
  >
    <Text
      className={`rounded-full border px-2.5 py-1 font-serif text-sm text-stone-100 ${BOX_LOOK}`}
    >
      {label}
    </Text>
  </View>
);

// The longest the scene waits for its background and its animations, in
// milliseconds: past it, it shows, still until they come (the web's
// Scene.tsx has the same). Then its veil fades out over LOAD_FADE.
const LOAD_LIMIT = 8000;
const LOAD_FADE = 500;

export const Scene = ({
  data,
  images,
  state,
  dispatch,
  onBack,
  map,
  sight,
}: {
  data: SceneData;
  images: SceneImages<ImageSourcePropType>;
  // The game's map, where it has one (its travel map, carte-voyage.webp, or
  // else carte.webp), opened by the ring menu.
  map?: ImageSourcePropType;
  // Where the player is on the map.
  sight?: MapSight;
  state: GameState;
  dispatch(action: GameAction): void;
  // Leaves the scene by its back exit, where the game links it.
  onBack?(): void;
}) => {
  const { scene } = data;
  const layout = sceneLayout(data);
  const insets = useSafeAreaInsets();

  // The image covers the screen, centered: cropped on the sides of a phone, at
  // the top and bottom of a tablet.
  const [screen, setScreen] = useState<LayoutRectangle>();
  const image = screen && {
    width: Math.max(screen.width, screen.height * layout.ratio),
    height: Math.max(screen.height, screen.width / layout.ratio),
  };

  const { conversation, flags, toast, logbook } = state;
  // Whether it shows its night (see isNight).
  const night = isNight(data, state);
  const effects = scene.effects ?? [];

  // The scene shows, under a veil until then (its background blurred, see
  // Veil), and its intro starts, once its background is loaded and its
  // animations are ready to move (see Effects): nothing starts with a jolt.
  const [backgroundReady, setBackgroundReady] = useState(false);
  const [effectsReady, setEffectsReady] = useState(effects.length === 0 || Platform.OS === "web");
  const [late, setLate] = useState(false);
  const loaded = late || (backgroundReady && effectsReady);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), LOAD_LIMIT);
    return () => clearTimeout(timer);
  }, []);

  // Leaving the scene, from the general menu, for the home screen.
  const router = useRouter();
  const quit = () => (router.canGoBack() ? router.back() : router.replace("/"));

  // ── Dialogue: an open conversation, until it is left ─────────────────────────

  const lines = useRef<ScrollViewInstance>(null);
  const close = () => dispatch({ type: "leave" });

  // An object's menu: its actions, where it was pressed. Android's back button
  // closes it.
  const [menu, setMenu] = useState<{ object: SceneObject; x: number; y: number }>();
  const menuOpen = menu !== undefined;
  useEffect(() => {
    if (!menuOpen || Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setMenu(undefined);
      return true;
    });
    return () => sub.remove();
  }, [menuOpen]);

  // Android's back button leaves the conversation, not the scene.
  const inConversation = conversation !== undefined;
  useEffect(() => {
    if (!inConversation || Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      dispatch({ type: "leave" });
      return true;
    });
    return () => sub.remove();
  }, [inConversation, dispatch]);

  // The logbook's window, opened by the ring menu's book, the map's, opened by
  // its map, and the general menu's, opened by its cogwheel: under them, the
  // scene is hidden from screen readers.
  const [logbookOpen, setLogbookOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [gameMenuOpen, setGameMenuOpen] = useState(false);
  const inWindow = logbookOpen || mapOpen || gameMenuOpen;

  const panel = screen ? panelWidth(screen.width) : 0;

  // Opening the scene: its title on black, then its intro fading in under it;
  // shortly after it has appeared, the arrow to enter fades in, in the bottom
  // right corner, and the scene waits for it. Pressed, everything fades out to
  // show the scene (the web's Scene.module.css has the same). It cannot be
  // skipped. Only on the scene's first visit.
  const [introReady, setIntroReady] = useState(false);
  useEffect(() => {
    if (!loaded) return;
    const timer = setTimeout(() => setIntroReady(true), INTRO_HOLD);
    return () => clearTimeout(timer);
  }, [loaded]);

  // The panel's padding, inside the screen's safe area.
  const panelPadding = {
    paddingTop: Math.max(20, insets.top),
    paddingRight: Math.max(20, insets.right),
    paddingBottom: Math.max(20, insets.bottom),
    paddingLeft: 20,
  };

  return (
    <View
      className="flex-1 overflow-hidden bg-stone-950"
      onLayout={(event) => setScreen(event.nativeEvent.layout)}
    >
      <StatusBar style="light" />

      {screen && image && (
        <View
          importantForAccessibility={inConversation || inWindow ? "no-hide-descendants" : "auto"}
          accessibilityElementsHidden={inConversation || inWindow}
          style={{
            position: "absolute",
            width: image.width,
            height: image.height,
            left: (screen.width - image.width) / 2,
            top: (screen.height - image.height) / 2,
          }}
        >
          <Image
            source={images.background}
            style={{ width: "100%", height: "100%" }}
            fadeDuration={0}
            onLoadEnd={() => setBackgroundReady(true)}
          />
          {images.night && <NightImage source={images.night} shown={night} />}
          {/* The animations, drawn from the day's image and from the night's,
              the one fading into the other as the night does (see Effects.tsx). */}
          {effects.length > 0 && Platform.OS !== "web" && (
            <Effects
              effects={effects}
              background={images.background}
              night={images.night}
              nightShown={night}
              files={images.effects}
              size={image}
              onReady={() => setEffectsReady(true)}
            />
          )}

          {layout.objects.map(
            ({ object, box }) =>
              objectActions(object, flags).length > 0 && (
                <Pressable
                  key={object.id}
                  accessibilityRole="button"
                  accessibilityLabel={object.label}
                  onPress={(event) => {
                    // Cut to its polygon, if it has one: a press outside it does nothing.
                    const { locationX, locationY, pageX, pageY } = event.nativeEvent;
                    const at = {
                      x: locationX / ((box.x1 - box.x0) * image.width),
                      y: locationY / ((box.y1 - box.y0) * image.height),
                    };
                    if (inObjectBox(box, at)) setMenu({ object, x: pageX, y: pageY });
                  }}
                  style={place(box)}
                >
                  {({ pressed }) => (
                    <>
                      {/* Pressed, or its menu open, a slight overexposure, fading
                      towards its edges. */}
                      {(pressed || menu?.object === object) && (
                        <Animated.View
                          entering={FadeIn.duration(200)}
                          exiting={FadeOut.duration(300)}
                          className="absolute inset-0"
                          style={{ backgroundImage: OVEREXPOSED }}
                        />
                      )}
                    </>
                  )}
                </Pressable>
              ),
          )}

          {/* Characters: layers placed by their feet. */}
          {layout.characters.map(({ character, box }) => {
            const source = images.characters[character.id];
            if (source === undefined) return null;
            const label = sceneText.talkTo(character.name);
            return (
              <Pressable
                key={character.id}
                accessibilityRole="button"
                accessibilityLabel={label}
                onPress={() => dispatch({ type: "talk", character })}
                style={place(box)}
              >
                {({ pressed }) => (
                  <>
                    {/* Shadow on the floor, under the feet. */}
                    <View
                      className="absolute rounded-full bg-black/40"
                      style={{ left: "10%", right: "10%", bottom: "-1.5%", height: "4%" }}
                    />
                    <Image
                      source={source}
                      resizeMode="contain"
                      style={{ width: "100%", height: "100%", opacity: pressed ? 0.85 : 1 }}
                    />
                    {pressed && <Tip label={label} />}
                  </>
                )}
              </Pressable>
            );
          })}
        </View>
      )}

      {/* The back button, in the bottom left corner, where the scene has a
          way back. */}
      {onBack && screen && (
        <BackButton
          size={ringSizes(screen.width, screen.height).size}
          onPress={onBack}
          style={{ left: Math.max(16, insets.left), bottom: Math.max(16, insets.bottom) }}
        />
      )}

      {/* The ring menu, in the bottom right corner: its book opens the
          logbook, where the game has a map its map the map, where the scene has its night its moon lets night fall and its sun the day break, its cogwheel the
          general menu (the web's has the same). */}
      <RingMenu
        frame={screen}
        items={[
          { id: "logbook", label: sceneText.logbook, icon: RING_ICONS.logbook },
          ...(map ? [{ id: "map" as const, label: sceneText.map, icon: RING_ICONS.map }] : []),
          ...(images.night && scene.night
            ? [
                {
                  id: "wait" as const,
                  label: sceneText.wait,
                  icon: night ? WAIT_ICONS.sun : WAIT_ICONS.moon,
                },
              ]
            : []),
          { id: "gameMenu", label: sceneText.gameMenu, icon: RING_ICONS.gameMenu },
        ]}
        onChoose={(item) => {
          if (item === "wait") dispatch({ type: "wait" });
          if (item === "logbook") setLogbookOpen(true);
          if (item === "map") setMapOpen(true);
          if (item === "gameMenu") setGameMenuOpen(true);
        }}
      />

      {menu && screen && (
        <ObjectMenu
          object={menu.object}
          actions={objectActions(menu.object, flags)}
          x={menu.x}
          y={menu.y}
          screen={screen}
          onClose={() => setMenu(undefined)}
          onAction={(action) => {
            dispatch({ type: "use", action });
            setMenu(undefined);
          }}
        />
      )}

      {/* The logbook, opened by the ring menu's book: its entries, oldest
          first, the scene's intro the first (the web's has the same). */}
      {logbookOpen && (
        <Window label={sceneText.logbook} titled onClose={() => setLogbookOpen(false)}>
          {/* As tall as its entries, up to 60% of the screen: a ScrollView
              otherwise grows to all it may. */}
          <ScrollView
            style={{ flexGrow: 0, maxWidth: 416, maxHeight: (screen?.height ?? 600) * 0.6 }}
          >
            {logbook.map((entry, i) => (
              <Text
                // biome-ignore lint/suspicious/noArrayIndexKey: entries are only appended
                key={i}
                className={`font-serif text-base italic leading-6 text-stone-300 ${i > 0 ? "mt-3.5 border-t border-stone-100/15 pt-3.5" : ""}`}
              >
                {entry}
              </Text>
            ))}
          </ScrollView>
        </Window>
      )}

      {/* The game's map, opened by the ring menu's map: the whole image, as
          large as the screen lets it be (the web's has the same). */}
      {mapOpen && map && screen && (
        <Window label={sceneText.map} onClose={() => setMapOpen(false)}>
          <MapImage source={map} screen={screen} sight={sight} />
        </Window>
      )}

      {/* The general menu, opened by the ring menu's cogwheel: save the game
          (to come: it does nothing yet), or leave the scene for the home screen. */}
      {gameMenuOpen && (
        <Window label={sceneText.gameMenu} onClose={() => setGameMenuOpen(false)}>
          <View className="min-w-56 gap-1.5">
            <Choice label={sceneText.save} onPress={() => {}} />
            <Choice label={sceneText.quit} onPress={quit} />
          </View>
        </Window>
      )}

      {/* Dialogue: an open conversation takes the scene, the background waits. */}
      {conversation && (
        <Animated.View
          entering={FadeIn.duration(200)}
          className={`absolute inset-0 justify-end bg-black/35 ${layout.landscape ? "flex-row" : ""}`}
        >
          <Pressable
            className="absolute inset-0"
            accessibilityLabel={sceneText.goodbye}
            accessibilityRole="button"
            onPress={close}
          />
          <Animated.View
            entering={FadeInDown.duration(250)}
            accessibilityViewIsModal
            // In landscape, the conversation takes the text panel's place.
            className={`${BOX_LOOK} ${layout.landscape ? "border-l" : "max-h-[60%] rounded-t-3xl border-t"}`}
            style={layout.landscape ? { width: panel } : undefined}
          >
            <ScrollView
              ref={lines}
              contentContainerClassName={layout.landscape ? undefined : "p-5"}
              contentContainerStyle={
                layout.landscape ? panelPadding : { paddingBottom: Math.max(20, insets.bottom) }
              }
              onContentSizeChange={() => lines.current?.scrollToEnd({ animated: true })}
            >
              <Text
                accessibilityRole="header"
                className="mb-3 font-serif text-sm uppercase tracking-widest text-stone-100/70"
              >
                {conversation.character.name}
              </Text>
              {conversation.lines.map((line, i) => (
                <Text
                  // biome-ignore lint/suspicious/noArrayIndexKey: lines are only appended
                  key={i}
                  className={`mb-2.5 font-serif text-base leading-6 ${line.player ? "italic text-stone-400" : "text-stone-100"}`}
                >
                  {line.text}
                </Text>
              ))}
              <View className="mt-3 gap-1.5">
                {remainingTopics(conversation).map((topic) => (
                  <Choice
                    key={topic.ask}
                    label={topic.ask}
                    onPress={() => dispatch({ type: "ask", topic })}
                  />
                ))}
                <Choice label={sceneText.goodbye} onPress={close} />
              </View>
            </ScrollView>
          </Animated.View>
        </Animated.View>
      )}

      {/* What was just done: over the rest. */}
      <Toast message={toast} />

      {state.intro && loaded && (
        <Animated.View
          exiting={FadeOut.duration(INTRO.fade)}
          className="absolute inset-0 items-center justify-center bg-black"
        >
          <View className="absolute inset-0 items-center justify-center px-8">
            <Text
              accessibilityRole="header"
              className="text-center font-serif text-4xl leading-tight text-stone-100"
              style={{
                textShadowColor: "rgba(0,0,0,0.8)",
                textShadowRadius: 12,
                textShadowOffset: { width: 0, height: 2 },
              }}
            >
              {scene.title}
            </Text>
            <Animated.Text
              entering={FadeIn.duration(INTRO.textFade).delay(INTRO.textDelay)}
              className="mt-10 max-w-md text-center font-serif text-lg italic leading-relaxed text-stone-300"
            >
              {scene.intro}
            </Animated.Text>
          </View>
          <EnterButton
            ready={introReady}
            onPress={() => dispatch({ type: "endIntro" })}
            style={{
              right: Math.max(20, insets.right),
              bottom: Math.max(20, insets.bottom),
            }}
          />
        </Animated.View>
      )}

      {/* Its veil, its background blurred, over everything while it loads. */}
      {!loaded && (
        <Animated.View
          exiting={FadeOut.duration(LOAD_FADE)}
          className="absolute inset-0 bg-stone-950"
        >
          {screen && <Veil source={images.background} size={screen} />}
        </Animated.View>
      )}
    </View>
  );
};

// The arrow to enter, in the bottom right corner, out of the way of the title
// and the intro (the web's Scene.module.css has the same): pointing right,
// brighter while it is pressed.
const EnterButton = ({
  ready,
  onPress,
  style,
}: {
  ready: boolean;
  onPress(): void;
  style: { right: number; bottom: number };
}) => {
  const opacity = useSharedValue(0);
  useEffect(() => {
    if (ready) opacity.value = withTiming(1, { duration: INTRO.buttonFade });
  }, [ready, opacity]);
  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Fading
      style={[{ position: "absolute" }, style, fade]}
      pointerEvents={ready ? "auto" : "none"}
      accessibilityElementsHidden={!ready}
      importantForAccessibility={ready ? "auto" : "no-hide-descendants"}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={sceneText.enter}
        onPress={onPress}
        hitSlop={12}
      >
        {({ pressed }) => (
          <Svg width={40} height={40} viewBox="0 0 24 24">
            <Path
              d={ENTER_ARROW}
              fill="none"
              stroke={pressed ? "#ffffff" : "rgba(245,245,244,0.7)"}
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        )}
      </Pressable>
    </Fading>
  );
};

// The back button: the ring menu's circle's size, its arrow drawn as the
// circle is, over a darker, wider stroke; half seen at rest, white and glowing
// while pressed (the web's has the same).
const BackButton = ({
  size,
  onPress,
  style,
}: {
  size: number;
  onPress(): void;
  style: { left: number; bottom: number };
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={sceneText.back}
    onPress={onPress}
    className="items-center justify-center"
    style={[{ position: "absolute", width: size, height: size }, style]}
  >
    {({ pressed }) => (
      <>
        {pressed && (
          <View
            pointerEvents="none"
            className="absolute"
            style={{
              width: size,
              height: size,
              backgroundImage:
                "radial-gradient(closest-side, rgba(255,255,255,0.35), rgba(255,255,255,0))",
            }}
          />
        )}
        <Svg
          width={size * 0.8}
          height={size * 0.8}
          viewBox="0 0 24 24"
          style={{ opacity: pressed ? 1 : 0.55, transform: [{ scale: pressed ? 0.9 : 1 }] }}
        >
          {[
            { stroke: "rgba(0,0,0,0.5)", width: 3.5 },
            { stroke: pressed ? "#ffffff" : "rgba(245,245,244,0.9)", width: 1.5 },
          ].map(({ stroke, width }) => (
            <Path
              key={width}
              d={BACK_ARROW}
              fill="none"
              stroke={stroke}
              strokeWidth={width}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </Svg>
      </>
    )}
  </Pressable>
);

// The scene's night, over its day, fading in when night falls and out when the
// day breaks, over NIGHT_FADE, at once for whom asks for less motion (the web's
// has the same).
const NightImage = ({ source, shown }: { source: ImageSourcePropType; shown: boolean }) => {
  const reduced = useReducedMotion();
  const opacity = useSharedValue(shown ? 1 : 0);
  useEffect(() => {
    opacity.value = reduced ? (shown ? 1 : 0) : withTiming(shown ? 1 : 0, { duration: NIGHT_FADE });
  }, [shown, reduced, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.Image
      source={source}
      style={[{ position: "absolute", left: 0, top: 0, width: "100%", height: "100%" }, style]}
    />
  );
};

// A window in the middle of the screen, over the darkened scene, in both
// orientations, showing `children`; `titled`, its label above them, otherwise
// only for screen readers. A touch out of it, or Android's back button, closes
// it (the web's Window has the same).
const Window = ({
  label,
  titled,
  onClose,
  children,
}: {
  label: string;
  titled?: boolean;
  onClose(): void;
  children: ReactNode;
}) => {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      close.current();
      return true;
    });
    return () => sub.remove();
  }, []);

  return (
    <Animated.View
      entering={FadeIn.duration(200)}
      className="absolute inset-0 items-center justify-center bg-black/50 p-4"
    >
      <Pressable
        className="absolute inset-0"
        accessibilityLabel={sceneText.close}
        accessibilityRole="button"
        onPress={onClose}
      />
      <Animated.View
        entering={FadeInDown.duration(250)}
        accessibilityViewIsModal
        accessibilityLabel={label}
        className={`rounded-3xl border p-5 ${BOX_LOOK}`}
      >
        {titled && (
          <Text
            importantForAccessibility="no"
            accessibilityElementsHidden
            className="mb-3 font-serif text-xs uppercase tracking-widest text-stone-100/70"
          >
            {label}
          </Text>
        )}
        {children}
      </Animated.View>
    </Animated.View>
  );
};

// The player's point on the map, and the rings rising from it: each grows to
// RIPPLE times its size and fades out over RIPPLE_TIME, the second half a beat
// behind; one still ring where motion is reduced (as the web's).
const HERE = 1.6;
const RIPPLE = 3.5;
const RIPPLE_TIME = 2000;
const RingCircle = Animated.createAnimatedComponent(Circle);
const Ripple = ({ x, y, t }: { x: number; y: number; t: SharedValue<number> }) => {
  const rim = useAnimatedProps(() => ({
    r: HERE * (1 + (RIPPLE - 1) * t.value),
    strokeOpacity: 0.45 * (1 - t.value * t.value),
  }));
  const props = useAnimatedProps(() => ({
    r: HERE * (1 + (RIPPLE - 1) * t.value),
    strokeOpacity: 1 - t.value * t.value,
  }));
  // White, over a dark rim that keeps it seen on the map's light grounds.
  return (
    <>
      <RingCircle
        cx={x}
        cy={y}
        fill="none"
        stroke="#000000"
        strokeWidth={5}
        vectorEffect="non-scaling-stroke"
        animatedProps={rim}
      />
      <RingCircle
        cx={x}
        cy={y}
        fill="none"
        stroke="#ffffff"
        strokeWidth={3}
        vectorEffect="non-scaling-stroke"
        animatedProps={props}
      />
    </>
  );
};
const Ripples = ({ x, y }: { x: number; y: number }) => {
  const still = useReducedMotion();
  const first = useSharedValue(0);
  const second = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    const ripple = () =>
      withRepeat(
        withTiming(1, { duration: RIPPLE_TIME, easing: Easing.out(Easing.quad) }),
        -1,
        false,
      );
    first.value = ripple();
    second.value = withDelay(RIPPLE_TIME / 2, ripple());
  }, [still, first, second]);
  if (still)
    return (
      <Circle
        cx={x}
        cy={y}
        r={HERE * 1.8}
        fill="none"
        stroke="#ffffff"
        strokeOpacity={0.9}
        strokeWidth={3}
        vectorEffect="non-scaling-stroke"
      />
    );
  return (
    <>
      <Ripple x={x} y={y} t={first} />
      <Ripple x={x} y={y} t={second} />
    </>
  );
};

// The game's map, in its window: as large as the screen lets it be, less the
// backdrop's and the window's margins (p-4, p-5), its proportions kept.
const MAP_MARGIN = 2 * (16 + 20);
// No side longer than this on a big screen (the web's 32rem).
const MAP_MAX = 512;
const MapImage = ({
  source,
  screen,
  sight,
}: {
  source: ImageSourcePropType;
  screen: LayoutRectangle;
  sight?: MapSight;
}) => {
  // Its proportions, those of carte.webp; a portrait's until they are known.
  const asset = Image.resolveAssetSource(source);
  const ratio = asset?.width && asset.height ? asset.width / asset.height : 3 / 5;
  const room = { width: screen.width - MAP_MARGIN, height: screen.height - MAP_MARGIN };
  const w = Math.min(room.width, room.height * ratio, MAP_MAX, MAP_MAX * ratio);
  return (
    <View style={{ width: w, height: w / ratio }}>
      <Image
        source={source}
        accessibilityLabel={sceneText.map}
        style={{ width: w, height: w / ratio, borderRadius: 14 }}
      />
      {/* Where the player is, over it: a white point, two rings rising from it
          in turn (as the web's). */}
      {sight && (
        <Svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          accessibilityLabel={sceneText.mapHere}
          pointerEvents="none"
          style={{ position: "absolute", top: 0, left: 0, width: w, height: w / ratio }}
        >
          <Ripples x={sight.x} y={sight.y} />
          <Circle
            cx={sight.x}
            cy={sight.y}
            r={HERE}
            fill="#ffffff"
            stroke="#000000"
            strokeOpacity={0.75}
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
          />
        </Svg>
      )}
    </View>
  );
};

// An object's actions, in a menu to the right of where it was pressed, or to
// its left (see objectMenuPlace; the web's ObjectMenu has the same). A touch out of it closes it.
const ObjectMenu = ({
  object,
  actions,
  x,
  y,
  screen,
  onClose,
  onAction,
}: {
  object: SceneObject;
  actions: ObjectAction[];
  x: number;
  y: number;
  screen: LayoutRectangle;
  onClose(): void;
  onAction(action: ObjectAction): void;
}) => {
  const [size, setSize] = useState<{ width: number; height: number }>();
  return (
    <View className="absolute inset-0">
      <Pressable className="absolute inset-0" onPress={onClose} accessible={false} />
      <Animated.View
        entering={FadeIn.duration(150)}
        accessibilityLabel={sceneText.actionsOf(object.label)}
        onLayout={(event) => setSize(event.nativeEvent.layout)}
        style={[
          { position: "absolute", minWidth: 160, gap: 4, padding: 6, borderRadius: 24 },
          BOX_STYLE,
          size ? objectMenuPlace({ x, y }, size, screen) : { left: x, top: y, opacity: 0 },
        ]}
      >
        {actions.map((action) => (
          <Choice
            key={action.label}
            label={action.label}
            role="menuitem"
            onPress={() => onAction(action)}
          />
        ))}
      </Animated.View>
    </View>
  );
};

// A choice, as the ring menu's items: a pill, its stroke and its text half
// seen; pressed, lit white (the web's Scene.module.css has the same). Its look
// is a plain style, from its own pressed state: NativeWind's Pressable drops a
// style given as a function.
const Choice = ({
  label,
  role = "button",
  onPress,
}: {
  label: string;
  role?: "button" | "menuitem";
  onPress(): void;
}) => {
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      accessibilityRole={role}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={{
        borderRadius: 999,
        borderWidth: 1,
        paddingHorizontal: 16,
        paddingVertical: 10,
        backgroundColor: pressed ? "#f5f5f4" : "transparent",
        borderColor: pressed ? "#fff" : "rgba(245,245,244,0.3)",
        boxShadow: pressed ? "0 0 14px rgba(255,255,255,0.6)" : undefined,
      }}
    >
      <Text className={`font-serif text-base ${pressed ? "text-stone-950" : "text-stone-100/70"}`}>
        {label}
      </Text>
    </Pressable>
  );
};
