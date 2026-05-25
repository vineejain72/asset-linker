import { useRouter } from "expo-router";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

/**
 * Ad banner placeholder shown to free-tier users.
 *
 * For production: replace the inner content with a real
 * BannerAd from react-native-google-mobile-ads.
 */
export function AdBanner() {
  const router = useRouter();

  return (
    <View style={s.wrapper}>
      <View style={s.adLabel}>
        <Text style={s.adLabelText}>ADVERTISEMENT</Text>
      </View>

      <View style={s.adContent}>
        <View style={s.adTextBlock}>
          <Text style={s.adHeadline}>Upgrade to Pro</Text>
          <Text style={s.adBody}>
            Remove ads · Unlimited analyses · Priority AI
          </Text>
        </View>
        <Pressable
          style={({ pressed }) => [s.adBtn, pressed && s.adBtnPressed]}
          onPress={() => router.push("/upgrade")}
        >
          <Text style={s.adBtnText}>Try Free</Text>
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrapper: {
    marginTop: 20,
    borderWidth: 1,
    borderColor: "rgba(180,140,60,0.15)",
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: "rgba(255,255,255,0.02)",
  },
  adLabel: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.04)",
    alignItems: "center",
  },
  adLabelText: {
    fontSize: 9,
    letterSpacing: 2,
    color: "#3a342a",
    fontFamily: "Inter_500Medium",
  },
  adContent: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  adTextBlock: { flex: 1 },
  adHeadline: {
    fontSize: 13,
    color: "#e8d5a3",
    fontFamily: "Inter_500Medium",
    marginBottom: 2,
  },
  adBody: {
    fontSize: 11,
    color: "#6e6455",
    fontFamily: "Inter_400Regular",
    lineHeight: 16,
  },
  adBtn: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "rgba(180,140,60,0.5)",
    backgroundColor: "rgba(180,140,60,0.12)",
  },
  adBtnPressed: { backgroundColor: "rgba(180,140,60,0.25)" },
  adBtnText: {
    fontSize: 12,
    color: "#b8943c",
    fontFamily: "Inter_500Medium",
    letterSpacing: 0.5,
  },
});
