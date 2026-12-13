import { asyncStorageStore, resetAllTestStores } from './setupMocks';
import {
  SENSITIVE_STORAGE_KEYS,
  eraseAllUserData,
  resetCachedMasterKeyForTests,
} from '../utils/secureStorage';
import {
  addCustomEmergencyContact,
  getCustomEmergencyContacts,
  removeCustomEmergencyContact,
} from '../utils/supportConfig';
import { pickEmergencyContactFromDevice } from '../utils/contactPicker';

let mockContactsPermGranted = true;
let mockPickedContact: any = null;

jest.mock('expo-contacts', () => ({
  __esModule: true,
  ContactField: {
    FULL_NAME: 'fullName',
    GIVEN_NAME: 'givenName',
    FAMILY_NAME: 'familyName',
    PHONES: 'phones',
  },
  getPermissionsAsync: jest.fn(async () => ({
    granted: mockContactsPermGranted,
    status: mockContactsPermGranted ? 'granted' : 'denied',
  })),
  requestPermissionsAsync: jest.fn(async () => ({
    granted: mockContactsPermGranted,
    status: mockContactsPermGranted ? 'granted' : 'denied',
  })),
  Contact: {
    presentPicker: jest.fn(async () => mockPickedContact),
  },
}));

describe('custom emergency contacts & phone contact picker', () => {
  beforeEach(() => {
    resetAllTestStores();
    resetCachedMasterKeyForTests();
    mockContactsPermGranted = true;
    mockPickedContact = null;
  });

  test('saves custom emergency contacts encrypted and prevents duplicate numbers', async () => {
    const added = await addCustomEmergencyContact({
      name: 'Amma',
      phone: '+91 98765 43210',
      relationship: 'Parent',
      source: 'manual',
    });
    expect(added).toHaveLength(1);
    expect(added[0].name).toBe('Amma');

    const raw = asyncStorageStore.get(SENSITIVE_STORAGE_KEYS.CUSTOM_EMERGENCY_CONTACTS)!;
    expect(raw).not.toContain('98765');
    expect(JSON.parse(raw).alg).toBe('aes-256-gcm');

    await expect(
      addCustomEmergencyContact({
        name: 'Duplicate',
        phone: '+919876543210',
        source: 'manual',
      })
    ).rejects.toThrow(/already saved/i);

    const afterRemove = await removeCustomEmergencyContact(added[0].id);
    expect(afterRemove).toHaveLength(0);
  });

  test('pickEmergencyContactFromDevice handles permission denial, cancel, single, and multiple phones', async () => {
    mockContactsPermGranted = false;
    expect((await pickEmergencyContactFromDevice()).status).toBe('permission_denied');

    mockContactsPermGranted = true;
    mockPickedContact = null;
    expect((await pickEmergencyContactFromDevice()).status).toBe('cancelled');

    mockPickedContact = {
      getDetails: jest.fn(async () => ({
        fullName: 'Rohan Sharma',
        phones: [{ label: 'mobile', number: '+91 99887 76655' }],
      })),
    };
    const single = await pickEmergencyContactFromDevice();
    expect(single).toEqual({
      status: 'picked_single',
      name: 'Rohan Sharma',
      phone: '+91 99887 76655',
    });

    mockPickedContact = {
      getDetails: jest.fn(async () => ({
        fullName: 'Dr. Nair',
        phones: [
          { label: 'mobile', number: '9112233445' },
          { label: 'work', number: '080-22334455' },
        ],
      })),
    };
    const multi = await pickEmergencyContactFromDevice();
    expect(multi.status).toBe('picked_multiple');
  });

  test('eraseAllUserData wipes custom emergency contacts completely', async () => {
    await addCustomEmergencyContact({
      name: 'Best Friend',
      phone: '9876501234',
      source: 'phone_contacts',
    });
    expect(await getCustomEmergencyContacts()).toHaveLength(1);

    const res = await eraseAllUserData();
    expect(res.success).toBe(true);
    expect(await getCustomEmergencyContacts()).toHaveLength(0);
  });
});
