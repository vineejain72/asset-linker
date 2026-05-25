import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";

const PRO_KEY = "career_pro_v1";
const USAGE_PREFIX = "career_usage_v1_";
export const FREE_DAILY_LIMIT = 3;

function todayKey() {
  return USAGE_PREFIX + new Date().toISOString().slice(0, 10);
}

export function useProStatus() {
  const [isPro, setIsPro] = useState(false);
  const [usageToday, setUsageToday] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [proRaw, usageRaw] = await Promise.all([
        AsyncStorage.getItem(PRO_KEY),
        AsyncStorage.getItem(todayKey()),
      ]);
      setIsPro(proRaw === "true");
      setUsageToday(usageRaw ? parseInt(usageRaw, 10) : 0);
    } catch {
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const incrementUsage = useCallback(async () => {
    const next = usageToday + 1;
    setUsageToday(next);
    await AsyncStorage.setItem(todayKey(), String(next));
  }, [usageToday]);

  const activatePro = useCallback(async () => {
    setIsPro(true);
    await AsyncStorage.setItem(PRO_KEY, "true");
  }, []);

  const deactivatePro = useCallback(async () => {
    setIsPro(false);
    await AsyncStorage.removeItem(PRO_KEY);
  }, []);

  const canAnalyze = isPro || usageToday < FREE_DAILY_LIMIT;
  const remaining = isPro ? null : Math.max(0, FREE_DAILY_LIMIT - usageToday);

  return {
    isPro,
    loading,
    usageToday,
    canAnalyze,
    remaining,
    incrementUsage,
    activatePro,
    deactivatePro,
  };
}
