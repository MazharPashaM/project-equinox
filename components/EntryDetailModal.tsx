import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { RADIUS, useTheme } from '../theme';
import SpringModal from './SpringModal';
import {
  EquinoxRecord,
  MOOD_SCALE,
  formatTagDisplay,
} from '../utils/insightsAnalytics';

const ACTIVITY_OPTIONS = [
  'work',
  'family',
  'friends',
  'school',
  'relationship',
  'traveling',
  'food',
  'exercise',
  'health',
  'hobbies',
  'gaming',
  'weather',
  'sleep',
  'shopping',
  'music',
];

const FEELING_OPTIONS = [
  'happy',
  'blessed',
  'good',
  'lucky',
  'confused',
  'bored',
  'awkward',
  'stressed',
  'angry',
  'anxious',
  'down',
  'other',
];

interface EntryDetailModalProps {
  record: EquinoxRecord | null;
  entryNumber: number | null;
  hasPrevious?: boolean;
  hasNext?: boolean;
  onSelectPrevious?: () => void;
  onSelectNext?: () => void;
  onClose: () => void;
  onSaveEdit: (updated: EquinoxRecord) => Promise<void>;
  onSaveReflectionAnswer?: (
    record: EquinoxRecord,
    prompt: string,
    answer: string
  ) => Promise<void>;
  onRequestDelete: (record: EquinoxRecord) => void;
}

