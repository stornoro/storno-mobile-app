import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Modal, StyleSheet, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import TextRecognition from '@react-native-ml-kit/text-recognition';
import { useTheme } from '../../hooks/useTheme';
import { spacing, type ThemeColors } from '../../theme';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { IconButton } from '../ui/IconButton';
import { ThemedText } from '../ui/ThemedText';
import { triggerHaptic } from '../../hooks/useHaptic';
import { extractIbans, bankNameFromIban, parseEpcQr } from '../../utils/iban';

export interface ScannedIban { iban: string; bankName: string | null; holder?: string }

interface Props {
  visible: boolean;
  onClose: () => void;
  onFound: (result: ScannedIban) => void;
}

/**
 * Point the camera at a bank card, a statement, the bank app or a payment QR: the IBAN is read
 * on the device (ML Kit text recognition, or the EPC QR payload) and handed back with the bank
 * name derived from its code. Nothing leaves the phone.
 */
export function IbanScannerSheet({ visible, onClose, onFound }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { t } = useTranslation();
  const [permission, requestPermission] = useCameraPermissions();
  const [torchOn, setTorchOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const cameraRef = useRef<CameraView | null>(null);
  const doneRef = useRef(false);
  const [cameraReady, setCameraReady] = useState(false);
  const busyRef = useRef(false);

  useEffect(() => {
    if (!visible) return;
    doneRef.current = false;
    busyRef.current = false;
    setCameraReady(false);
    setBusy(false);
    setMessage(null);
    setTorchOn(false);
    if (permission && !permission.granted && permission.canAskAgain) void requestPermission();
  }, [visible, permission?.granted, permission?.canAskAgain, permission, requestPermission]);

  function deliver(iban: string, holder?: string) {
    if (doneRef.current) return;
    doneRef.current = true;
    triggerHaptic('success');
    onFound({ iban, bankName: bankNameFromIban(iban), holder });
  }

  function handleBarcode(result: BarcodeScanningResult) {
    const epc = parseEpcQr(result.data);
    if (epc) { deliver(epc.iban, epc.name); return; }
    const [iban] = extractIbans(result.data);
    if (iban) deliver(iban);
  }

  /** One recognition pass over the current frame. Silent when automatic; tells the user when manual. */
  async function recognizeFrame(manual: boolean) {
    if (busyRef.current || doneRef.current || !cameraRef.current) return;
    busyRef.current = true;
    if (manual) { setBusy(true); setMessage(null); }
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.6, skipProcessing: true, shutterSound: false });
      if (!photo?.uri) throw new Error('no photo');
      const result = await TextRecognition.recognize(photo.uri);
      const [iban] = extractIbans(result.text);
      if (iban) deliver(iban);
      else if (manual) setMessage(t('bankAccounts.scan.notFound'));
    } catch {
      if (manual) setMessage(t('bankAccounts.scan.failed'));
    } finally {
      busyRef.current = false;
      if (manual) setBusy(false);
    }
  }

  // like the bank apps: the IBAN is read as soon as it is in the frame, one pass every ~1.5 s
  useEffect(() => {
    if (!visible || !cameraReady || !permission?.granted) return;
    const timer = setInterval(() => { void recognizeFrame(false); }, 1500);
    return () => clearInterval(timer);
  }, [visible, cameraReady, permission?.granted]);

  const capture = () => recognizeFrame(true);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.root}>
        {permission == null ? (
          <View style={styles.center}><ActivityIndicator color={colors.onPrimary} /></View>
        ) : !permission.granted ? (
          <View style={styles.center}>
            <View style={styles.permIcon}><Icon name="camera-outline" size={36} color={colors.onPrimary} /></View>
            <ThemedText variant="sectionTitle" style={styles.permTitle}>{t('pos.scanner.permissionTitle')}</ThemedText>
            <ThemedText variant="secondary" style={styles.permHint}>{t('bankAccounts.scan.permissionHint')}</ThemedText>
            {permission.canAskAgain ? (
              <Button title={t('pos.scanner.grant')} onPress={requestPermission} style={styles.permBtn} />
            ) : (
              <ThemedText variant="secondary" style={[styles.permHint, { marginTop: spacing.sm }]}>{t('pos.scanner.openSettings')}</ThemedText>
            )}
            <IconButton
              icon="close"
              variant="primary"
              accessibilityLabel={t('common.close')}
              onPress={onClose}
              style={[styles.closeOverlay, { top: insets.top + spacing.sm }]}
            />
          </View>
        ) : (
          <>
            <CameraView
              ref={cameraRef}
              style={StyleSheet.absoluteFill}
              facing="back"
              enableTorch={torchOn}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={handleBarcode}
              onCameraReady={() => setCameraReady(true)}
            />
            <View style={styles.reticuleWrap} pointerEvents="none">
              <View style={styles.reticule}>
                <View style={[styles.corner, styles.cornerTL]} />
                <View style={[styles.corner, styles.cornerTR]} />
                <View style={[styles.corner, styles.cornerBL]} />
                <View style={[styles.corner, styles.cornerBR]} />
              </View>
              <ThemedText variant="secondary" style={styles.reticuleHint}>{message ?? t('bankAccounts.scan.aim')}</ThemedText>
            </View>
            <View style={[styles.topBar, { top: insets.top + spacing.sm }]} pointerEvents="box-none">
              <IconButton icon="close" variant="primary" accessibilityLabel={t('common.close')} onPress={onClose} />
              <ThemedText variant="rowTitle" style={styles.topTitle}>{t('bankAccounts.scan.title')}</ThemedText>
              <IconButton
                icon={torchOn ? 'flashlight' : 'flashlight-outline'}
                variant="primary"
                accessibilityLabel={t('bankAccounts.scan.title')}
                onPress={() => setTorchOn((v) => !v)}
              />
            </View>
            <View style={[styles.bottomBar, { bottom: insets.bottom + spacing.md }]} pointerEvents="box-none">
              <Button
                title={t('bankAccounts.scan.shutterHint')}
                icon="text-outline"
                loading={busy}
                onPress={capture}
                style={styles.shutter}
              />
            </View>
          </>
        )}
      </View>
    </Modal>
  );
}

function createStyles(colors: ThemeColors) {
  const corner = { position: 'absolute' as const, width: 28, height: 28, borderColor: colors.onPrimary };
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: 'black' },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg },
    permIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(255,255,255,0.12)', justifyContent: 'center', alignItems: 'center', marginBottom: spacing.md },
    permTitle: { color: colors.onPrimary, textAlign: 'center' },
    permHint: { color: 'rgba(255,255,255,0.7)', textAlign: 'center', marginTop: spacing.xs, maxWidth: 320 },
    permBtn: { marginTop: spacing.lg },
    closeOverlay: { position: 'absolute', right: spacing.md },
    topBar: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md },
    topTitle: { color: colors.onPrimary },
    reticuleWrap: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center' },
    reticule: { width: 320, height: 110 },
    corner,
    cornerTL: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 8 },
    cornerTR: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 8 },
    cornerBL: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 8 },
    cornerBR: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 8 },
    reticuleHint: { color: colors.onPrimary, marginTop: spacing.md, textAlign: 'center', paddingHorizontal: spacing.lg, textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 4 },
    bottomBar: { position: 'absolute', left: spacing.md, right: spacing.md, alignItems: 'center' },
    shutter: { alignSelf: 'stretch' },
  });
}
