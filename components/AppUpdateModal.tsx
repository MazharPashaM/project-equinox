import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { RADIUS, useTheme } from '../theme';
import SpringModal from './SpringModal';
import {
  AppUpdateInfo,
  checkForAppUpdate,
  dismissUpdateForVersion,
  downloadAndInstallUpdate,
} from '../utils/appUpdater';

export default function AppUpdateModal() {
  const { COLORS } = useTheme();
  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      const info = await checkForAppUpdate();
      if (active && info) {
        setUpdateInfo(info);
      }
    }, 2500);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  const handleLater = async () => {
    if (isDownloading) return;
    if (updateInfo) {
      await dismissUpdateForVersion(updateInfo.latestVersion);
    }
    setUpdateInfo(null);
    setErrorMsg(null);
  };

  const handleUpdateNow = async () => {
    if (!updateInfo || isDownloading) return;
    setIsDownloading(true);
    setProgress(0);
    setErrorMsg(null);
    try {
      await downloadAndInstallUpdate(updateInfo, (fraction) => {
        setProgress(fraction);
      });
      setUpdateInfo(null);
    } catch (err: any) {
      setErrorMsg(
        err?.message || 'Download failed. Check your connection and try again.'
      );
    } finally {
      setIsDownloading(false);
    }
  };

  if (!updateInfo) return null;

  const sizeMb =
    updateInfo.apkSizeBytes && updateInfo.apkSizeBytes > 0
      ? ` · ${(updateInfo.apkSizeBytes / (1024 * 1024)).toFixed(1)} MB`
      : '';

  return (
    <SpringModal visible={!!updateInfo} onClose={handleLater}>
      <View style={styles.headerRow}>
        <View
          style={[
            styles.iconWrap,
            {
              backgroundColor: COLORS.amberSoft,
              borderColor: COLORS.amberSoftBorder,
            },
          ]}
        >
          <Feather name="download-cloud" size={20} color={COLORS.accentAmber} />
        </View>
        <View style={styles.headerTextCol}>
          <Text style={[styles.badge, { color: COLORS.accentAmber }]}>
            UPDATE AVAILABLE · v{updateInfo.latestVersion}
            {sizeMb}
          </Text>
          <Text style={[styles.title, { color: COLORS.textPrimary }]}>
            {updateInfo.releaseName}
          </Text>
        </View>
      </View>

      <ScrollView
        style={styles.notesScroll}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.notesText, { color: COLORS.textSecondary }]}>
          {updateInfo.releaseNotes}
        </Text>
      </ScrollView>

      {isDownloading && (
        <View style={styles.progressWrap}>
          <View
            style={[
              styles.progressTrack,
              { backgroundColor: COLORS.surfaceElevated },
            ]}
          >
            <View
              style={[
                styles.progressFill,
                {
                  backgroundColor: COLORS.accentElectricBlue,
                  width: `${Math.round(progress * 100)}%`,
                },
              ]}
            />
          </View>
          <Text style={[styles.progressLabel, { color: COLORS.textSecondary }]}>
            Downloading update… {Math.round(progress * 100)}%
          </Text>
        </View>
      )}

      {errorMsg && (
        <Text style={[styles.errorText, { color: COLORS.statusDanger }]}>
          {errorMsg}
        </Text>
      )}

      <View style={styles.actions}>
        <TouchableOpacity
          style={[
            styles.btnCancel,
            {
              borderColor: COLORS.border,
              opacity: isDownloading ? 0.5 : 1,
            },
          ]}
          disabled={isDownloading}
          onPress={handleLater}
        >
          <Text style={[styles.btnCancelText, { color: COLORS.textPrimary }]}>
            Later
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.btnUpdate,
            {
              backgroundColor: COLORS.accentElectricBlue,
              opacity: isDownloading ? 0.75 : 1,
            },
          ]}
          disabled={isDownloading}
          onPress={handleUpdateNow}
        >
          <Text style={[styles.btnUpdateText, { color: '#FFFFFF' }]}>
            {isDownloading ? 'Downloading…' : 'Update Now'}
          </Text>
        </TouchableOpacity>
      </View>
    </SpringModal>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextCol: { flex: 1 },
  badge: {
    fontSize: 11,
    fontFamily: 'Manrope_800ExtraBold',
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  title: {
    fontSize: 18,
    fontFamily: 'Manrope_800ExtraBold',
  },
  notesScroll: {
    maxHeight: 150,
    marginBottom: 16,
  },
  notesText: {
    fontSize: 13.5,
    fontFamily: 'Manrope_500Medium',
    lineHeight: 20,
  },
  progressWrap: {
    marginBottom: 14,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 6,
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressLabel: {
    fontSize: 12,
    fontFamily: 'Manrope_600SemiBold',
    textAlign: 'center',
  },
  errorText: {
    fontSize: 12.5,
    fontFamily: 'Manrope_600SemiBold',
    textAlign: 'center',
    marginBottom: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  btnCancel: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  btnCancelText: {
    fontSize: 14.5,
    fontFamily: 'Manrope_700Bold',
  },
  btnUpdate: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  btnUpdateText: {
    fontSize: 14.5,
    fontFamily: 'Manrope_700Bold',
  },
});
