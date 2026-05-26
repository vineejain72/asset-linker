import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAnalyzeCareer, useFetchJob } from "@workspace/api-client-react";
import { AdBanner } from "@/components/AdBanner";
import { useHistory } from "@/hooks/useHistory";
import { FREE_DAILY_LIMIT, useProStatus } from "@/hooks/useProStatus";
import { useSubscription } from "@/lib/revenuecat";


type Mode = "resume" | "coverLetter" | "ats";

const MODES: { key: Mode; label: string }[] = [
  { key: "resume", label: "Resume" },
  { key: "coverLetter", label: "Cover Letter" },
  { key: "ats", label: "ATS Check" },
];

const MODE_META: Record<
  Mode,
  { inputLabel: string; inputPlaceholder: string; hint: string; title: string }
> = {
  resume: {
    title: "Resume Analyzer",
    inputLabel: "YOUR RESUME",
    inputPlaceholder: "Paste your resume text here, or add a photo below...",
    hint: "Get a match score, strengths, gaps, and bullet rewrites",
  },
  coverLetter: {
    title: "Cover Letter Writer",
    inputLabel: "YOUR BACKGROUND",
    inputPlaceholder: "Paste your background, or add a photo of your resume...",
    hint: "Generate a tailored cover letter from your background",
  },
  ats: {
    title: "ATS Optimizer",
    inputLabel: "YOUR RESUME",
    inputPlaceholder: "Paste your resume text here, or add a photo below...",
    hint: "Get your ATS score, keyword gaps, and top fixes",
  },
};

interface ResumePhoto {
  uri: string;
  base64: string;
  mimeType: string;
}

