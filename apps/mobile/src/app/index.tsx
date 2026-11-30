import { type GameId, games } from "@esquisse/content";
import { type GameImages, gameImages } from "@esquisse/content/worlds/images.ts";
import { APP_NAME, type GameData, gameSummary, TAGLINE } from "@esquisse/engine";
import { Link } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  Image,
  type ImageSourcePropType,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

const IMAGES: Record<string, GameImages<ImageSourcePropType>> = gameImages;

// The cover's shade, from clear at the top to black under the text.
const Shade = () => (
  <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
    <Defs>
      <LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0.25" stopColor="#000" stopOpacity="0" />
        <Stop offset="0.6" stopColor="#000" stopOpacity="0.6" />
        <Stop offset="1" stopColor="#000" stopOpacity="1" />
      </LinearGradient>
    </Defs>
    <Rect width="100%" height="100%" fill="url(#shade)" />
  </Svg>
);

// Same screen as the web home page (apps/web/app/page.tsx): the games, each one
// to play from its first scene, a card with its first scene's background as its
// cover, its title, the start of its intro.
export default function Home() {
  const ids = Object.keys(games) as GameId[];
  return (
    <SafeAreaView className="flex-1 bg-stone-950">
      <StatusBar style="light" />
      <ScrollView contentContainerClassName="px-5 pt-12 pb-16">
        <Text className="text-xs font-medium uppercase tracking-[4px] text-stone-400">
          {ids.length} {ids.length === 1 ? "world" : "worlds"}
        </Text>
        <Text className="mt-3 font-serif text-5xl font-semibold text-stone-100">{APP_NAME}</Text>
        <Text className="mt-3 text-lg text-stone-300">{TAGLINE}</Text>
        {ids.map((id) => {
          const { game, scenes }: GameData = games[id];
          const cover = IMAGES[id]?.scenes[game.start]?.background;
          const intro = scenes[game.start]?.scene.intro;
          return (
            <Link key={id} href={`/game/${id}`} asChild>
              <Pressable className="mt-8 aspect-[4/5] justify-end overflow-hidden rounded-2xl border border-white/10 bg-stone-900 active:opacity-80">
                {cover && (
                  <Image source={cover} resizeMode="cover" style={StyleSheet.absoluteFill} />
                )}
                <Shade />
                <View className="p-6">
                  <Text className="font-serif text-3xl font-semibold text-stone-100">
                    {game.title}
                  </Text>
                  {intro && (
                    <Text numberOfLines={3} className="mt-2 text-sm leading-5 text-stone-300">
                      {intro}
                    </Text>
                  )}
                  <View className="mt-5 flex-row items-center justify-between gap-4">
                    <Text className="shrink text-xs text-stone-400">{gameSummary(games[id])}</Text>
                    <View className="rounded-full bg-white px-4 py-2">
                      <Text className="text-sm font-semibold text-stone-950">Play →</Text>
                    </View>
                  </View>
                </View>
              </Pressable>
            </Link>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}
