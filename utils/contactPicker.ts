import {
  Contact,
  ContactField,
  getPermissionsAsync,
  requestPermissionsAsync,
} from 'expo-contacts';

export interface PickedPhoneOption {
  label: string;
  number: string;
}

export type ContactPickerResult =
  | { status: 'picked_single'; name: string; phone: string }
  | { status: 'picked_multiple'; name: string; phones: PickedPhoneOption[] }
  | { status: 'no_phone'; name: string }
  | { status: 'cancelled' }
  | { status: 'permission_denied' }
  | { status: 'error'; message: string };

/**
 * Opens the device's native contact diary picker after requesting permission on user action.
 * Never scans or stores the user's full address book.
 */
export async function pickEmergencyContactFromDevice(): Promise<ContactPickerResult> {
  try {
    const currentPerm = await getPermissionsAsync();
    let granted = Boolean(currentPerm.granted || currentPerm.status === 'granted');

    if (!granted) {
      const requested = await requestPermissionsAsync();
      granted = Boolean(requested.granted || requested.status === 'granted');
    }

    if (!granted) {
      return { status: 'permission_denied' };
    }

    const picked = await Contact.presentPicker();
    if (!picked) {
      return { status: 'cancelled' };
    }

    const details = await picked.getDetails([
      ContactField.FULL_NAME,
      ContactField.GIVEN_NAME,
      ContactField.FAMILY_NAME,
      ContactField.PHONES,
    ]);

    const fullName =
      (details.fullName && details.fullName.trim()) ||
      [details.givenName, details.familyName].filter(Boolean).join(' ').trim() ||
      'Trusted Contact';

    const rawPhones = Array.isArray(details.phones) ? details.phones : [];
    const seen = new Set<string>();
    const uniquePhones: PickedPhoneOption[] = [];

    for (const p of rawPhones) {
      const num = typeof p?.number === 'string' ? p.number.trim() : '';
      if (!num) continue;
      const normalized = num.replace(/[^\d+]/g, '');
      if (!normalized || seen.has(normalized)) continue;
      seen.add(normalized);
      uniquePhones.push({
        label: typeof p?.label === 'string' && p.label.trim() ? p.label.trim() : 'Phone',
        number: num,
      });
    }

    if (uniquePhones.length === 0) {
      return { status: 'no_phone', name: fullName };
    }

    if (uniquePhones.length === 1) {
      return { status: 'picked_single', name: fullName, phone: uniquePhones[0].number };
    }

    return { status: 'picked_multiple', name: fullName, phones: uniquePhones };
  } catch {
    return {
      status: 'error',
      message: 'Could not open your phone contacts right now. You can add a contact manually instead.',
    };
  }
}