export default function EntryDetailModal({
  record,
  entryNumber,
  onClose,
  onSaveEdit,
  onRequestDelete,
}: EntryDetailModalProps) {
  const { COLORS, isDark } = useTheme();

  const [cachedRecord, setCachedRecord] = useState<EquinoxRecord | null>(record);
  const [isEditing, setIsEditing] = useState(false);
  const [editMood, setEditMood] = useState<number>(3);
  const [editTitle, setEditTitle] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editActivities, setEditActivities] = useState<string[]>([]);
  const [editFeelings, setEditFeelings] = useState<string[]>([]);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  useEffect(() => {
    if (!record) {
      setIsEditing(false);
      const timer = setTimeout(() => setCachedRecord(null), 350);
      return () => clearTimeout(timer);
    }

    setCachedRecord(record);
    setIsEditing(false);
    setEditMood(record.mood || 3);
    setEditTitle(record.title || '');
    setEditNote(record.note || '');
    setEditActivities([...record.activities]);
    setEditFeelings([...record.feelings]);
  }, [record]);

  const activeRec = record || cachedRecord;
  if (!activeRec) return null;

  const isPhoto = activeRec.type === 'photo';
  const moodValue = activeRec.mood && MOOD_SCALE[activeRec.mood] ? activeRec.mood : 3;
  const moodMeta = MOOD_SCALE[moodValue];

  const formattedDate = activeRec.isValidDate
    ? new Date(activeRec.timestamp).toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : 'Recorded Entry';

  const formattedTime = activeRec.isValidDate
    ? new Date(activeRec.timestamp).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  const toggleTag = (
    tag: string,
    current: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    if (current.includes(tag)) {
      setter(current.filter((t) => t !== tag));
    } else if (current.length < 10) {
      setter([...current, tag]);
    }
  };

  const handleCommitEdit = async () => {
    if (isSavingEdit) return;
    setIsSavingEdit(true);
    try {
      await onSaveEdit({
        ...activeRec,
        mood: isPhoto ? undefined : editMood,
        title: editTitle.trim(),
        note: editNote.trim(),
        activities: editActivities,
        feelings: editFeelings,
      });
      setIsEditing(false);
    } finally {
      setIsSavingEdit(false);
    }
  };

  return (
    <SpringModal visible={!!record} onClose={onClose} maxWidth={420}>
      <View>
        {/* Entry Header */}
        <View style={styles.headerRow}>
          <View style={styles.headerTextCol}>
            <View style={styles.metaTopRow}>
              {entryNumber !== null && (
                <View
                  style={[
                    styles.entryIdBadge,
                    { backgroundColor: COLORS.accentSoft, borderColor: COLORS.accentSoftBorder },
                  ]}
                >
                  <Text
                    style={[styles.entryIdText, { color: COLORS.primaryAccent }]}
                    maxFontSizeMultiplier={1.15}
                  >
                    Entry #{entryNumber}
                  </Text>
                </View>
              )}
              {formattedTime ? (
                <Text
                  style={[styles.timeText, { color: COLORS.textSecondary }]}
                  maxFontSizeMultiplier={1.15}
                >
                  {formattedTime}
                </Text>
              ) : null}
            </View>
            <Text
              style={[styles.dateHeading, { color: COLORS.textPrimary }]}
              maxFontSizeMultiplier={1.2}
            >
              {formattedDate}
            </Text>
          </View>

          <TouchableOpacity
            onPress={onClose}
            style={[styles.closeBtn, { backgroundColor: COLORS.surfaceElevated }]}
            accessibilityRole="button"
            accessibilityLabel="Close entry details"
          >
            <Feather name="x" size={18} color={COLORS.textSecondary} />
          </TouchableOpacity>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          style={styles.bodyScroll}
          keyboardShouldPersistTaps="handled"
        >
          {isEditing ? (
            <View style={styles.editSection}>
              {!isPhoto && (
                <View>
                  <Text style={[styles.sectionLabel, { color: COLORS.textSecondary }]}>
                    MOOD RATING
                  </Text>
                  <View style={styles.moodPickerRow}>
                    {([1, 2, 3, 4, 5] as const).map((val) => {
                      const m = MOOD_SCALE[val];
                      const selected = editMood === val;
                      return (
                        <TouchableOpacity
                          key={val}
                          onPress={() => setEditMood(val)}
                          style={[
                            styles.moodPickerBtn,
                            {
                              backgroundColor: selected
                                ? isDark
                                  ? m.darkBg
                                  : m.lightBg
                                : COLORS.surfaceElevated,
                              borderColor: selected ? m.color : COLORS.border,
                            },
                          ]}
                        >
                          <Text style={styles.moodPickerEmoji}>{m.emoji}</Text>
                          <Text
                            style={[
                              styles.moodPickerLabel,
                              { color: selected ? COLORS.textPrimary : COLORS.textSecondary },
                            ]}
                            numberOfLines={1}
                          >
                            {m.shortLabel}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}

              <Text style={[styles.sectionLabel, { color: COLORS.textSecondary }]}>
                ENTRY TITLE
              </Text>
              <TextInput
                style={[
                  styles.textInput,
                  {
                    backgroundColor: COLORS.surfaceElevated,
                    color: COLORS.textPrimary,
                    borderColor: COLORS.border,
                  },
                ]}
                value={editTitle}
                onChangeText={setEditTitle}
                placeholder="Optional title..."
                placeholderTextColor={COLORS.textMuted}
              />

              <Text style={[styles.sectionLabel, { color: COLORS.textSecondary }]}>
                PERSONAL NOTE
              </Text>
              <TextInput
                style={[
                  styles.textArea,
                  {
                    backgroundColor: COLORS.surfaceElevated,
                    color: COLORS.textPrimary,
                    borderColor: COLORS.border,
                  },
                ]}
                value={editNote}
                onChangeText={setEditNote}
                placeholder="Write your reflection..."
                placeholderTextColor={COLORS.textMuted}
                multiline
                textAlignVertical="top"
              />

              {!isPhoto && (
                <View>
                  <Text style={[styles.sectionLabel, { color: COLORS.textSecondary }]}>
                    FEELINGS
                  </Text>
                  <View style={styles.tagWrap}>
                    {FEELING_OPTIONS.map((tag) => {
                      const active = editFeelings.includes(tag);
                      return (
                        <TouchableOpacity
                          key={tag}
                          onPress={() => toggleTag(tag, editFeelings, setEditFeelings)}
                          style={[
                            styles.tagChip,
                            {
                              backgroundColor: active
                                ? COLORS.accentSoft
                                : COLORS.surfaceElevated,
                              borderColor: active ? COLORS.primaryAccent : COLORS.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.tagChipText,
                              { color: active ? COLORS.primaryAccent : COLORS.textSecondary },
                            ]}
                          >
                            {formatTagDisplay(tag)}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <Text style={[styles.sectionLabel, { color: COLORS.textSecondary }]}>
                    ACTIVITIES & CONTEXT
                  </Text>
                  <View style={styles.tagWrap}>
                    {ACTIVITY_OPTIONS.map((tag) => {
                      const active = editActivities.includes(tag);
                      return (
                        <TouchableOpacity
                          key={tag}
                          onPress={() => toggleTag(tag, editActivities, setEditActivities)}
                          style={[
                            styles.tagChip,
                            {
                              backgroundColor: active
                                ? COLORS.amberSoft
                                : COLORS.surfaceElevated,
                              borderColor: active ? COLORS.accentAmber : COLORS.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.tagChipText,
                              { color: active ? COLORS.accentAmber : COLORS.textSecondary },
                            ]}
                          >
                            {formatTagDisplay(tag)}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}

              <View style={styles.editActionRow}>
                <TouchableOpacity
                  style={[styles.secondaryActionBtn, { borderColor: COLORS.border }]}
                  onPress={() => setIsEditing(false)}
                >
                  <Text style={[styles.secondaryActionText, { color: COLORS.textPrimary }]}>
                    Cancel
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.primaryActionBtn, { backgroundColor: COLORS.accentElectricBlue }]}
                  onPress={handleCommitEdit}
                  disabled={isSavingEdit}
                >
                  <Text style={styles.primaryActionText}>
                    {isSavingEdit ? 'Saving...' : 'Save Changes'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View>
              {/* Mood Information */}
              {isPhoto ? (
                <View
                  style={[
                    styles.moodBanner,
                    {
                      backgroundColor: COLORS.accentSoft,
                      borderColor: COLORS.accentSoftBorder,
                    },
                  ]}
                >
                  <Feather name="image" size={22} color={COLORS.primaryAccent} />
                  <View style={styles.flexOne}>
                    <Text style={[styles.moodTitleText, { color: COLORS.textPrimary }]}>
                      Photo Memory
                    </Text>
                    <Text style={[styles.moodRatingSub, { color: COLORS.textSecondary }]}>
                      Stored privately on device
                    </Text>
                  </View>
                </View>
              ) : (
                <View
                  style={[
                    styles.moodBanner,
                    {
                      backgroundColor: isDark ? moodMeta.darkBg : moodMeta.lightBg,
                      borderColor: moodMeta.color,
                    },
                  ]}
                >
                  <Text style={styles.moodBannerEmoji}>{moodMeta.emoji}</Text>
                  <View style={styles.flexOne}>
                    <Text style={[styles.moodTitleText, { color: COLORS.textPrimary }]}>
                      {moodMeta.label}
                    </Text>
                    <Text style={[styles.moodRatingSub, { color: COLORS.textSecondary }]}>
                      Rating: {moodMeta.value} / 5
                    </Text>
                  </View>
                </View>
              )}

              {isPhoto && activeRec.imageUri ? (
                <Image
                  source={{ uri: activeRec.imageUri }}
                  style={styles.photoPreview}
                  resizeMode="cover"
                />
              ) : null}

              {/* Feelings */}
              {!isPhoto && (
                <View style={styles.detailBlock}>
                  <Text style={[styles.sectionLabel, { color: COLORS.textSecondary }]}>
                    FEELINGS
                  </Text>
                  {activeRec.feelings.length > 0 ? (
                    <View style={styles.tagWrap}>
                      {activeRec.feelings.map((feel, idx) => (
                        <View
                          key={feel + '-' + idx}
                          style={[
                            styles.tagChip,
                            {
                              backgroundColor: COLORS.accentSoft,
                              borderColor: COLORS.accentSoftBorder,
                            },
                          ]}
                        >
                          <Text style={[styles.tagChipText, { color: COLORS.primaryAccent }]}>
                            {formatTagDisplay(feel)}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <Text style={[styles.emptyFieldText, { color: COLORS.textMuted }]}>
                      No feelings tagged for this entry.
                    </Text>
                  )}
                </View>
              )}

              {/* Activities & Context */}
              {!isPhoto && (
                <View style={styles.detailBlock}>
                  <Text style={[styles.sectionLabel, { color: COLORS.textSecondary }]}>
                    ACTIVITIES & CONTEXT
                  </Text>
                  {activeRec.activities.length > 0 ? (
                    <View style={styles.tagWrap}>
                      {activeRec.activities.map((act, idx) => (
                        <View
                          key={act + '-' + idx}
                          style={[
                            styles.tagChip,
                            {
                              backgroundColor: COLORS.amberSoft,
                              borderColor: COLORS.amberSoftBorder,
                            },
                          ]}
                        >
                          <Text style={[styles.tagChipText, { color: COLORS.accentAmber }]}>
                            {formatTagDisplay(act)}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <Text style={[styles.emptyFieldText, { color: COLORS.textMuted }]}>
                      No activities tagged for this entry.
                    </Text>
                  )}
                </View>
              )}

              {/* Personal Reflection */}
              <View style={styles.detailBlock}>
                <Text style={[styles.sectionLabel, { color: COLORS.textSecondary }]}>
                  PERSONAL REFLECTION
                </Text>
                {activeRec.title ? (
                  <Text style={[styles.reflectionTitle, { color: COLORS.textPrimary }]}>
                    {activeRec.title}
                  </Text>
                ) : null}
                {activeRec.note ? (
                  <Text style={[styles.reflectionBody, { color: COLORS.textSecondary }]}>
                    {activeRec.note}
                  </Text>
                ) : (
                  <Text style={[styles.emptyFieldText, { color: COLORS.textMuted }]}>
                    No personal note was written for this check-in.
                  </Text>
                )}
              </View>
            </View>
          )}
        </ScrollView>

        {/* Edit & Delete Actions */}
        {!isEditing && (
          <View style={[styles.footerContainer, { borderTopColor: COLORS.border }]}>
            <View style={styles.actionRow}>
              <TouchableOpacity
                onPress={() => setIsEditing(true)}
                style={[
                  styles.editEntryBtn,
                  {
                    backgroundColor: COLORS.accentSoft,
                    borderColor: COLORS.accentSoftBorder,
                  },
                ]}
              >
                <Feather name="edit-2" size={14} color={COLORS.primaryAccent} />
                <Text style={[styles.editEntryText, { color: COLORS.primaryAccent }]}>
                  Edit Entry
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => onRequestDelete(activeRec)}
                style={[
                  styles.deleteEntryBtn,
                  {
                    backgroundColor: isDark
                      ? 'rgba(255, 116, 125, 0.14)'
                      : 'rgba(230, 57, 70, 0.08)',
                    borderColor: COLORS.statusDanger,
                  },
                ]}
              >
                <Feather name="trash-2" size={14} color={COLORS.statusDanger} />
                <Text style={[styles.deleteEntryText, { color: COLORS.statusDanger }]}>
                  Delete
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    </SpringModal>
  );
}

const styles = StyleSheet.create({
  flexOne: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  headerTextCol: {
    flex: 1,
    paddingRight: 8,
  },
  metaTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  entryIdBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  entryIdText: {
    fontSize: 10.5,
    fontFamily: 'Manrope_800ExtraBold',
  },
  timeText: {
    fontSize: 12,
    fontFamily: 'Manrope_600SemiBold',
  },
  dateHeading: {
    fontSize: 17,
    fontFamily: 'Manrope_800ExtraBold',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyScroll: {
    maxHeight: 380,
  },
  moodBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginBottom: 16,
  },
  moodBannerEmoji: {
    fontSize: 28,
  },
  moodTitleText: {
    fontSize: 16,
    fontFamily: 'Manrope_800ExtraBold',
  },
  moodRatingSub: {
    fontSize: 12,
    fontFamily: 'Manrope_600SemiBold',
    marginTop: 2,
  },
  photoPreview: {
    width: '100%',
    height: 200,
    borderRadius: RADIUS.md,
    marginBottom: 16,
  },
  detailBlock: {
    marginBottom: 16,
  },
  sectionLabel: {
    fontSize: 10.5,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 1.1,
    marginBottom: 8,
  },
  tagWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginBottom: 10,
  },
  tagChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  tagChipText: {
    fontSize: 12,
    fontFamily: 'Manrope_600SemiBold',
  },
  emptyFieldText: {
    fontSize: 13,
    fontFamily: 'Manrope_500Medium',
    fontStyle: 'italic',
  },
  reflectionTitle: {
    fontSize: 16,
    fontFamily: 'Manrope_800ExtraBold',
    marginBottom: 4,
  },
  reflectionBody: {
    fontSize: 14,
    fontFamily: 'Manrope_500Medium',
    lineHeight: 21,
  },
  footerContainer: {
    paddingTop: 14,
    marginTop: 8,
    borderTopWidth: 1,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  editEntryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  editEntryText: {
    fontSize: 13.5,
    fontFamily: 'Manrope_700Bold',
  },
  deleteEntryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  deleteEntryText: {
    fontSize: 13.5,
    fontFamily: 'Manrope_700Bold',
  },
  editSection: {
    paddingBottom: 6,
  },
  moodPickerRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 14,
  },
  moodPickerBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 2,
    borderRadius: 12,
    borderWidth: 1,
  },
  moodPickerEmoji: {
    fontSize: 18,
    marginBottom: 2,
  },
  moodPickerLabel: {
    fontSize: 9.5,
    fontFamily: 'Manrope_700Bold',
  },
  textInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: 'Manrope_600SemiBold',
    marginBottom: 14,
  },
  textArea: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: 'Manrope_500Medium',
    minHeight: 92,
    marginBottom: 14,
  },
  editActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  secondaryActionBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  secondaryActionText: {
    fontSize: 14,
    fontFamily: 'Manrope_700Bold',
  },
  primaryActionBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  primaryActionText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: 'Manrope_700Bold',
  },
});