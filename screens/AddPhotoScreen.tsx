import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { Feather } from '@expo/vector-icons';
import { SPACING, RADIUS, useTheme, AmbientBackground } from '../theme';
import SpringModal from '../components/SpringModal';
import { loadActiveCheckins, saveActiveCheckins } from '../utils/demoData';
import {
  generateStableRecordId,
  persistPhotoToAppStorage,
} from '../utils/photoStorage';

export default function AddPhotoScreen({ navigation }: any) {
  const { COLORS, CARD_SHADOW, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState<{ visible: boolean; title: string; message: string }>({
    visible: false,
    title: '',
    message: '',
  });

  const pickImage = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setNotice({
          visible: true,
          title: 'Permission Needed',
          message: 'Allow photo library access to attach a memory to your private journal.',
        });
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets?.[0]?.uri) {
        setPhotoUri(result.assets[0].uri);
      }
    } catch (error) {
      console.error('Failed to pick image:', error);
      setNotice({
        visible: true,
        title: 'Unable to Open Gallery',
        message: 'Please try selecting a photo again.',
      });
    }
  };

  const handleSave = async () => {
    if (!photoUri || isSaving) return;
    setIsSaving(true);

    try {
      const persistentUri = await persistPhotoToAppStorage(photoUri);
      const newRecord = {
        id: generateStableRecordId('photo'),
        type: 'photo',
        imageUri: persistentUri,
        note: note.trim(),
        date: new Date().toISOString(),
      };
      const checkinsArray = await loadActiveCheckins();
      checkinsArray.push(newRecord);
      await saveActiveCheckins(checkinsArray);

      navigation.goBack();
    } catch (error) {
      console.error('Failed to save photo memory:', error);
      setNotice({
        visible: true,
        title: 'Save Failed',
        message: 'Could not save your memory locally. Please try again.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const topPadding = Math.max(insets.top + 12, 24);
  const bottomPadding = Math.max(insets.bottom + 16, 28);
  const ctaGradient = isDark
    ? ([COLORS.accentElectricBlue, COLORS.accentElectricBlue] as const)
    : COLORS.breathingGradient;

  return (
    <LinearGradient colors={COLORS.backgroundGradient} style={styles.container}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <AmbientBackground />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <View style={[styles.header, { paddingTop: topPadding }]}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={[
              styles.backBtn,
              CARD_SHADOW,
              { backgroundColor: COLORS.surfaceCard, borderColor: COLORS.border },
            ]}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Feather name="arrow-left" size={20} color={COLORS.textPrimary} />
          </TouchableOpacity>

          <Text
            style={[styles.headerTitle, { color: COLORS.textPrimary }]}
            accessibilityRole="header"
            maxFontSizeMultiplier={1.25}
          >
            Add Memory
          </Text>

          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <TouchableOpacity
            style={[
              styles.imagePlaceholder,
              CARD_SHADOW,
              {
                backgroundColor: COLORS.surfaceCard,
                borderColor: photoUri ? COLORS.primaryAccent : COLORS.border,
              },
            ]}
            onPress={pickImage}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={photoUri ? 'Change selected photo' : 'Select a photo from gallery'}
          >
            {photoUri ? (
              <>
                <Image source={{ uri: photoUri }} style={styles.selectedImage} resizeMode="cover" />
                <View
                  style={[
                    styles.changePhotoBadge,
                    {
                      backgroundColor: isDark
                        ? 'rgba(7, 16, 57, 0.85)'
                        : 'rgba(255, 255, 255, 0.94)',
                      borderColor: COLORS.border,
                    },
                  ]}
                >
                  <Feather name="refresh-cw" size={13} color={COLORS.primaryAccent} />
                  <Text
                    style={[styles.changePhotoText, { color: COLORS.textPrimary }]}
                    maxFontSizeMultiplier={1.15}
                  >
                    Change photo
                  </Text>
                </View>
              </>
            ) : (
              <View style={styles.placeholderContent}>
                <View
                  style={[
                    styles.cameraBadge,
                    {
                      backgroundColor: COLORS.amberSoft,
                      borderColor: isDark ? COLORS.amberSoftBorder : 'transparent',
                    },
                  ]}
                >
                  <Feather name="camera" size={26} color={COLORS.accentAmber} />
                </View>
                <Text
                  style={[styles.placeholderTitle, { color: COLORS.textPrimary }]}
                  maxFontSizeMultiplier={1.2}
                >
                  Select a photo
                </Text>
                <Text
                  style={[styles.placeholderSub, { color: COLORS.textSecondary }]}
                  maxFontSizeMultiplier={1.2}
                >
                  Stored privately on your device only
                </Text>
              </View>
            )}
          </TouchableOpacity>

          <Text
            style={[styles.inputLabel, { color: COLORS.textSecondary }]}
            maxFontSizeMultiplier={1.2}
          >
            NOTE (OPTIONAL)
          </Text>
          <TextInput
            style={[
              styles.noteInput,
              CARD_SHADOW,
              {
                backgroundColor: COLORS.surfaceCard,
                color: COLORS.textPrimary,
                borderColor: COLORS.border,
              },
            ]}
            placeholder="Write a short note about this moment..."
            placeholderTextColor={COLORS.textMuted}
            value={note}
            onChangeText={setNote}
            multiline
            selectionColor={COLORS.primaryAccent}
            accessibilityLabel="Photo memory note"
          />
        </ScrollView>

        <View style={[styles.bottomBar, { paddingBottom: bottomPadding }]}>
          <TouchableOpacity
            style={[styles.fullWidthBtn, (!photoUri || isSaving) && styles.saveBtnDisabled]}
            onPress={handleSave}
            disabled={!photoUri || isSaving}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Save photo memory"
            accessibilityState={{ disabled: !photoUri || isSaving }}
          >
            <LinearGradient
              colors={ctaGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.saveBtn, styles.ctaShadow]}
            >
              <Text style={styles.saveBtnText} maxFontSizeMultiplier={1.2}>
                {isSaving ? 'SAVING...' : 'SAVE MEMORY'}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <SpringModal
        visible={notice.visible}
        onClose={() => setNotice((prev) => ({ ...prev, visible: false }))}
      >
        <Text
          style={[styles.modalTitle, { color: COLORS.accentAmber }]}
          maxFontSizeMultiplier={1.25}
        >
          {notice.title}
        </Text>
        <Text
          style={[styles.modalDesc, { color: COLORS.textSecondary }]}
          maxFontSizeMultiplier={1.25}
        >
          {notice.message}
        </Text>
        <TouchableOpacity
          onPress={() => setNotice((prev) => ({ ...prev, visible: false }))}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Close notice"
        >
          <LinearGradient
            colors={ctaGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.modalBtn}
          >
            <Text style={styles.saveBtnText} maxFontSizeMultiplier={1.2}>
              Got it
            </Text>
          </LinearGradient>
        </TouchableOpacity>
      </SpringModal>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.md + 4,
    paddingBottom: SPACING.md,
  },
  backBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  headerTitle: {
    fontFamily: 'Manrope_800ExtraBold',
    fontSize: 20,
  },
  headerSpacer: { width: 46 },
  content: {
    paddingHorizontal: SPACING.md + 4,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.lg,
  },
  imagePlaceholder: {
    width: '100%',
    aspectRatio: 1.1,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    marginBottom: SPACING.lg,
  },
  placeholderContent: {
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
  },
  cameraBadge: {
    width: 60,
    height: 60,
    borderRadius: 20,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  placeholderTitle: {
    fontSize: 16,
    fontFamily: 'Manrope_700Bold',
    marginBottom: 4,
  },
  placeholderSub: {
    fontSize: 12,
    fontFamily: 'Manrope_500Medium',
    textAlign: 'center',
  },
  selectedImage: {
    width: '100%',
    height: '100%',
  },
  changePhotoBadge: {
    position: 'absolute',
    bottom: 14,
    right: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  changePhotoText: {
    fontSize: 12,
    fontFamily: 'Manrope_700Bold',
  },
  inputLabel: {
    fontSize: 11,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 1.2,
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  noteInput: {
    borderRadius: RADIUS.md,
    padding: 16,
    fontSize: 15,
    fontFamily: 'Manrope_500Medium',
    minHeight: 116,
    textAlignVertical: 'top',
    borderWidth: 1,
    lineHeight: 22,
  },
  bottomBar: {
    paddingHorizontal: SPACING.md + 4,
    paddingTop: 12,
  },
  fullWidthBtn: { width: '100%' },
  ctaShadow: {
    shadowColor: '#087EF5',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.26,
    shadowRadius: 18,
    elevation: 7,
  },
  saveBtn: {
    width: '100%',
    minHeight: 54,
    paddingVertical: 16,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnDisabled: {
    opacity: 0.45,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 1,
  },
  modalTitle: {
    fontSize: 19,
    fontFamily: 'Manrope_800ExtraBold',
    marginBottom: 10,
    textAlign: 'center',
  },
  modalDesc: {
    fontSize: 14,
    fontFamily: 'Manrope_500Medium',
    lineHeight: 21,
    marginBottom: 20,
    textAlign: 'center',
  },
  modalBtn: {
    width: '100%',
    minHeight: 48,
    paddingVertical: 14,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});