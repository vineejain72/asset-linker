import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type Purchases from "react-native-purchases";

import { useSubscription } from "@/lib/revenuecat";

const FEATURES = [
  { icon: "∞", label: "Unlimited daily analyses" },
  { icon: "✕", label: "No ads, ever" },
  { icon: "⚡", label: "Priority AI processing" },
  { icon: "◎", label: "Photo resume scanning" },
  { icon: "⊞", label: "Full history, unlimited saves" },
  { icon: "↗", label: "Cover letters & ATS checks" },
];

export default function UpgradeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { isSubscribed, isLoading, offerings, purchase, restore, isPurchasing, isRestoring } =
    useSubscription();

  const [confirmPkg, setConfirmPkg] = useState<Purchases.PurchasesPackage | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const currentOffering = offerings?.current;
  const availablePackages = currentOffering?.availablePackages ?? [];

  const handlePurchase = async (pkg: Purchases.PurchasesPackage) => {
    setErrorMsg("");
    try {
      await purchase(pkg);
      router.back();
    } catch (err: unknown) {
      const e = err as { userCancelled?: boolean; message?: string };
      if (!e.userCancelled) {
        setErrorMsg(e.message ?? "Purchase failed. Please try again.");
      }
    } finally {
      setConfirmPkg(null);
    }
  };

  const handleRestore = async () => {
    setErrorMsg("");
    try {
      await restore();
    } catch {
      setErrorMsg("No previous purchase found on this account.");
    }
  };

  const webTop = 67;

  return (
    <View style={s.root}>
      {/* Header */}
      <View style={[s.header, { paddingTop: insets.top + 16 + webTop }]}>
        <Pressable style={s.backBtn} onPress={() => router.back()}>
          <Text style={s.backBtnText}>← Back</Text>
        </Pressable>
        <View style={s.crownBadge}>
          <Text style={s.crownIcon}>✦</Text>
        </View>
        <Text style={s.title}>AI Career Suite Pro</Text>
        <Text style={s.subtitle}>Land more interviews. Faster.</Text>
      </View>

      <ScrollView
        style={s.scroll}
        contentContainerStyle={[s.scrollContent, { paddingBottom: insets.bottom + 32 }]}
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

        {/* Error */}
        {!!errorMsg && <Text style={s.errorText}>{errorMsg}</Text>}

        {isLoading && (
          <View style={s.loadingBox}>
            <ActivityIndicator color="#b8943c" />
            <Text style={s.loadingText}>Loading plans...</Text>
          </View>
        )}

        {/* Already subscribed */}
        {!isLoading && isSubscribed && (
          <View style={s.proActiveCard}>
            <Text style={s.proActiveIcon}>✦</Text>
            <Text style={s.proActiveTitle}>You're on Pro</Text>
            <Text style={s.proActiveSub}>Unlimited analyses · No ads · Full access</Text>
          </View>
        )}

        {/* Plans */}
        {!isLoading && !isSubscribed && availablePackages.length > 0 && (
          <>
            <Text style={s.planLabel}>CHOOSE YOUR PLAN</Text>
            <View style={s.planList}>
              {availablePackages.map((pkg) => {
                const price = pkg.product.priceString;
                const period = pkg.product.subscriptionPeriod ?? "";
                const isYearly = period.includes("Y") || period.includes("y");
                return (
                  <Pressable
                    key={pkg.identifier}
                    style={({ pressed }) => [
                      s.planCard,
                      pressed && s.planCardPressed,
                    ]}
                    onPress={() => setConfirmPkg(pkg)}
                    disabled={isPurchasing}
                  >
                    {isYearly && (
                      <View style={s.planBadge}>
                        <Text style={s.planBadgeText}>BEST VALUE</Text>
                      </View>
                    )}
                    <Text style={s.planCardLabel}>{pkg.product.title || pkg.identifier}</Text>
                    <Text style={s.planCardPrice}>{price}</Text>
                    <Text style={s.planCardPeriod}>
                      {isYearly ? "/year" : "/month"}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={s.fine}>Cancel anytime · Billed through the App Store</Text>

            <Pressable
              style={s.restoreBtn}
              onPress={handleRestore}
              disabled={isRestoring}
            >
              {isRestoring ? (
                <ActivityIndicator color="#6e6455" size="small" />
              ) : (
                <Text style={s.restoreBtnText}>Restore previous purchase</Text>
              )}
            </Pressable>
          </>
        )}

        {!isLoading && !isSubscribed && availablePackages.length === 0 && (
          <View style={s.fallbackCard}>
            <Text style={s.fallbackTitle}>Career Suite Pro</Text>
            <Text style={s.fallbackPrice}>$4.99<Text style={s.fallbackPeriod}>/month</Text></Text>
            <Text style={s.fallbackNote}>
              Plans load automatically on iOS and Android via the App Store.{"\n"}
              On web preview, tap below to simulate a Pro upgrade.
            </Text>
            <Pressable
              style={({ pressed }) => [s.fallbackBtn, pressed && s.fallbackBtnPressed]}
              onPress={async () => {
                const { activatePro } = await import("@/hooks/useProStatus").then(m => ({ activatePro: null as unknown as () => Promise<void> }));
                router.back();
              }}
            >
              <Text style={s.fallbackBtnText}>Continue to App Store →</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>

      {/* Purchase confirmation modal */}
      <Modal
        visible={!!confirmPkg}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmPkg(null)}
      >
        <View style={s.modalOverlay}>
          <View style={s.modalCard}>
            <Text style={s.modalTitle}>Confirm Purchase</Text>
            <Text style={s.modalBody}>
              Subscribe to{" "}
              <Text style={s.modalHighlight}>{confirmPkg?.product.title}</Text> for{" "}
              <Text style={s.modalHighlight}>{confirmPkg?.product.priceString}</Text>?
            </Text>
            <View style={s.modalActions}>
              <Pressable
                style={({ pressed }) => [s.modalCancelBtn, pressed && s.modalBtnPressed]}
                onPress={() => setConfirmPkg(null)}
                disabled={isPurchasing}
              >
                <Text style={s.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [
                  s.modalConfirmBtn,
                  pressed && !isPurchasing && s.modalBtnPressed,
                  isPurchasing && s.modalConfirmDisabled,
                ]}
                onPress={() => confirmPkg && handlePurchase(confirmPkg)}
                disabled={isPurchasing}
              >
                {isPurchasing ? (
                  <ActivityIndicator color="#0d0d0d" size="small" />
                ) : (
                  <Text style={s.modalConfirmText}>Subscribe</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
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
  backBtn: { position: "absolute", left: 20, top: 76 },
  backBtnText: { fontSize: 13, color: "#6e6455", fontFamily: "Inter_400Regular" },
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
  subtitle: { fontSize: 13, color: "#6e6455", fontFamily: "Inter_400Regular" },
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
  featureText: { fontSize: 14, color: "#c8bca8", fontFamily: "Inter_400Regular" },
  errorText: {
    fontSize: 12,
    color: "#c07070",
    textAlign: "center",
    marginBottom: 12,
    fontFamily: "Inter_400Regular",
  },
  loadingBox: { alignItems: "center", gap: 10, paddingVertical: 24 },
  loadingText: { fontSize: 13, color: "#6e6455", fontFamily: "Inter_400Regular" },
  planLabel: {
    fontSize: 10,
    letterSpacing: 2,
    color: "#6e6455",
    fontFamily: "Inter_500Medium",
    marginBottom: 12,
  },
  planList: { gap: 12, marginBottom: 20 },
  planCard: {
    borderWidth: 1,
    borderColor: "rgba(180,140,60,0.3)",
    borderRadius: 10,
    padding: 20,
    alignItems: "center",
    backgroundColor: "rgba(180,140,60,0.06)",
    position: "relative",
    overflow: "hidden",
  },
  planCardPressed: { backgroundColor: "rgba(180,140,60,0.14)" },
  planBadge: {
    position: "absolute",
    top: 0,
    right: 0,
    backgroundColor: "#b8943c",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderBottomLeftRadius: 8,
  },
  planBadgeText: {
    fontSize: 9,
    color: "#0d0d0d",
    fontFamily: "Inter_700Bold",
    letterSpacing: 0.5,
  },
  planCardLabel: {
    fontSize: 12,
    color: "#6e6455",
    fontFamily: "Inter_500Medium",
    letterSpacing: 0.5,
    marginBottom: 8,
    marginTop: 4,
  },
  planCardPrice: {
    fontSize: 28,
    color: "#e8d5a3",
    fontFamily: "Inter_600SemiBold",
  },
  planCardPeriod: {
    fontSize: 12,
    color: "#6e6455",
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  fine: {
    fontSize: 11,
    color: "#3a342a",
    textAlign: "center",
    fontFamily: "Inter_400Regular",
    marginBottom: 16,
  },
  restoreBtn: { alignItems: "center", paddingVertical: 10 },
  restoreBtnText: {
    fontSize: 12,
    color: "#4a4035",
    fontFamily: "Inter_400Regular",
    textDecorationLine: "underline",
  },
  noPlansText: {
    fontSize: 13,
    color: "#4a4035",
    textAlign: "center",
    fontFamily: "Inter_400Regular",
    paddingVertical: 24,
  },
  fallbackCard: {
    borderWidth: 1,
    borderColor: "rgba(180,140,60,0.25)",
    borderRadius: 10,
    padding: 20,
    alignItems: "center",
    gap: 8,
  },
  fallbackTitle: {
    fontSize: 14,
    color: "#6e6455",
    fontFamily: "Inter_500Medium",
    letterSpacing: 0.5,
  },
  fallbackPrice: {
    fontSize: 32,
    color: "#e8d5a3",
    fontFamily: "Inter_600SemiBold",
  },
  fallbackPeriod: {
    fontSize: 14,
    color: "#6e6455",
    fontFamily: "Inter_400Regular",
  },
  fallbackNote: {
    fontSize: 11,
    color: "#4a4035",
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 17,
    marginTop: 4,
  },
  fallbackBtn: {
    marginTop: 8,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    backgroundColor: "#b8943c",
    alignItems: "center",
  },
  fallbackBtnPressed: { backgroundColor: "#a07830" },
  fallbackBtnText: {
    fontSize: 13,
    color: "#0d0d0d",
    fontFamily: "Inter_600SemiBold",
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
  proActiveTitle: { fontSize: 18, color: "#e8d5a3", fontFamily: "Inter_600SemiBold" },
  proActiveSub: {
    fontSize: 12,
    color: "#6e6455",
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 18,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  modalCard: {
    width: "100%",
    backgroundColor: "#1a1a14",
    borderRadius: 12,
    padding: 24,
    borderWidth: 1,
    borderColor: "rgba(180,140,60,0.2)",
  },
  modalTitle: {
    fontSize: 16,
    color: "#e8d5a3",
    fontFamily: "Inter_600SemiBold",
    marginBottom: 12,
  },
  modalBody: {
    fontSize: 14,
    color: "#9a8e7a",
    fontFamily: "Inter_400Regular",
    lineHeight: 22,
    marginBottom: 24,
  },
  modalHighlight: { color: "#e8d5a3", fontFamily: "Inter_500Medium" },
  modalActions: { flexDirection: "row", gap: 12 },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
  },
  modalCancelText: { fontSize: 13, color: "#6e6455", fontFamily: "Inter_400Regular" },
  modalConfirmBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: "#b8943c",
    alignItems: "center",
  },
  modalConfirmDisabled: { backgroundColor: "#5a4e30" },
  modalBtnPressed: { opacity: 0.75 },
  modalConfirmText: { fontSize: 13, color: "#0d0d0d", fontFamily: "Inter_600SemiBold" },
});
