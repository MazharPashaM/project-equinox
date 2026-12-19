import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Linking,
  Share,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { RADIUS, useTheme } from '../theme';
import {
  CustomEmergencyContact,
  addCustomEmergencyContact,
  normalizeDialablePhone,
  removeCustomEmergencyContact,
} from '../utils/supportConfig';
import {
  PickedPhoneOption,
  pickEmergencyContactFromDevice,
} from '../utils/contactPicker';

interface TrustedContactsSectionProps {
  contacts: CustomEmergencyContact[];
  onContactsChange: (next: CustomEmergencyContact[]) => void;
  onDial: (dialablePhone: string, label: string) => void;
  onNotice: (title: string, message: string) => void;
}

export default function TrustedContactsSection({
  contacts,
  onContactsChange,
  onDial,
  onNotice,
}: TrustedContactsSectionProps) {
  const { COLORS, isDark } = useTheme();

  const [isPicking, setIsPicking] = useState(false);
  const [multiPhoneCandidate, setMultiPhoneCandidate] = useState<{
    name: string;
    phones: PickedPhoneOption[];
  } | null>(null);
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualPhone, setManualPhone] = useState('');
  const [manualRelation, setManualRelation] = useState('');

  const handlePickFromPhone = async () => {
    if (isPicking) return;
    setIsPicking(true);
    try {
      const res = await pickEmergencyContactFromDevice();
      if (res.status === 'cancelled') return;

      if (res.status === 'permission_denied') {
        onNotice(
          'Contacts Permission Needed',
          'Permission to access phone contacts was denied. You can still add a trusted contact manually below.'
        );
        setShowManualForm(true);
        return;
      }

      if (res.status === 'error') {
        onNotice('Contacts Unavailable', res.message);
        return;
      }

      if (res.status === 'no_phone') {
        setManualName(res.name);
        setManualPhone('');
        setShowManualForm(true);
        onNotice(
          'No Phone Number Found',
          `${res.name} does not have a phone number saved in your phone contacts. Enter one below or choose another contact.`
        );
        return;
      }

      if (res.status === 'picked_multiple') {
        setMultiPhoneCandidate({ name: res.name, phones: res.phones });
        setShowManualForm(false);
        return;
      }

      const updated = await addCustomEmergencyContact({
        name: res.name,
        phone: res.phone,
        source: 'phone_contacts',
      });
      onContactsChange(updated);
    } catch (err: any) {
      onNotice('Could Not Add Contact', err?.message || 'Please try again.');
    } finally {
      setIsPicking(false);
    }
  };

  const handleSelectMultiPhone = async (option: PickedPhoneOption) => {
    if (!multiPhoneCandidate) return;
    try {
      const updated = await addCustomEmergencyContact({
        name: multiPhoneCandidate.name,
        phone: option.number,
        relationship: option.label,
        source: 'phone_contacts',
      });
      onContactsChange(updated);
      setMultiPhoneCandidate(null);
    } catch (err: any) {
      onNotice('Could Not Add Contact', err?.message || 'Please try again.');
    }
  };

  const handleSaveManual = async () => {
    try {
      const updated = await addCustomEmergencyContact({
        name: manualName,
        phone: manualPhone,
        relationship: manualRelation,
        source: 'manual',
      });
      onContactsChange(updated);
      setManualName('');
      setManualPhone('');
      setManualRelation('');
      setShowManualForm(false);
    } catch (err: any) {
      onNotice('Invalid Contact', err?.message || 'Enter a valid name and phone number.');
    }
  };

  const handleRemove = async (id: string) => {
    try {
      const updated = await removeCustomEmergencyContact(id);
      onContactsChange(updated);
    } catch {
      onNotice('Error', 'Could not remove that contact. Please try again.');
    }
  };

  const handleWhatsApp = async (phone: string, name: string) => {
    const dialable = normalizeDialablePhone(phone);
    const digitsOnly = dialable.replace(/[^\d]/g, '');
    const message =
      `Hey ${name}, I’m having a tough moment and could really use someone to talk to right now.`;

    if (digitsOnly.length >= 7) {
      const waUrl = `https://wa.me/${digitsOnly}?text=${encodeURIComponent(message)}`;
      try {
        const supported = await Linking.canOpenURL(waUrl);
        if (supported) {
          await Linking.openURL(waUrl);
          return;
        }
      } catch {
        // Fallback to Share sheet below
      }
    }

    try {
      await Share.share({ message });
    } catch {
      onNotice('Messaging Unavailable', 'Could not open WhatsApp or share sheet.');
    }
  };

  return (
    <View style={styles.wrapper}>
      {contacts.map((contact) => (
        <View
          key={contact.id}
          style={[
            styles.contactCard,
            { backgroundColor: COLORS.surfaceElevated, borderColor: COLORS.border },
          ]}
        >
          <TouchableOpacity
            style={styles.contactMain}
            onPress={() =>
              onDial(normalizeDialablePhone(contact.phone), contact.name)
            }
            activeOpacity={0.78}
            accessibilityRole="button"
            accessibilityLabel={`Call ${contact.name} at ${contact.phone}`}
          >
            <View style={styles.contactTextCol}>
              <Text
                style={[styles.contactName, { color: COLORS.textPrimary }]}
                maxFontSizeMultiplier={1.25}
              >
                {contact.name}
                {contact.relationship ? ` · ${contact.relationship}` : ''}
              </Text>
              <Text
                style={[styles.contactPhone, { color: COLORS.textSecondary }]}
                maxFontSizeMultiplier={1.2}
              >
                {contact.phone}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => handleWhatsApp(contact.phone, contact.name)}
              style={[
                styles.iconActionBtn,
                {
                  backgroundColor: COLORS.amberSoft,
                  borderColor: COLORS.amberSoftBorder,
                  marginRight: 8,
                },
              ]}
              hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
              accessibilityRole="button"
              accessibilityLabel={`Message ${contact.name} on WhatsApp`}
            >
              <Feather name="message-circle" size={16} color={COLORS.accentAmber} />
            </TouchableOpacity>

            <View
              style={[
                styles.iconActionBtn,
                {
                  backgroundColor: COLORS.accentSoft,
                  borderColor: COLORS.accentSoftBorder,
                },
              ]}
            >
              <Feather name="phone-call" size={16} color={COLORS.primaryAccent} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handleRemove(contact.id)}
            style={styles.removeBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel={`Remove ${contact.name}`}
          >
            <Feather name="trash-2" size={15} color={COLORS.textMuted} />
          </TouchableOpacity>
        </View>
      ))}

      {multiPhoneCandidate && (
        <View
          style={[
            styles.subPanel,
            { backgroundColor: COLORS.surfaceElevated, borderColor: COLORS.primaryAccent },
          ]}
        >
          <Text style={[styles.subPanelTitle, { color: COLORS.textPrimary }]}>
            Choose a number for {multiPhoneCandidate.name}
          </Text>
          {multiPhoneCandidate.phones.map((opt) => (
            <TouchableOpacity
              key={opt.number}
              style={[styles.phoneOptionBtn, { borderColor: COLORS.border }]}
              onPress={() => handleSelectMultiPhone(opt)}
            >
              <Text style={[styles.phoneOptionText, { color: COLORS.textPrimary }]}>
                {opt.label}: {opt.number}
              </Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            onPress={() => setMultiPhoneCandidate(null)}
            style={styles.cancelLink}
          >
            <Text style={[styles.cancelLinkText, { color: COLORS.textSecondary }]}>
              Cancel
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {showManualForm && (
        <View
          style={[
            styles.subPanel,
            { backgroundColor: COLORS.surfaceElevated, borderColor: COLORS.border },
          ]}
        >
          <Text style={[styles.subPanelTitle, { color: COLORS.textPrimary }]}>
            Add Trusted Contact
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: isDark ? COLORS.backgroundPrimary : COLORS.surfaceCard,
                borderColor: COLORS.border,
                color: COLORS.textPrimary,
              },
            ]}
            placeholder="Name (e.g., Mom, Best Friend)"
            placeholderTextColor={COLORS.textMuted}
            value={manualName}
            onChangeText={setManualName}
          />
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: isDark ? COLORS.backgroundPrimary : COLORS.surfaceCard,
                borderColor: COLORS.border,
                color: COLORS.textPrimary,
              },
            ]}
            placeholder="Phone Number"
            placeholderTextColor={COLORS.textMuted}
            keyboardType="phone-pad"
            value={manualPhone}
            onChangeText={setManualPhone}
          />
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: isDark ? COLORS.backgroundPrimary : COLORS.surfaceCard,
                borderColor: COLORS.border,
                color: COLORS.textPrimary,
              },
            ]}
            placeholder="Relationship (optional)"
            placeholderTextColor={COLORS.textMuted}
            value={manualRelation}
            onChangeText={setManualRelation}
          />
          <View style={styles.formActions}>
            <TouchableOpacity
              style={[styles.smallBtn, { borderColor: COLORS.border, borderWidth: 1 }]}
              onPress={() => setShowManualForm(false)}
            >
              <Text style={[styles.smallBtnText, { color: COLORS.textSecondary }]}>
                Cancel
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.smallBtn, { backgroundColor: COLORS.accentElectricBlue }]}
              onPress={handleSaveManual}
            >
              <Text style={[styles.smallBtnText, { color: '#FFFFFF' }]}>Save</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <View style={styles.addRow}>
        <TouchableOpacity
          style={[
            styles.addBtnPrimary,
            {
              backgroundColor: COLORS.accentSoft,
              borderColor: COLORS.accentSoftBorder,
            },
          ]}
          onPress={handlePickFromPhone}
          disabled={isPicking}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Add emergency contact from phone contacts"
        >
          <Feather name="book-open" size={15} color={COLORS.primaryAccent} />
          <Text
            style={[styles.addBtnPrimaryText, { color: COLORS.primaryAccent }]}
            maxFontSizeMultiplier={1.2}
          >
            {isPicking ? 'Opening Contacts...' : 'From Phone Contacts'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.addBtnSecondary, { borderColor: COLORS.border }]}
          onPress={() => {
            setMultiPhoneCandidate(null);
            setShowManualForm((prev) => !prev);
          }}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Add emergency contact manually"
        >
          <Feather name="edit-2" size={14} color={COLORS.textSecondary} />
          <Text
            style={[styles.addBtnSecondaryText, { color: COLORS.textSecondary }]}
            maxFontSizeMultiplier={1.2}
          >
            Manual
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 10,
  },
  contactCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  contactMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  contactTextCol: {
    flex: 1,
    paddingRight: 10,
  },
  contactName: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 14,
    marginBottom: 2,
  },
  contactPhone: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 12.5,
  },
  iconActionBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeBtn: {
    marginLeft: 10,
    padding: 6,
  },
  subPanel: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  subPanelTitle: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13.5,
    marginBottom: 2,
  },
  phoneOptionBtn: {
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  phoneOptionText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
  },
  cancelLink: {
    alignSelf: 'flex-end',
    paddingVertical: 4,
  },
  cancelLinkText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12.5,
  },
  input: {
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    fontFamily: 'Manrope_500Medium',
  },
  formActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
  smallBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
  },
  smallBtnText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
  },
  addRow: {
    flexDirection: 'row',
    gap: 10,
  },
  addBtnPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  addBtnPrimaryText: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 13,
  },
  addBtnSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  addBtnSecondaryText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
  },
});