export default function CareerToolScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("resume");
  const [resumeText, setResumeText] = useState("");
  const [jobDesc, setJobDesc] = useState("");
  const [resumePhoto, setResumePhoto] = useState<ResumePhoto | null>(null);
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const [jobUrl, setJobUrl] = useState("");
  const [fetchJobError, setFetchJobError] = useState("");

  const { mutateAsync: analyzeCareer, isPending } = useAnalyzeCareer();
  const { mutateAsync: fetchJob, isPending: isFetchingJob } = useFetchJob();
  const { saveEntry } = useHistory();
  const { isSubscribed } = useSubscription();
  // Local usage tracking — RevenueCat subscription overrides the daily limit
  const { canAnalyze: localCanAnalyze, remaining, incrementUsage } = useProStatus();
  const isPro = isSubscribed;
  const canAnalyze = isSubscribed || localCanAnalyze;
  const meta = MODE_META[mode];

  const handleModeChange = (newMode: Mode) => {
    setMode(newMode);
    setResult("");
    setError("");
  };

  const handleAnalyze = async () => {
    if (!canAnalyze) {
      router.push("/upgrade");
      return;
    }

    const hasText = resumeText.trim().length > 0;
    const hasPhoto = resumePhoto !== null;

    if (!hasText && !hasPhoto) {
      setError("Add a resume photo or paste your resume text before analyzing.");
      return;
    }
    if (!jobDesc.trim()) {
      setError("Please paste the job description before analyzing.");
      return;
    }

    setError("");
    setResult("");
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      const data = await analyzeCareer({
        data: {
          mode,
          jobDesc,
          ...(hasText ? { resumeText } : {}),
          ...(hasPhoto
            ? {
                resumeImageBase64: resumePhoto!.base64,
                resumeImageMimeType: resumePhoto!.mimeType,
              }
            : {}),
        },
      });
      setResult(data.content);
      await Promise.all([
        incrementUsage(),
        saveEntry({
          mode,
          resumeSnippet: hasText
            ? resumeText.slice(0, 120).trim()
            : "[Photo resume]",
          content: data.content,
        }),
      ]);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      setError("Something went wrong. Please try again.");
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  };

  const handleCopy = async () => {
    await Clipboard.setStringAsync(result);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleReset = () => {
    setResult("");
    setError("");
  };

  const handleFetchJob = async () => {
    if (!jobUrl.trim()) return;
    setFetchJobError("");
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      const data = await fetchJob({ data: { url: jobUrl.trim() } });
      setJobDesc(data.jobDescription);
      setJobUrl("");
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err: unknown) {
      const msg =
        err &&
        typeof err === "object" &&
        "response" in err &&
        (err as { response?: { data?: { error?: string } } }).response?.data?.error
          ? (err as { response: { data: { error: string } } }).response.data.error
          : "Could not fetch that URL. Try pasting the job description manually.";
      setFetchJobError(msg);
    }
  };

  const pickImage = async (asset: ImagePicker.ImagePickerAsset) => {
    if (!asset.base64) {
      Alert.alert("Error", "Could not read image data. Please try again.");
      return;
    }
    setResumePhoto({
      uri: asset.uri,
      base64: asset.base64,
      mimeType: asset.mimeType ?? "image/jpeg",
    });
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handlePickFromGallery = async () => {
    if (Platform.OS !== "web") {
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission needed",
          "Please allow access to your photo library."
        );
        return;
      }
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      allowsMultipleSelection: false,
      quality: 0.7,
      base64: true,
    });
    if (result.canceled || !result.assets[0]) return;
    await pickImage(result.assets[0]);
  };

  const handleTakePhoto = async () => {
    if (Platform.OS === "web") {
      Alert.alert("Not supported", "Camera is not available on web.");
      return;
    }
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert(
        "Permission needed",
        "Please allow camera access to photograph your resume."
      );
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      quality: 0.7,
      base64: true,
    });
    if (result.canceled || !result.assets[0]) return;
    await pickImage(result.assets[0]);
  };

  const webTop = Platform.OS === "web" ? 67 : 0;
  const webBottom = Platform.OS === "web" ? 34 : 0;
  const s = makeStyles(insets, webTop, webBottom);

  return (
    <View style={s.root}>
      {/* Header */}
      <View style={s.header}>
        <Pressable style={s.historyBtn} onPress={() => router.push("/history")}>
          <Text style={s.historyBtnText}>History</Text>
        </Pressable>
        {isPro ? (
          <Pressable style={s.proBadge} onPress={() => router.push("/upgrade")}>
            <Text style={s.proBadgeText}>✦ PRO</Text>
          </Pressable>
        ) : (
          <Pressable style={s.usageBadge} onPress={() => router.push("/upgrade")}>
            <Text style={s.usageBadgeText}>
              {remaining}/{FREE_DAILY_LIMIT} left · Upgrade
            </Text>
          </Pressable>
        )}
        <Text style={s.headerEyebrow}>AI CAREER SUITE</Text>
        <Text style={s.headerTitle}>Land the Job.</Text>
        <Text style={s.headerAccent}>Not just an interview.</Text>
        <Text style={s.headerSub}>
          Resume analysis · Cover letters · ATS optimization
        </Text>
      </View>

      <KeyboardAwareScrollView
        style={s.scroll}
        contentContainerStyle={s.scrollContent}
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Mode Tabs */}
        <View style={s.tabs}>
          {MODES.map((m) => (
            <Pressable
              key={m.key}
              style={[s.tab, mode === m.key && s.tabActive]}
              onPress={() => handleModeChange(m.key)}
            >
              <Text style={[s.tabText, mode === m.key && s.tabTextActive]}>
                {m.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Hint */}
        <Text style={s.hint}>{meta.hint}</Text>

        {/* Resume Input */}
        <Text style={s.inputLabel}>{meta.inputLabel}</Text>

        {/* Photo picker area */}
        {resumePhoto ? (
          <View style={s.photoPreview}>
            <Image
              source={{ uri: resumePhoto.uri }}
              style={s.photoPreviewImg}
              contentFit="cover"
            />
            <View style={s.photoPreviewInfo}>
              <Text style={s.photoPreviewTitle}>Resume photo ready</Text>
              <Text style={s.photoPreviewSub}>
                Claude will read this image directly
              </Text>
              <View style={s.photoPreviewActions}>
                <Pressable
                  style={s.replaceBtn}
                  onPress={handlePickFromGallery}
                >
                  <Text style={s.replaceBtnText}>Replace</Text>
                </Pressable>
                <Pressable
                  style={s.removeBtn}
                  onPress={() => setResumePhoto(null)}
                >
                  <Text style={s.removeBtnText}>Remove</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : (
          <View style={s.photoPickerRow}>
            <Pressable
              style={({ pressed }) => [
                s.photoPickerBtn,
                pressed && s.photoPickerBtnPressed,
              ]}
              onPress={handlePickFromGallery}
            >
              <Text style={s.photoPickerIcon}>⊞</Text>
              <Text style={s.photoPickerText}>Add from Gallery</Text>
            </Pressable>

            {Platform.OS !== "web" && (
              <Pressable
                style={({ pressed }) => [
                  s.photoPickerBtn,
                  pressed && s.photoPickerBtnPressed,
                ]}
                onPress={handleTakePhoto}
              >
                <Text style={s.photoPickerIcon}>◎</Text>
                <Text style={s.photoPickerText}>Take Photo</Text>
              </Pressable>
            )}
          </View>
        )}

        {/* Optional text input */}
        <Text style={s.orDividerText}>
          {resumePhoto ? "Optionally add extra context" : "Or paste text"}
        </Text>
        <TextInput
          style={s.textInput}
          value={resumeText}
          onChangeText={setResumeText}
          placeholder={meta.inputPlaceholder}
          placeholderTextColor="#3a342a"
          multiline
          numberOfLines={resumePhoto ? 4 : 8}
          textAlignVertical="top"
        />

        {/* Job Description Input */}
        <Text style={[s.inputLabel, { marginTop: 20 }]}>JOB DESCRIPTION</Text>

        {/* URL fetch row */}
        <View style={s.urlRow}>
          <TextInput
            style={s.urlInput}
            value={jobUrl}
            onChangeText={(v) => { setJobUrl(v); setFetchJobError(""); }}
            placeholder="Paste a job URL to auto-fill..."
            placeholderTextColor="#3a342a"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            returnKeyType="go"
            onSubmitEditing={handleFetchJob}
          />
          <Pressable
            style={({ pressed }) => [
              s.fetchBtn,
              pressed && !isFetchingJob && s.fetchBtnPressed,
              isFetchingJob && s.fetchBtnDisabled,
            ]}
            onPress={handleFetchJob}
            disabled={isFetchingJob || !jobUrl.trim()}
          >
            {isFetchingJob ? (
              <ActivityIndicator color="#5a4e30" size="small" />
            ) : (
              <Text style={s.fetchBtnText}>Fetch</Text>
            )}
          </Pressable>
        </View>

        {!!fetchJobError && (
          <Text style={s.fetchErrorText}>{fetchJobError}</Text>
        )}

        {!!jobDesc && !fetchJobError && (
          <Text style={s.fetchSuccessText}>Job description filled — review or edit below</Text>
        )}

        <TextInput
          style={s.textInput}
          value={jobDesc}
          onChangeText={setJobDesc}
          placeholder="Paste the full job posting here, or use the URL field above..."
          placeholderTextColor="#3a342a"
          multiline
          numberOfLines={8}
          textAlignVertical="top"
        />

        {/* Error */}
        {!!error && <Text style={s.errorText}>{error}</Text>}

        {/* Analyze Button */}
        <Pressable
          style={({ pressed }) => [
            s.analyzeBtn,
            pressed && !isPending && s.analyzeBtnPressed,
            isPending && s.analyzeBtnDisabled,
          ]}
          onPress={handleAnalyze}
          disabled={isPending}
        >
          {isPending ? (
            <View style={s.loadingRow}>
              <ActivityIndicator color="#5a4e30" size="small" />
              <Text style={[s.analyzeBtnText, s.analyzeBtnTextDisabled]}>
                Analyzing...
              </Text>
            </View>
          ) : (
            <Text style={s.analyzeBtnText}>Run {meta.title}</Text>
          )}
        </Pressable>

        {/* Result */}
        {!!result && (
          <View style={s.resultCard}>
            <View style={s.resultHeader}>
              <Text style={s.resultHeaderText}>
                {meta.title.toUpperCase()} OUTPUT
              </Text>
            </View>
            <Text style={s.resultText} selectable>
              {result}
            </Text>
            <View style={s.resultActions}>
              <Pressable style={s.actionBtn} onPress={handleCopy}>
                <Text style={s.actionBtnText}>
                  {copied ? "Copied!" : "Copy"}
                </Text>
              </Pressable>
              <Pressable
                style={[s.actionBtn, s.actionBtnSecondary]}
                onPress={handleReset}
              >
                <Text style={[s.actionBtnText, s.actionBtnTextMuted]}>
                  Reset
                </Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* Ad banner for free users */}
        {!!result && !isPro && <AdBanner />}
      </KeyboardAwareScrollView>
    </View>
  );
}

function makeStyles(
  insets: { top: number; bottom: number },
  webTop: number,
  webBottom: number
) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: "#0d0d0d" },
    header: {
      paddingTop: insets.top + 20 + webTop,
      paddingHorizontal: 24,
      paddingBottom: 20,
      alignItems: "center",
      borderBottomWidth: 1,
      borderBottomColor: "rgba(255,255,255,0.04)",
      position: "relative",
    },
    historyBtn: {
      position: "absolute",
      top: insets.top + 20 + webTop,
      right: 20,
      paddingVertical: 4,
      paddingHorizontal: 10,
      borderWidth: 1,
      borderColor: "rgba(180,140,60,0.25)",
      borderRadius: 6,
    },
    historyBtnText: {
      fontSize: 11,
      color: "#b8943c",
      fontFamily: "Inter_500Medium",
      letterSpacing: 0.5,
    },
    usageBadge: {
      position: "absolute",
      top: insets.top + 20 + webTop,
      left: 20,
      paddingVertical: 4,
      paddingHorizontal: 10,
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.08)",
      borderRadius: 6,
    },
    usageBadgeText: {
      fontSize: 10,
      color: "#6e6455",
      fontFamily: "Inter_400Regular",
      letterSpacing: 0.3,
    },
    proBadge: {
      position: "absolute",
      top: insets.top + 20 + webTop,
      left: 20,
      paddingVertical: 4,
      paddingHorizontal: 10,
      borderWidth: 1,
      borderColor: "rgba(180,140,60,0.4)",
      borderRadius: 6,
      backgroundColor: "rgba(180,140,60,0.1)",
    },
    proBadgeText: {
      fontSize: 10,
      color: "#b8943c",
      fontFamily: "Inter_500Medium",
      letterSpacing: 1,
    },
    headerEyebrow: {
      fontSize: 10,
      letterSpacing: 3,
      color: "#6e6455",
      marginBottom: 10,
      fontFamily: "Inter_500Medium",
    },
    headerTitle: {
      fontSize: 28,
      color: "#e8dcc8",
      fontFamily: "Inter_400Regular",
      letterSpacing: -0.5,
      lineHeight: 34,
    },
    headerAccent: {
      fontSize: 28,
      color: "#b8943c",
      fontFamily: "Inter_400Regular",
      fontStyle: "italic",
      letterSpacing: -0.5,
      lineHeight: 34,
      marginBottom: 8,
    },
    headerSub: {
      fontSize: 12,
      color: "#6e6455",
      fontFamily: "Inter_400Regular",
      letterSpacing: 0.4,
    },
    scroll: { flex: 1 },
    scrollContent: {
      paddingHorizontal: 20,
      paddingTop: 24,
      paddingBottom: insets.bottom + 40 + webBottom,
    },
    tabs: {
      flexDirection: "row",
      backgroundColor: "rgba(255,255,255,0.03)",
      borderRadius: 8,
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.06)",
      padding: 4,
      marginBottom: 14,
    },
    tab: {
      flex: 1,
      paddingVertical: 9,
      borderRadius: 5,
      alignItems: "center",
    },
    tabActive: {
      backgroundColor: "rgba(180,140,60,0.15)",
      borderBottomWidth: 1,
      borderBottomColor: "rgba(180,140,60,0.5)",
    },
    tabText: {
      fontSize: 12,
      color: "#4a4035",
      fontFamily: "Inter_500Medium",
      letterSpacing: 0.3,
    },
    tabTextActive: { color: "#e8d5a3" },
    hint: {
      fontSize: 11,
      color: "#4a4035",
      textAlign: "center",
      marginBottom: 20,
      fontFamily: "Inter_400Regular",
      letterSpacing: 0.4,
    },
    inputLabel: {
      fontSize: 10,
      letterSpacing: 2,
      color: "#6e6455",
      marginBottom: 10,
      fontFamily: "Inter_500Medium",
    },
    photoPickerRow: {
      flexDirection: "row",
      gap: 10,
      marginBottom: 4,
    },
    photoPickerBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: 14,
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.1)",
      borderRadius: 8,
      borderStyle: "dashed",
      backgroundColor: "rgba(255,255,255,0.02)",
    },
    photoPickerBtnPressed: {
      backgroundColor: "rgba(180,140,60,0.08)",
      borderColor: "rgba(180,140,60,0.35)",
    },
    photoPickerIcon: {
      fontSize: 16,
      color: "#6e6455",
    },
    photoPickerText: {
      fontSize: 12,
      color: "#6e6455",
      fontFamily: "Inter_500Medium",
      letterSpacing: 0.3,
    },
    photoPreview: {
      flexDirection: "row",
      gap: 14,
      padding: 14,
      borderWidth: 1,
      borderColor: "rgba(180,140,60,0.2)",
      borderRadius: 10,
      backgroundColor: "rgba(180,140,60,0.05)",
      marginBottom: 4,
    },
    photoPreviewImg: {
      width: 72,
      height: 90,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.1)",
    },
    photoPreviewInfo: {
      flex: 1,
      justifyContent: "center",
      gap: 4,
    },
    photoPreviewTitle: {
      fontSize: 13,
      color: "#e8d5a3",
      fontFamily: "Inter_500Medium",
    },
    photoPreviewSub: {
      fontSize: 11,
      color: "#6e6455",
      fontFamily: "Inter_400Regular",
      lineHeight: 16,
    },
    photoPreviewActions: {
      flexDirection: "row",
      gap: 8,
      marginTop: 8,
    },
    replaceBtn: {
      paddingVertical: 5,
      paddingHorizontal: 12,
      borderWidth: 1,
      borderColor: "rgba(180,140,60,0.3)",
      borderRadius: 5,
    },
    replaceBtnText: {
      fontSize: 11,
      color: "#b8943c",
      fontFamily: "Inter_500Medium",
    },
    removeBtn: {
      paddingVertical: 5,
      paddingHorizontal: 12,
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.08)",
      borderRadius: 5,
    },
    removeBtnText: {
      fontSize: 11,
      color: "#6e6455",
      fontFamily: "Inter_400Regular",
    },
    orDividerText: {
      fontSize: 10,
      color: "#3a342a",
      fontFamily: "Inter_400Regular",
      letterSpacing: 1,
      textTransform: "uppercase",
      textAlign: "center",
      marginVertical: 10,
    },
    textInput: {
      backgroundColor: "rgba(255,255,255,0.03)",
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.08)",
      borderRadius: 8,
      padding: 14,
      color: "#c8bca8",
      fontSize: 13,
      lineHeight: 21,
      minHeight: 130,
      fontFamily: "Inter_400Regular",
    },
    errorText: {
      color: "#c07070",
      fontSize: 13,
      textAlign: "center",
      marginTop: 10,
      fontFamily: "Inter_400Regular",
    },
    analyzeBtn: {
      marginTop: 20,
      borderWidth: 1,
      borderColor: "rgba(180,140,60,0.5)",
      borderRadius: 8,
      paddingVertical: 15,
      alignItems: "center",
      backgroundColor: "rgba(180,140,60,0.12)",
    },
    analyzeBtnPressed: { backgroundColor: "rgba(180,140,60,0.22)" },
    analyzeBtnDisabled: {
      backgroundColor: "rgba(180,140,60,0.05)",
      borderColor: "rgba(180,140,60,0.2)",
    },
    loadingRow: { flexDirection: "row", alignItems: "center", gap: 10 },
    analyzeBtnText: {
      color: "#e8d5a3",
      fontSize: 13,
      letterSpacing: 2,
      textTransform: "uppercase",
      fontFamily: "Inter_500Medium",
    },
    analyzeBtnTextDisabled: { color: "#5a4e30" },
    resultCard: {
      marginTop: 28,
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.07)",
      borderRadius: 10,
      padding: 20,
      backgroundColor: "rgba(255,255,255,0.02)",
    },
    resultHeader: {
      marginBottom: 14,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: "rgba(255,255,255,0.06)",
    },
    resultHeaderText: {
      fontSize: 10,
      letterSpacing: 2.5,
      color: "#6e6455",
      fontFamily: "Inter_500Medium",
    },
    resultText: {
      fontSize: 13,
      lineHeight: 22,
      color: "#b8ac98",
      fontFamily: "Inter_400Regular",
    },
    resultActions: {
      flexDirection: "row",
      justifyContent: "flex-end",
      gap: 10,
      marginTop: 18,
      paddingTop: 14,
      borderTopWidth: 1,
      borderTopColor: "rgba(255,255,255,0.05)",
    },
    actionBtn: {
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.1)",
      borderRadius: 6,
      paddingVertical: 7,
      paddingHorizontal: 16,
    },
    actionBtnSecondary: { borderColor: "rgba(180,140,60,0.2)" },
    actionBtnText: {
      fontSize: 11,
      color: "#6e6455",
      fontFamily: "Inter_500Medium",
      letterSpacing: 1,
    },
    actionBtnTextMuted: { color: "#8a7a5a" },
    urlRow: {
      flexDirection: "row",
      gap: 8,
      marginBottom: 8,
    },
    urlInput: {
      flex: 1,
      backgroundColor: "rgba(255,255,255,0.03)",
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.08)",
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: 10,
      color: "#c8bca8",
      fontSize: 12,
      fontFamily: "Inter_400Regular",
    },
    fetchBtn: {
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderWidth: 1,
      borderColor: "rgba(180,140,60,0.4)",
      borderRadius: 8,
      backgroundColor: "rgba(180,140,60,0.1)",
      justifyContent: "center",
      alignItems: "center",
      minWidth: 60,
    },
    fetchBtnPressed: { backgroundColor: "rgba(180,140,60,0.2)" },
    fetchBtnDisabled: {
      borderColor: "rgba(180,140,60,0.15)",
      backgroundColor: "rgba(180,140,60,0.03)",
    },
    fetchBtnText: {
      fontSize: 12,
      color: "#b8943c",
      fontFamily: "Inter_500Medium",
      letterSpacing: 0.5,
    },
    fetchErrorText: {
      fontSize: 11,
      color: "#c07070",
      fontFamily: "Inter_400Regular",
      lineHeight: 16,
      marginBottom: 8,
    },
    fetchSuccessText: {
      fontSize: 10,
      color: "#6e6455",
      fontFamily: "Inter_400Regular",
      letterSpacing: 0.3,
      marginBottom: 6,
    },
  });
}
