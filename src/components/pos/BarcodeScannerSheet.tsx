import React, { useEffect, useRef, useState } from 'react';
import { View, Modal, StyleSheet, ActivityIndicator, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import { CameraView, useCameraPermissions, type BarcodeScanningResult, type BarcodeType } from 'expo-camera';

import { spacing } from '../../theme';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { IconButton } from '../ui/IconButton';
import { ThemedText } from '../ui/ThemedText';
import { triggerHaptic } from '../../hooks/useHaptic';

interface BarcodeScannerSheetProps {
  visible: boolean;
  onClose: () => void;
  /** Called once when a barcode is decoded; the parent decides what to do
   *  (look up product, add to cart, open quick-add prefilled, etc). */
  onScanned: (data: string, type: string) => void;
}

// The scanner always sits on a live camera feed, so its controls use fixed light-on-dark
// colours instead of the theme palette.
const CAMERA_BG = 'rgba(0,0,0,1)';
const CAMERA_SCRIM = 'rgba(0,0,0,0.5)';
const CAMERA_FG = 'rgba(255,255,255,1)';
const CAMERA_FG_DIM = 'rgba(255,255,255,0.7)';

/** Common product/inventory barcode symbologies — covers EAN-13/8 (groceries),
 *  UPC-A/E (US imports), Code 128 / Code 39 (warehouse labels), QR (vouchers). */
const BARCODE_TYPES: BarcodeType[] = [
  'ean13',
  'ean8',
  'upc_a',
  'upc_e',
  'code128',
  'code39',
  'qr',
  'codabar',
  'itf14',
];

export function BarcodeScannerSheet(props: BarcodeScannerSheetProps) {
  const { visible, onClose, onScanned } = props;
  const { t } = useTranslation();

  const [permission, requestPermission] = useCameraPermissions();
  const [torchOn, setTorchOn] = useState(false);

  // Avoid firing onScanned repeatedly for the same code while the camera holds focus.
  const cooldownRef = useRef<number>(0);

  useEffect(() => {
    if (!visible) return;
    cooldownRef.current = 0;
    setTorchOn(false);
    if (permission && !permission.granted && permission.canAskAgain) {
      void requestPermission();
    }
  }, [visible, permission?.granted, permission?.canAskAgain, permission, requestPermission]);

  function handleBarcode(result: BarcodeScanningResult) {
    const now = Date.now();
    if (now - cooldownRef.current < 1500) return; // debounce same scan
    cooldownRef.current = now;
    triggerHaptic('success');
    onScanned(result.data, result.type);
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.root}>
        {permission == null ? (
          <View style={styles.center}>
            <ActivityIndicator color={CAMERA_FG} />
          </View>
        ) : !permission.granted ? (
          <View style={styles.center}>
            <View style={styles.permIcon}>
              <Icon name="camera-outline" size={36} color={CAMERA_FG} />
            </View>
            <ThemedText variant="sectionTitle" style={[styles.centerText, { color: CAMERA_FG }]}>
              {t('pos.scanner.permissionTitle')}
            </ThemedText>
            <ThemedText variant="secondary" style={[styles.centerText, styles.permHint, { color: CAMERA_FG_DIM }]}>
              {t('pos.scanner.permissionHint')}
            </ThemedText>
            {permission.canAskAgain ? (
              <Button title={t('pos.scanner.grant')} onPress={requestPermission} style={styles.permBtn} />
            ) : (
              <ThemedText
                variant="secondary"
                style={[styles.centerText, styles.permHint, { color: CAMERA_FG_DIM, marginTop: spacing.sm }]}
              >
                {t('pos.scanner.openSettings')}
              </ThemedText>
            )}
            <IconButton
              icon="close"
              color={CAMERA_FG}
              onPress={onClose}
              accessibilityLabel={t('common.close')}
              style={[styles.closeOverlay, styles.scrim]}
            />
          </View>
        ) : (
          <>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              enableTorch={torchOn}
              barcodeScannerSettings={{ barcodeTypes: BARCODE_TYPES }}
              onBarcodeScanned={handleBarcode}
            />

            {/* Aiming reticule */}
            <View style={styles.reticuleWrap} pointerEvents="none">
              <View style={styles.reticule}>
                <View style={[styles.corner, styles.cornerTL]} />
                <View style={[styles.corner, styles.cornerTR]} />
                <View style={[styles.corner, styles.cornerBL]} />
                <View style={[styles.corner, styles.cornerBR]} />
              </View>
              <ThemedText variant="footnote" style={[styles.reticuleHint, { color: CAMERA_FG }]}>
                {t('pos.scanner.aim')}
              </ThemedText>
            </View>

            {/* Top bar */}
            <View style={styles.topBar} pointerEvents="box-none">
              <IconButton
                icon="close"
                color={CAMERA_FG}
                onPress={onClose}
                accessibilityLabel={t('common.close')}
                style={styles.scrim}
              />
              <ThemedText variant="rowTitle" style={{ color: CAMERA_FG }}>{t('pos.scanner.title')}</ThemedText>
              <IconButton
                icon={torchOn ? 'flashlight' : 'flashlight-outline'}
                color={CAMERA_FG}
                onPress={() => setTorchOn((v) => !v)}
                accessibilityLabel={t('pos.scanner.torch')}
                accessibilityState={{ checked: torchOn }}
                style={styles.scrim}
              />
            </View>
          </>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: CAMERA_BG,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  centerText: { textAlign: 'center' },
  permIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  permHint: {
    marginTop: spacing.xs,
    maxWidth: 320,
  },
  permBtn: { marginTop: spacing.lg, paddingHorizontal: spacing.lg },
  scrim: { backgroundColor: CAMERA_SCRIM },
  closeOverlay: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 60 : 20,
    right: 16,
  },
  topBar: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 50 : 16,
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reticuleWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  reticule: {
    width: 260,
    height: 180,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderColor: CAMERA_FG,
  },
  cornerTL: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3 },
  cornerTR: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3 },
  cornerBL: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3 },
  cornerBR: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3 },
  reticuleHint: { marginTop: spacing.md },
});
