import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useProStatus } from "@/hooks/useProStatus";

const FEATURES = [
  { icon: "∞", label: "Unlimited daily analyses" },
  { icon: "✕", label: "No ads, ever" },
  { icon: "⚡", label: "Priority AI processing" },
  { icon: "◎", label: "Photo resume scanning" },
  { icon: "⊞", label: "Full history, unlimited saves" },
  { icon: "↗", label: "Cover letters & ATS checks" },
];

const PLANS = [
  {
    id: "monthly",
    label: "Monthly",
    price: "$4.99",
    period: "/month",
    badge: null,
  },
  {
    id: "yearly",
    label: "Yearly",
    price: "$29.99",
    period: "/year",
    badge: "SAVE 50%",
  },
];

export default function UpgradeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { isPro, activatePro, deactivatePro } = useProStatus();
  const [selectedPlan, setSelectedPlan] = useState("yearly");
  const [purchasing, setPurchasing] = useState(false);

  const handlePurchase = async () => {
    setPurchasing(true);
    /**
     * TODO for production:
     * Replace this with a real RevenueCat or Stripe purchase flow.
     * e.g. Purchases.purchasePackage(package) from react-native-purchases
     * then call activatePro() after a successful purchase.
     */
    await new Promise((r) => setTimeout(r, 1500)); // simulate network
    await activatePro();
    setPurchasing(false);
    Alert.alert(
      "Welcome to Pro!",
      "You now have unlimited analyses and no ads.",
      [{ text: "Let's go", onPress: () => router.back() }]
    );
  };

  const handleRestore = async () => {
    /**
     * TODO for production:
     * Call Purchases.restorePurchases() from react-native-purchases
     * and check entitlements to verify Pro status.
     */
    Alert.alert(
      "No purchase found",
      "We couldn't find a previous purchase on this account."
    );
  };

  const handleManage = async () => {
    await deactivatePro();
    Alert.alert("Pro deactivated", "Switched back to free tier.");
  };

  const webTop = 67;

  return (
    <View style={[s.root]}>
      {/* Header */}
      <View style={[s.header, { paddingTop: insets.top + 16 + webTop }]}>
        <Pressable style={s.backBtn} onPress={() => router.back()}>
          <Text style={s.backBtnText}>← Back</Text>
        </Pressable>
        <View style={s.crownBadge}>
          <Text style={s.crownIcon}>✦</Text>
        </View>
        <Text style={s.title}>AI Career Suite Pro</Text>
        <Text style={s.subtitle}>
          Land more interviews. Faster.
        </Text>
      </View>

      <ScrollView
        style={s.scroll}
        contentContainerStyle={[
          s.scrollContent,
          { paddingBottom: insets.bottom + 32 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Features */}
        <View style={s.featuresCard}>
          {FEATURES.map((f) => (
            <View key={f.label} style={s.featureRow}>
              <Text style={s.featureIcon}>{f.icon}</Text>
              <Text style={s.featureText}>{f.label}</Text>
            </View>
          ))}
        </View>

        {/* Plan selector */}
        {!isPro && (
          <>
            <Text style={s.planLabel}>CHOOSE YOUR PLAN</Text>
            <View style={s.planRow}>
              {PLANS.map((plan) => (
                <Pressable
                  key={plan.id}
                  style={[
                    s.planCard,
                    selectedPlan === plan.id && s.planCardActive,
                  ]}
                  onPress={() => setSelectedPlan(plan.id)}
                >
                  {plan.badge && (
                    <View style={s.planBadge}>
                      <Text style={s.planBadgeText}>{plan.badge}</Text>
                    </View>
                  )}
                  <Text style={s.planCardLabel}>{plan.label}</Text>
                  <Text style={s.planCardPrice}>{plan.price}</Text>
                  <Text style={s.planCardPeriod}>{plan.period}</Text>
                </Pressable>
              ))}
            </View>

            {/* CTA */}
            <Pressable
              style={({ pressed }) => [
                s.ctaBtn,
                pressed && !purchasing && s.ctaBtnPressed,
                purchasing && s.ctaBtnDisabled,
              ]}
              onPress={handlePurchase}
              disabled={purchasing}
            >
              {purchasing ? (
                <View style={s.loadingRow}>
                  <ActivityIndicator color="#0d0d0d" size="small" />
                  <Text style={[s.ctaBtnText, { color: "#5a4e30" }]}>
                    Processing...
                  </Text>
                </View>
              ) : (
                <Text style={s.ctaBtnText}>
                  Start Free Trial · 7 days free
                </Text>
              )}
            </Pressable>

            <Text style={s.fine}>
              Cancel anytime. No charge during trial.
            </Text>

            <Pressable style={s.restoreBtn} onPress={handleRestore}>
              <Text style={s.restoreBtnText}>Restore previous purchase</Text>
            </Pressable>
          </>
        )}

        {/* Already Pro */}
        {isPro && (
          <View style={s.proActiveCard}>
            <Text style={s.proActiveIcon}>✦</Text>
            <Text style={s.proActiveTitle}>You're on Pro</Text>
            <Text style={s.proActiveSub}>
              Unlimited analyses · No ads · Full access
            </Text>
            <Pressable style={s.manageBtn} onPress={handleManage}>
              <Text style={s.manageBtnText}>Downgrade to Free</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0d0d0d" },
  header: {
    paddingHorizontal: 24,
    paddingBottom: 24,
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.04)",
    position: "relative",
  },
  backBtn: {
    position: "absolute",
    left: 20,
    top: 76,
  },
  backBtnText: {
    fontSize: 13,
    color: "#6e6455",
    fontFamily: "Inter_400Regular",
  },
  crownBadge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(180,140,60,0.12)",
    borderWidth: 1,
    borderColor: "rgba(180,140,60,0.3)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  crownIcon: { fontSize: 22, color: "#b8943c" },
  title: {
    fontSize: 22,
    color: "#e8dcc8",
    fontFamily: "Inter_600SemiBold",
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 13,
    color: "#6e6455",
    fontFamily: "Inter_400Regular",
  },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 24 },
  featuresCard: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
    borderRadius: 10,
    padding: 18,
    backgroundColor: "rgba(255,255,255,0.02)",
    gap: 14,
    marginBottom: 28,
  },
  featureRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  featureIcon: { fontSize: 16, color: "#b8943c", width: 22, textAlign: "center" },
  featureText: {
    fontSize: 14,
    color: "#c8bca8",
    fontFamily: "Inter_400Regular",
  },
  planLabel: {
    fontSize: 10,
    letterSpacing: 2,
    color: "#6e6455",
    fontFamily: "Inter_500Medium",
    marginBottom: 12,
  },
  planRow: { flexDirection: "row", gap: 12, marginBottom: 20 },
  planCard: {
    flex: 1,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    borderRadius: 10,
    padding: 16,
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.02)",
    position: "relative",
    overflow: "hidden",
  },
  planCardActive: {
    borderColor: "rgba(180,140,60,0.5)",
    backgroundColor: "rgba(180,140,60,0.07)",
  },
  planBadge: {
    position: "absolute",
    top: 0,
    right: 0,
    backgroundColor: "#b8943c",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderBottomLeftRadius: 6,
  },
  planBadgeText: {
    fontSize: 9,
    color: "#0d0d0d",
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.5,
  },
  planCardLabel: {
    fontSize: 11,
    color: "#6e6455",
    fontFamily: "Inter_500Medium",
    letterSpacing: 0.5,
    marginBottom: 8,
    marginTop: 8,
  },
  planCardPrice: {
    fontSize: 24,
    color: "#e8d5a3",
    fontFamily: "Inter_600SemiBold",
  },
  planCardPeriod: {
    fontSize: 11,
    color: "#6e6455",
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  ctaBtn: {
    borderRadius: 8,
    paddingVertical: 15,
    alignItems: "center",
    backgroundColor: "#b8943c",
    marginBottom: 10,
  },
  ctaBtnPressed: { backgroundColor: "#a07830" },
  ctaBtnDisabled: { backgroundColor: "#5a4e30" },
  loadingRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  ctaBtnText: {
    fontSize: 14,
    color: "#0d0d0d",
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.3,
  },
  fine: {
    fontSize: 11,
    color: "#3a342a",
    textAlign: "center",
    fontFamily: "Inter_400Regular",
    marginBottom: 16,
  },
  restoreBtn: { alignItems: "center", paddingVertical: 8 },
  restoreBtnText: {
    fontSize: 12,
    color: "#4a4035",
    fontFamily: "Inter_400Regular",
    textDecorationLine: "underline",
  },
  proActiveCard: {
    borderWidth: 1,
    borderColor: "rgba(180,140,60,0.2)",
    borderRadius: 10,
    padding: 24,
    alignItems: "center",
    backgroundColor: "rgba(180,140,60,0.05)",
    gap: 8,
  },
  proActiveIcon: { fontSize: 28, color: "#b8943c" },
  proActiveTitle: {
    fontSize: 18,
    color: "#e8d5a3",
    fontFamily: "Inter_600SemiBold",
  },
  proActiveSub: {
    fontSize: 12,
    color: "#6e6455",
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 18,
  },
  manageBtn: {
    marginTop: 12,
    paddingVertical: 8,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    borderRadius: 6,
  },
  manageBtnText: {
    fontSize: 12,
    color: "#4a4035",
    fontFamily: "Inter_400Regular",
  },
});
