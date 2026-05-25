import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";

export type AnalysisMode = "resume" | "coverLetter" | "ats";

export interface HistoryEntry {
  id: string;
  mode: AnalysisMode;
  resumeSnippet: string;
  content: string;
  createdAt: number;
}

const STORAGE_KEY = "career_history_v1";
const MAX_ENTRIES = 50;

export function useHistory() {
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) setEntries(JSON.parse(raw));
    } catch {
      // silently ignore parse errors
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const saveEntry = useCallback(
    async (entry: Omit<HistoryEntry, "id" | "createdAt">) => {
      const newEntry: HistoryEntry = {
        ...entry,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: Date.now(),
      };
      setEntries((prev) => {
        const updated = [newEntry, ...prev].slice(0, MAX_ENTRIES);
        AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated)).catch(
          () => {}
        );
        return updated;
      });
      return newEntry;
    },
    []
  );

  const removeEntry = useCallback(async (id: string) => {
    setEntries((prev) => {
      const updated = prev.filter((e) => e.id !== id);
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated)).catch(
        () => {}
      );
      return updated;
    });
  }, []);

  const clearAll = useCallback(async () => {
    setEntries([]);
    await AsyncStorage.removeItem(STORAGE_KEY);
  }, []);

  return { entries, loading, saveEntry, removeEntry, clearAll, reload: load };
}
