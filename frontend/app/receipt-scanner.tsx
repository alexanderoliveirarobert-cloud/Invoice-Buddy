import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  TextInput,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Image
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { COLORS } from '../src/utils/constants';
import { receiptApi, clientApi } from '../src/utils/api';
import { Receipt, ReceiptCreate, Client } from '../src/types';
import { LoadingSpinner } from '../src/components/LoadingSpinner';

export default function ReceiptScannerScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const receiptId = params.id as string | undefined;
  const isEditing = !!receiptId;

  const [permission, requestPermission] = useCameraPermissions();
  const [isLoading, setIsLoading] = useState(isEditing);
  const [isSaving, setIsSaving] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [receipt, setReceipt] = useState<ReceiptCreate>({
    vendor_name: '',
    date: new Date().toISOString().split('T')[0],
    total_amount: undefined,
    line_items: '',
    client_id: undefined,
    project_tag: '',
    notes: '',
    image_base64: undefined,
  });

  useEffect(() => {
    fetchClients();
    if (receiptId) {
      fetchReceipt();
    }
  }, [receiptId]);

  const fetchClients = async () => {
    try {
      const data = await clientApi.getAll();
      setClients(data);
    } catch (error) {
      console.error('Error fetching clients:', error);
    }
  };

  const fetchReceipt = async () => {
    try {
      const data = await receiptApi.get(receiptId!);
      setReceipt({
        vendor_name: data.vendor_name || '',
        date: data.date || '',
        total_amount: data.total_amount,
        line_items: data.line_items || '',
        client_id: data.client_id,
        project_tag: data.project_tag || '',
        notes: data.notes || '',
        image_base64: data.image_base64,
      });
      if (data.image_base64) {
        setCapturedImage(data.image_base64);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to load receipt');
      router.back();
    } finally {
      setIsLoading(false);
    }
  };

  const handleCapture = async (camera: any) => {
    try {
      const photo = await camera.takePictureAsync({ 
        base64: true,
        quality: 0.5 
      });
      setCapturedImage(photo.base64);
      setReceipt({ ...receipt, image_base64: photo.base64 });
      setShowCamera(false);
      
      // TODO: Implement OCR here to extract receipt data
      // For now, just use the image
      Alert.alert(
        'Receipt Captured',
        'Please manually enter the receipt details below.',
        [{ text: 'OK' }]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to capture photo');
    }
  };

  const handlePickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      setCapturedImage(result.assets[0].base64);
      setReceipt({ ...receipt, image_base64: result.assets[0].base64 });
    }
  };

  const handleSave = async () => {
    if (!receipt.vendor_name?.trim()) {
      Alert.alert('Error', 'Vendor name is required');
      return;
    }

    setIsSaving(true);
    try {
      if (isEditing) {
        await receiptApi.update(receiptId!, receipt);
      } else {
        await receiptApi.create(receipt);
      }
      router.back();
    } catch (error) {
      Alert.alert('Error', `Failed to ${isEditing ? 'update' : 'save'} receipt`);
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return <LoadingSpinner fullScreen />;
  }

  if (showCamera) {
    if (!permission?.granted) {
      return (
        <SafeAreaView style={styles.container} edges={['top']}>
          <View style={styles.permissionContainer}>
            <Ionicons name="camera-outline" size={64} color={COLORS.textSecondary} />
            <Text style={styles.permissionTitle}>Camera Permission Required</Text>
            <Text style={styles.permissionText}>
              We need camera access to scan receipts
            </Text>
            <TouchableOpacity
              style={styles.permissionButton}
              onPress={requestPermission}
            >
              <Text style={styles.permissionButtonText}>Grant Permission</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => setShowCamera(false)}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      );
    }

    return (
      <View style={styles.cameraContainer}>
        <CameraView 
          style={styles.camera}
          facing="back"
        >
          {({ camera }: { camera: any }) => (
            <View style={styles.cameraControls}>
              <TouchableOpacity
                style={styles.cameraCancelBtn}
                onPress={() => setShowCamera(false)}
              >
                <Ionicons name="close" size={28} color="#fff" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.captureBtn}
                onPress={() => handleCapture(camera)}
              >
                <View style={styles.captureBtnInner} />
              </TouchableOpacity>
            </View>
          )}
        </CameraView>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Ionicons name="close" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>
            {isEditing ? 'Edit Receipt' : 'New Receipt'}
          </Text>
          <TouchableOpacity 
            style={[styles.saveButton, isSaving && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={isSaving}
          >
            <Text style={styles.saveButtonText}>
              {isSaving ? 'Saving...' : 'Save'}
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView 
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Image Preview / Capture */}
          <View style={styles.imageSection}>
            {capturedImage ? (
              <View style={styles.imagePreviewContainer}>
                <Image 
                  source={{ uri: `data:image/jpeg;base64,${capturedImage}` }}
                  style={styles.imagePreview}
                />
                <TouchableOpacity
                  style={styles.changeImageBtn}
                  onPress={() => setCapturedImage(null)}
                >
                  <Ionicons name="refresh" size={20} color={COLORS.primary} />
                  <Text style={styles.changeImageText}>Change Image</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.captureOptions}>
                <TouchableOpacity
                  style={styles.captureOption}
                  onPress={() => setShowCamera(true)}
                >
                  <View style={styles.captureIconContainer}>
                    <Ionicons name="camera" size={32} color={COLORS.primary} />
                  </View>
                  <Text style={styles.captureOptionText}>Take Photo</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.captureOption}
                  onPress={handlePickImage}
                >
                  <View style={styles.captureIconContainer}>
                    <Ionicons name="images" size={32} color={COLORS.accent} />
                  </View>
                  <Text style={styles.captureOptionText}>Choose from Gallery</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Form Fields */}
          <View style={styles.formSection}>
            <Text style={styles.sectionTitle}>Receipt Details</Text>
            
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Vendor Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="Store or vendor name"
                placeholderTextColor={COLORS.textSecondary}
                value={receipt.vendor_name}
                onChangeText={(text) => setReceipt({ ...receipt, vendor_name: text })}
              />
            </View>

            <View style={styles.row}>
              <View style={[styles.inputGroup, { flex: 1, marginRight: 8 }]}>
                <Text style={styles.inputLabel}>Date</Text>
                <TextInput
                  style={styles.input}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={COLORS.textSecondary}
                  value={receipt.date}
                  onChangeText={(text) => setReceipt({ ...receipt, date: text })}
                />
              </View>
              <View style={[styles.inputGroup, { flex: 1, marginLeft: 8 }]}>
                <Text style={styles.inputLabel}>Total Amount</Text>
                <TextInput
                  style={styles.input}
                  placeholder="0.00"
                  placeholderTextColor={COLORS.textSecondary}
                  value={receipt.total_amount?.toString() || ''}
                  onChangeText={(text) => setReceipt({ 
                    ...receipt, 
                    total_amount: text ? parseFloat(text) : undefined 
                  })}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Line Items</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Item details extracted from receipt..."
                placeholderTextColor={COLORS.textSecondary}
                value={receipt.line_items}
                onChangeText={(text) => setReceipt({ ...receipt, line_items: text })}
                multiline
                numberOfLines={3}
              />
            </View>
          </View>

          <View style={styles.formSection}>
            <Text style={styles.sectionTitle}>Organization</Text>
            
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Tag / Project</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., Project name, job site"
                placeholderTextColor={COLORS.textSecondary}
                value={receipt.project_tag}
                onChangeText={(text) => setReceipt({ ...receipt, project_tag: text })}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Notes</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Additional notes..."
                placeholderTextColor={COLORS.textSecondary}
                value={receipt.notes}
                onChangeText={(text) => setReceipt({ ...receipt, notes: text })}
                multiline
                numberOfLines={3}
              />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  keyboardView: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
  },
  saveButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  saveButtonDisabled: {
    backgroundColor: COLORS.textSecondary,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  imageSection: {
    marginBottom: 24,
  },
  captureOptions: {
    flexDirection: 'row',
    gap: 16,
  },
  captureOption: {
    flex: 1,
    backgroundColor: COLORS.cardBg,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.border,
    borderStyle: 'dashed',
  },
  captureIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.primary + '15',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  captureOptionText: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.text,
    textAlign: 'center',
  },
  imagePreviewContainer: {
    alignItems: 'center',
  },
  imagePreview: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    backgroundColor: COLORS.cardBg,
  },
  changeImageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    padding: 8,
  },
  changeImageText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '500',
  },
  formSection: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.text,
    marginBottom: 8,
  },
  input: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  row: {
    flexDirection: 'row',
  },
  permissionContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  permissionTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.text,
    marginTop: 16,
  },
  permissionText: {
    fontSize: 16,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 8,
  },
  permissionButton: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
    marginTop: 24,
  },
  permissionButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  cancelButton: {
    paddingVertical: 12,
    marginTop: 12,
  },
  cancelButtonText: {
    color: COLORS.textSecondary,
    fontSize: 16,
  },
  cameraContainer: {
    flex: 1,
    backgroundColor: '#000',
  },
  camera: {
    flex: 1,
  },
  cameraControls: {
    flex: 1,
    backgroundColor: 'transparent',
    justifyContent: 'space-between',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  cameraCancelBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  captureBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  captureBtnInner: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#fff',
  },
});
