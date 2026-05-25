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
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAnalyzeCareer, useExtractResumeText } from "@workspace/api-client-react";
import { useColors } from "@/hooks/useColors";
import { useHistory } from "@/hooks/useHistory";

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
    inputPlaceholder: "Paste your full resume here...",
    hint: "Get a match score, strengths, gaps, and bullet rewrites",
  },
  coverLetter: {
    title: "Cover Letter Writer",
    inputLabel: "YOUR BACKGROUND",
    inputPlaceholder: "Paste your work history, skills, achievements...",
    hint: "Generate a tailored cover letter from your background",
  },
  ats: {
    title: "ATS Optimizer",
    inputLabel: "YOUR RESUME",
    inputPlaceholder: "Paste your full resume here...",
    hint: "Get your ATS score, keyword gaps, and top fixes",
  },
};

interface ResumePhoto {
  uri: string;
}

export default function CareerToolScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("resume");
  const [resumeText, setResumeText] = useState("");
  const [jobDesc, setJobDesc] = useState("");
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [resumePhotos, setResumePhotos] = useState<ResumePhoto[]>([]);
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState("");

  const { mutateAsync: analyzeCareer, isPending } = useAnalyzeCareer();
  const { mutateAsync: extractResumeText } = useExtractResumeText();
  const { saveEntry } = useHistory();
  const meta = MODE_META[mode];

  const handleModeChange = (newMode: Mode) => {
    setMode(newMode);
    setResult("");
    setError("");
  };

  const handleAnalyze = async () => {
    if (!resumeText.trim() || !jobDesc.trim()) {
      setError("Please fill in both fields before analyzing.");
      return;
    }
    setError("");
    setResult("");
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const data = await analyzeCareer({ data: { mode, resumeText, jobDesc } });
      setResult(data.content);
      await saveEntry({
        mode,
        resumeSnippet: resumeText.slice(0, 120).trim(),
        content: data.content,
      });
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

  const processImage = async (asset: ImagePicker.ImagePickerAsset) => {
    if (!asset.base64) {
      setExtractError("Could not read image data. Please try again.");
      return;
    }
    const uri = asset.uri;
    setResumePhotos((prev) => [...prev, { uri }]);
    setExtracting(true);
    setExtractError("");
    try {
      const mimeType = asset.mimeType ?? "image/jpeg";
      const data = await extractResumeText({
        data: { imageBase64: asset.base64, mimeType },
      });
      setResumeText((prev) =>
        prev.trim() ? `${prev.trim()}\n\n${data.text}` : data.text
      );
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      setExtractError("Could not extract text from image. Please try again.");
      setResumePhotos((prev) => prev.filter((p) => p.uri !== uri));
    } finally {
      setExtracting(false);
    }
  };

  const handlePickFromGallery = async () => {
    if (Platform.OS !== "web") {
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission needed",
          "Please allow access to your photo library to add resume photos."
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
    await processImage(result.assets[0]);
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
    await processImage(result.assets[0]);
  };

  const handleRemovePhoto = (uri: string) => {
    setResumePhotos((prev) => prev.filter((p) => p.uri !== uri));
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

        {/* Resume / Background Input */}
        <View style={s.inputLabelRow}>
          <Text style={s.inputLabel}>{meta.inputLabel}</Text>
        </View>

        <TextInput
          style={s.textInput}
          value={resumeText}
          onChangeText={setResumeText}
          placeholder={meta.inputPlaceholder}
          placeholderTextColor="#3a342a"
          multiline
          numberOfLines={8}
          textAlignVertical="top"
        />

        {/* Photo tools — shown for all modes */}
        <View style={s.photoToolbar}>
          <Pressable
            style={({ pressed }) => [
              s.photoBtn,
              pressed && s.photoBtnPressed,
              extracting && s.photoBtnDisabled,
            ]}
            onPress={handlePickFromGallery}
            disabled={extracting}
          >
            <Text style={s.photoBtnIcon}>⊞</Text>
            <Text style={s.photoBtnText}>Gallery</Text>
          </Pressable>

          {Platform.OS !== "web" && (
            <Pressable
              style={({ pressed }) => [
                s.photoBtn,
                pressed && s.photoBtnPressed,
                extracting && s.photoBtnDisabled,
              ]}
              onPress={handleTakePhoto}
              disabled={extracting}
            >
              <Text style={s.photoBtnIcon}>◎</Text>
              <Text style={s.photoBtnText}>Camera</Text>
            </Pressable>
          )}

          {extracting && (
            <View style={s.extractingRow}>
              <ActivityIndicator color="#b8943c" size="small" />
              <Text style={s.extractingText}>Extracting text...</Text>
            </View>
          )}
        </View>

        {/* Extract error */}
        {!!extractError && (
          <Text style={s.extractErrorText}>{extractError}</Text>
        )}

        {/* Photo thumbnails */}
        {resumePhotos.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={s.thumbsScroll}
            contentContainerStyle={s.thumbsContent}
          >
            {resumePhotos.map((photo) => (
              <View key={photo.uri} style={s.thumbWrapper}>
                <Image
                  source={{ uri: photo.uri }}
                  style={s.thumb}
                  contentFit="cover"
                />
                <Pressable
                  style={s.thumbRemove}
                  onPress={() => handleRemovePhoto(photo.uri)}
                  hitSlop={6}
                >
                  <Text style={s.thumbRemoveText}>✕</Text>
                </Pressable>
              </View>
            ))}
          </ScrollView>
        )}

        {/* Job Description Input */}
        <Text style={[s.inputLabel, { marginTop: 20 }]}>JOB DESCRIPTION</Text>
        <TextInput
          style={s.textInput}
          value={jobDesc}
          onChangeText={setJobDesc}
          placeholder="Paste the full job posting here..."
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
    root: {
      flex: 1,
      backgroundColor: "#0d0d0d",
    },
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
    scroll: {
      flex: 1,
    },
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
    tabTextActive: {
      color: "#e8d5a3",
    },
    hint: {
      fontSize: 11,
      color: "#4a4035",
      textAlign: "center",
      marginBottom: 20,
      fontFamily: "Inter_400Regular",
      letterSpacing: 0.4,
    },
    inputLabelRow: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 8,
    },
    inputLabel: {
      fontSize: 10,
      letterSpacing: 2,
      color: "#6e6455",
      fontFamily: "Inter_500Medium",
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
      minHeight: 170,
      fontFamily: "Inter_400Regular",
    },
    photoToolbar: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginTop: 10,
    },
    photoBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingVertical: 7,
      paddingHorizontal: 12,
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.1)",
      borderRadius: 6,
      backgroundColor: "rgba(255,255,255,0.02)",
    },
    photoBtnPressed: {
      backgroundColor: "rgba(255,255,255,0.05)",
      borderColor: "rgba(180,140,60,0.3)",
    },
    photoBtnDisabled: {
      opacity: 0.4,
    },
    photoBtnIcon: {
      fontSize: 14,
      color: "#6e6455",
    },
    photoBtnText: {
      fontSize: 12,
      color: "#6e6455",
      fontFamily: "Inter_500Medium",
      letterSpacing: 0.3,
    },
    extractingRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginLeft: 4,
    },
    extractingText: {
      fontSize: 12,
      color: "#b8943c",
      fontFamily: "Inter_400Regular",
    },
    extractErrorText: {
      color: "#c07070",
      fontSize: 12,
      marginTop: 6,
      fontFamily: "Inter_400Regular",
    },
    thumbsScroll: {
      marginTop: 10,
    },
    thumbsContent: {
      gap: 8,
      paddingRight: 4,
    },
    thumbWrapper: {
      position: "relative",
    },
    thumb: {
      width: 64,
      height: 64,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.1)",
    },
    thumbRemove: {
      position: "absolute",
      top: -6,
      right: -6,
      width: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: "#1a1a1a",
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.15)",
      alignItems: "center",
      justifyContent: "center",
    },
    thumbRemoveText: {
      fontSize: 9,
      color: "#8a7a5a",
      lineHeight: 14,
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
    analyzeBtnPressed: {
      backgroundColor: "rgba(180,140,60,0.22)",
    },
    analyzeBtnDisabled: {
      backgroundColor: "rgba(180,140,60,0.05)",
      borderColor: "rgba(180,140,60,0.2)",
    },
    loadingRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    analyzeBtnText: {
      color: "#e8d5a3",
      fontSize: 13,
      letterSpacing: 2,
      textTransform: "uppercase",
      fontFamily: "Inter_500Medium",
    },
    analyzeBtnTextDisabled: {
      color: "#5a4e30",
    },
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
    actionBtnSecondary: {
      borderColor: "rgba(180,140,60,0.2)",
    },
    actionBtnText: {
      fontSize: 11,
      color: "#6e6455",
      fontFamily: "Inter_500Medium",
      letterSpacing: 1,
    },
    actionBtnTextMuted: {
      color: "#8a7a5a",
    },
  });
}
