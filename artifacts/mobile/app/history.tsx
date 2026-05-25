import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useHistory, type HistoryEntry } from "@/hooks/useHistory";

const MODE_LABELS: Record<string, string> = {
  resume: "Resume",
  coverLetter: "Cover Letter",
  ats: "ATS Check",
};

const MODE_COLORS: Record<string, string> = {
  resume: "rgba(100,160,100,0.25)",
  coverLetter: "rgba(180,140,60,0.25)",
  ats: "rgba(100,140,200,0.25)",
};

const MODE_TEXT: Record<string, string> = {
  resume: "#8fc88f",
  coverLetter: "#e8d5a3",
  ats: "#8fb4e8",
};

function formatDate(ts: number) {
  const d = new Date(ts);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday = d.toDateString() === yesterday.toDateString();

  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (isToday) return `Today · ${time}`;
  if (isYesterday) return `Yesterday · ${time}`;
  return (
    d.toLocaleDateString([], { month: "short", day: "numeric" }) + ` · ${time}`
  );
}

function EntryCard({
  entry,
  onDelete,
}: {
  entry: HistoryEntry;
  onDelete: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await Clipboard.setStringAsync(entry.content);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDelete = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onDelete();
  };

  return (
    <View style={styles.card}>
      <Pressable
        style={styles.cardHeader}
        onPress={() => setExpanded((v) => !v)}
      >
        <View style={styles.cardMeta}>
          <View
            style={[
              styles.modeBadge,
              { backgroundColor: MODE_COLORS[entry.mode] },
            ]}
          >
            <Text
              style={[styles.modeBadgeText, { color: MODE_TEXT[entry.mode] }]}
            >
              {MODE_LABELS[entry.mode] ?? entry.mode}
            </Text>
          </View>
          <Text style={styles.cardDate}>{formatDate(entry.createdAt)}</Text>
        </View>

        <View style={styles.cardRow}>
          <Text style={styles.cardSnippet} numberOfLines={expanded ? 0 : 2}>
            {entry.resumeSnippet}
          </Text>
          <Pressable style={styles.deleteBtn} onPress={handleDelete} hitSlop={8}>
            <Text style={styles.deleteBtnText}>✕</Text>
          </Pressable>
        </View>

        {!expanded && (
          <Text style={styles.expandHint}>Tap to view full result</Text>
        )}
      </Pressable>

      {expanded && (
        <View style={styles.cardBody}>
          <View style={styles.divider} />
          <ScrollView
            style={styles.resultScroll}
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.resultText} selectable>
              {entry.content}
            </Text>
          </ScrollView>
          <View style={styles.cardActions}>
            <Pressable style={styles.actionBtn} onPress={handleCopy}>
              <Text style={styles.actionBtnText}>
                {copied ? "Copied!" : "Copy"}
              </Text>
            </Pressable>
            <Pressable
              style={styles.collapseBtn}
              onPress={() => setExpanded(false)}
            >
              <Text style={styles.collapseBtnText}>Collapse</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

export default function HistoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { entries, loading, removeEntry, clearAll, reload } = useHistory();
  const [confirmClear, setConfirmClear] = useState(false);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload])
  );

  const webTop = Platform.OS === "web" ? 67 : 0;
  const webBottom = Platform.OS === "web" ? 34 : 0;

  const handleClearAll = async () => {
    if (!confirmClear) {
      setConfirmClear(true);
      setTimeout(() => setConfirmClear(false), 3000);
      return;
    }
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    await clearAll();
    setConfirmClear(false);
  };

  return (
    <View
      style={[styles.root, { backgroundColor: "#0d0d0d" }]}
    >
      {/* Header */}
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + 16 + webTop },
        ]}
      >
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>← Back</Text>
        </Pressable>

        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>History</Text>
          <Text style={styles.headerSub}>
            {entries.length === 0
              ? "No analyses yet"
              : `${entries.length} saved ${entries.length === 1 ? "analysis" : "analyses"}`}
          </Text>
        </View>

        {entries.length > 0 && (
          <Pressable style={styles.clearBtn} onPress={handleClearAll}>
            <Text
              style={[
                styles.clearBtnText,
                confirmClear && styles.clearBtnTextConfirm,
              ]}
            >
              {confirmClear ? "Confirm?" : "Clear all"}
            </Text>
          </Pressable>
        )}
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color="#6e6455" />
        </View>
      ) : entries.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.emptyIcon}>◈</Text>
          <Text style={styles.emptyTitle}>No history yet</Text>
          <Text style={styles.emptyText}>
            Run an analysis on the main screen and it will appear here.
          </Text>
        </View>
      ) : (
        <ScrollView
          style={styles.list}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: insets.bottom + 32 + webBottom },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {entries.map((entry) => (
            <EntryCard
              key={entry.id}
              entry={entry}
              onDelete={() => removeEntry(entry.id)}
            />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.05)",
    gap: 12,
  },
  backBtn: {
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  backBtnText: {
    color: "#b8943c",
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },
  headerCenter: {
    flex: 1,
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 17,
    color: "#e8dcc8",
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.2,
  },
  headerSub: {
    fontSize: 11,
    color: "#4a4035",
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  clearBtn: {
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  clearBtnText: {
    fontSize: 12,
    color: "#6e6455",
    fontFamily: "Inter_400Regular",
  },
  clearBtnTextConfirm: {
    color: "#c07070",
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
    gap: 12,
  },
  emptyIcon: {
    fontSize: 36,
    color: "#3a342a",
  },
  emptyTitle: {
    fontSize: 16,
    color: "#6e6455",
    fontFamily: "Inter_500Medium",
  },
  emptyText: {
    fontSize: 13,
    color: "#4a4035",
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 20,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 12,
  },
  card: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.02)",
    overflow: "hidden",
  },
  cardHeader: {
    padding: 16,
  },
  cardMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 8,
  },
  modeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  modeBadgeText: {
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.5,
  },
  cardDate: {
    fontSize: 11,
    color: "#4a4035",
    fontFamily: "Inter_400Regular",
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  cardSnippet: {
    flex: 1,
    fontSize: 12,
    color: "#6e6455",
    fontFamily: "Inter_400Regular",
    lineHeight: 18,
  },
  deleteBtn: {
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  deleteBtnText: {
    fontSize: 13,
    color: "#3a342a",
    fontFamily: "Inter_400Regular",
  },
  expandHint: {
    fontSize: 10,
    color: "#3a342a",
    fontFamily: "Inter_400Regular",
    marginTop: 8,
    letterSpacing: 0.5,
  },
  cardBody: {
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  divider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.06)",
    marginBottom: 14,
  },
  resultScroll: {
    maxHeight: 320,
  },
  resultText: {
    fontSize: 13,
    lineHeight: 22,
    color: "#b8ac98",
    fontFamily: "Inter_400Regular",
  },
  cardActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.05)",
  },
  actionBtn: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 6,
    paddingVertical: 7,
    paddingHorizontal: 14,
  },
  actionBtnText: {
    fontSize: 11,
    color: "#6e6455",
    fontFamily: "Inter_500Medium",
    letterSpacing: 0.8,
  },
  collapseBtn: {
    borderWidth: 1,
    borderColor: "rgba(180,140,60,0.2)",
    borderRadius: 6,
    paddingVertical: 7,
    paddingHorizontal: 14,
  },
  collapseBtnText: {
    fontSize: 11,
    color: "#8a7a5a",
    fontFamily: "Inter_500Medium",
    letterSpacing: 0.8,
  },
});
