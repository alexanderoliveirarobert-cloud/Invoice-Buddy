import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  Platform,
  Alert,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as ImagePicker from 'expo-image-picker';
import { COLORS } from '../src/utils/constants';
import { useAuthStore } from '../src/store/authStore';
import { DocumentCreate } from '../src/types';
import { LoadingSpinner } from '../src/components/LoadingSpinner';
import { ColorPicker } from '../src/components/ColorPicker';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

type LayoutType = 'classic' | 'modern' | 'minimal' | 'professional' | 'elegant' | 'corporate' | 'bold' | 'contractor' | 'executive' | 'creative';
type TabType = 'template' | 'logo' | 'color' | 'options' | 'info';

interface CustomColors {
  primaryColor: string;
  accentColor: string;
  textColor: string;
  headerTextColor: string;
}

const LAYOUTS: Array<{ id: LayoutType; name: string; color: string }> = [
  { id: 'classic', name: 'Classic', color: '#1A3557' },
  { id: 'modern', name: 'Modern', color: '#2563EB' },
  { id: 'minimal', name: 'Minimal', color: '#374151' },
  { id: 'professional', name: 'Professional', color: '#1E3A5F' },
  { id: 'elegant', name: 'Elegant', color: '#7C3AED' },
  { id: 'corporate', name: 'Corporate', color: '#5B9A9A' },
  { id: 'bold', name: 'Bold', color: '#DC2626' },
  { id: 'contractor', name: 'Contractor', color: '#8B4513' },
  { id: 'executive', name: 'Executive', color: '#1F2937' },
  { id: 'creative', name: 'Creative', color: '#EC4899' },
];

const DEFAULT_COLORS: Record<LayoutType, CustomColors> = {
  classic: { primaryColor: '#1A3557', accentColor: '#F4841E', textColor: '#1C1C1E', headerTextColor: '#FFFFFF' },
  modern: { primaryColor: '#2563EB', accentColor: '#10B981', textColor: '#1C1C1E', headerTextColor: '#FFFFFF' },
  minimal: { primaryColor: '#374151', accentColor: '#6B7280', textColor: '#374151', headerTextColor: '#374151' },
  professional: { primaryColor: '#1E3A5F', accentColor: '#2D5A87', textColor: '#1C1C1E', headerTextColor: '#FFFFFF' },
  elegant: { primaryColor: '#7C3AED', accentColor: '#A855F7', textColor: '#1C1C1E', headerTextColor: '#FFFFFF' },
  corporate: { primaryColor: '#5B9A9A', accentColor: '#F4C430', textColor: '#1C1C1E', headerTextColor: '#FFFFFF' },
  bold: { primaryColor: '#DC2626', accentColor: '#1C1C1E', textColor: '#1C1C1E', headerTextColor: '#FFFFFF' },
  contractor: { primaryColor: '#8B4513', accentColor: '#A0522D', textColor: '#1C1C1E', headerTextColor: '#FFFFFF' },
  executive: { primaryColor: '#1F2937', accentColor: '#374151', textColor: '#1C1C1E', headerTextColor: '#FFFFFF' },
  creative: { primaryColor: '#EC4899', accentColor: '#8B5CF6', textColor: '#1C1C1E', headerTextColor: '#FFFFFF' },
};

export default function PreviewCustomizeScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { user } = useAuthStore();
  
  const documentDataParam = params.documentData as string | undefined;
  
  const [isLoading, setIsLoading] = useState(true);
  const [document, setDocument] = useState<DocumentCreate | null>(null);
  const [selectedLayout, setSelectedLayout] = useState<LayoutType>('contractor');
  const [customColors, setCustomColors] = useState<CustomColors>(DEFAULT_COLORS['contractor']);
  const [customLogo, setCustomLogo] = useState<string | undefined>(user?.business_logo);
  const [activeTab, setActiveTab] = useState<TabType>('template');
  const [isSatisfied, setIsSatisfied] = useState<boolean | null>(null);

  useEffect(() => {
    loadDocument();
  }, []);

  const loadDocument = async () => {
    try {
      if (documentDataParam) {
        const parsedDoc = JSON.parse(decodeURIComponent(documentDataParam));
        setDocument(parsedDoc);
      }
    } catch (error) {
      console.error('Error loading document:', error);
      Alert.alert('Error', 'Failed to load document data');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLayoutChange = (layout: LayoutType) => {
    setSelectedLayout(layout);
    setCustomColors(DEFAULT_COLORS[layout]);
  };

  const handlePickLogo = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.7,
        base64: true,
      });

      if (!result.canceled && result.assets[0].base64) {
        setCustomLogo(result.assets[0].base64);
      }
    } catch (error) {
      console.error('Error picking logo:', error);
    }
  };

  const handleExport = async () => {
    if (!document) return;
    
    try {
      const html = generateSimpleHtml();
      
      if (Platform.OS === 'web') {
        const printWindow = window.open('', '_blank');
        if (printWindow) {
          printWindow.document.write(html);
          printWindow.document.close();
          printWindow.print();
        }
      } else {
        await Print.printAsync({ html });
      }
    } catch (error) {
      console.error('Export error:', error);
      Alert.alert('Export Error', 'Could not export document');
    }
  };

  const generateSimpleHtml = () => {
    if (!document) return '';
    
    const colors = customColors;
    const logoHtml = customLogo 
      ? `<img src="data:image/png;base64,${customLogo}" style="max-width: 120px; max-height: 60px;" />`
      : '';

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <style>
          body { font-family: Arial, sans-serif; padding: 40px; color: ${colors.textColor}; }
          .header { display: flex; justify-content: space-between; margin-bottom: 30px; }
          .title { font-size: 32px; font-weight: bold; color: ${colors.primaryColor}; }
          table { width: 100%; border-collapse: collapse; margin: 20px 0; }
          th { background: ${colors.primaryColor}; color: ${colors.headerTextColor}; padding: 12px; text-align: left; }
          td { padding: 12px; border-bottom: 1px solid #ddd; }
          .total { font-size: 24px; font-weight: bold; color: ${colors.primaryColor}; text-align: right; margin-top: 20px; }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="title">${document.document_type?.toUpperCase()}</div>
          <div>${logoHtml}</div>
        </div>
        <p><strong>To:</strong> ${document.client_name}</p>
        <p><strong>Number:</strong> ${document.document_number}</p>
        <p><strong>Date:</strong> ${document.issue_date}</p>
        <table>
          <thead><tr><th>Description</th><th>Amount</th></tr></thead>
          <tbody>
            ${document.line_items?.map(item => `<tr><td>${item.description}</td><td>$${item.total?.toFixed(2)}</td></tr>`).join('') || ''}
          </tbody>
        </table>
        <div class="total">Total: $${document.total?.toFixed(2)}</div>
      </body>
      </html>
    `;
  };

  const renderPreviewCard = () => {
    const colors = customColors;
    
    return (
      <View style={[styles.previewCard, { borderTopColor: colors.primaryColor }]}>
        {/* Mini preview representation */}
        <View style={styles.previewContent}>
          <View style={[styles.previewHeader, { backgroundColor: colors.primaryColor }]}>
            <Text style={[styles.previewTitle, { color: colors.headerTextColor }]}>
              {document?.document_type?.toUpperCase() || 'INVOICE'}
            </Text>
            {customLogo && (
              <Image 
                source={{ uri: `data:image/png;base64,${customLogo}` }}
                style={styles.previewLogo}
                resizeMode="contain"
              />
            )}
          </View>
          
          <View style={styles.previewBody}>
            <Text style={[styles.previewClientName, { color: colors.textColor }]}>
              {document?.client_name || 'Client Name'}
            </Text>
            <Text style={styles.previewDocNumber}>#{document?.document_number || 'INV-001'}</Text>
            
            <View style={styles.previewItems}>
              {document?.line_items?.slice(0, 2).map((item, index) => (
                <View key={index} style={styles.previewItemRow}>
                  <Text style={styles.previewItemText} numberOfLines={1}>{item.description}</Text>
                  <Text style={styles.previewItemAmount}>${item.total?.toFixed(2)}</Text>
                </View>
              ))}
              {(document?.line_items?.length || 0) > 2 && (
                <Text style={styles.previewMoreItems}>+{(document?.line_items?.length || 0) - 2} more items</Text>
              )}
            </View>
            
            <View style={[styles.previewTotalBar, { backgroundColor: colors.primaryColor }]}>
              <Text style={styles.previewTotalLabel}>TOTAL</Text>
              <Text style={styles.previewTotalAmount}>${document?.total?.toFixed(2) || '0.00'}</Text>
            </View>
          </View>
        </View>
      </View>
    );
  };

  const renderTemplateTab = () => (
    <View style={styles.tabContent}>
      <Text style={styles.tabSectionTitle}>Select Template</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.templateScroll}>
        {LAYOUTS.map((layout, index) => (
          <TouchableOpacity
            key={layout.id}
            style={[
              styles.templateCard,
              selectedLayout === layout.id && styles.templateCardSelected,
            ]}
            onPress={() => handleLayoutChange(layout.id)}
          >
            <View style={[styles.templatePreview, { borderColor: selectedLayout === layout.id ? layout.color : '#E5E7EB' }]}>
              <View style={[styles.templateHeader, { backgroundColor: layout.color }]} />
              <View style={styles.templateLines}>
                <View style={[styles.templateLine, { backgroundColor: layout.color }]} />
                <View style={[styles.templateLine, styles.templateLineShort]} />
                <View style={[styles.templateLine, styles.templateLineShort]} />
              </View>
              <View style={styles.templateFooter}>
                <Text style={styles.templateNumber}>{index + 1}</Text>
              </View>
            </View>
            <Text style={[
              styles.templateName,
              selectedLayout === layout.id && styles.templateNameSelected
            ]}>{layout.name}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );

  const renderLogoTab = () => (
    <View style={styles.tabContent}>
      <Text style={styles.tabSectionTitle}>Business Logo</Text>
      <View style={styles.logoSection}>
        <TouchableOpacity style={styles.logoUploadBox} onPress={handlePickLogo}>
          {customLogo ? (
            <Image
              source={{ uri: `data:image/png;base64,${customLogo}` }}
              style={styles.logoPreviewImage}
              resizeMode="contain"
            />
          ) : (
            <View style={styles.logoPlaceholder}>
              <Ionicons name="image-outline" size={32} color={COLORS.textSecondary} />
              <Text style={styles.logoPlaceholderText}>Tap to add logo</Text>
            </View>
          )}
        </TouchableOpacity>
        {customLogo && (
          <TouchableOpacity style={styles.removeLogoBtn} onPress={() => setCustomLogo(undefined)}>
            <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
            <Text style={styles.removeLogoText}>Remove</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  const renderColorTab = () => (
    <ScrollView style={styles.tabContent} showsVerticalScrollIndicator={false}>
      <Text style={styles.tabSectionTitle}>Customize Colors</Text>
      <ColorPicker
        label="Primary Color"
        color={customColors.primaryColor}
        onColorChange={(color) => setCustomColors(prev => ({ ...prev, primaryColor: color }))}
      />
      <ColorPicker
        label="Accent Color"
        color={customColors.accentColor}
        onColorChange={(color) => setCustomColors(prev => ({ ...prev, accentColor: color }))}
      />
      <TouchableOpacity 
        style={styles.resetColorsBtn}
        onPress={() => setCustomColors(DEFAULT_COLORS[selectedLayout])}
      >
        <Ionicons name="refresh-outline" size={18} color={COLORS.primary} />
        <Text style={styles.resetColorsText}>Reset to Default</Text>
      </TouchableOpacity>
    </ScrollView>
  );

  const renderOptionsTab = () => (
    <View style={styles.tabContent}>
      <Text style={styles.tabSectionTitle}>Document Options</Text>
      <View style={styles.optionsList}>
        <View style={styles.optionItem}>
          <Ionicons name="document-text-outline" size={22} color={COLORS.primary} />
          <Text style={styles.optionText}>Page Size: Letter</Text>
        </View>
        <View style={styles.optionItem}>
          <Ionicons name="text-outline" size={22} color={COLORS.primary} />
          <Text style={styles.optionText}>Font: System Default</Text>
        </View>
      </View>
    </View>
  );

  const renderInfoTab = () => (
    <View style={styles.tabContent}>
      <Text style={styles.tabSectionTitle}>Document Info</Text>
      <View style={styles.infoList}>
        <View style={styles.infoItem}>
          <Text style={styles.infoLabel}>Type</Text>
          <Text style={styles.infoValue}>{document?.document_type?.toUpperCase() || 'INVOICE'}</Text>
        </View>
        <View style={styles.infoItem}>
          <Text style={styles.infoLabel}>Number</Text>
          <Text style={styles.infoValue}>{document?.document_number || 'N/A'}</Text>
        </View>
        <View style={styles.infoItem}>
          <Text style={styles.infoLabel}>Client</Text>
          <Text style={styles.infoValue}>{document?.client_name || 'N/A'}</Text>
        </View>
        <View style={styles.infoItem}>
          <Text style={styles.infoLabel}>Total</Text>
          <Text style={styles.infoValue}>${(document?.total || 0).toFixed(2)}</Text>
        </View>
      </View>
    </View>
  );

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <LoadingSpinner fullScreen message="Loading preview..." />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Preview & Customize</Text>
        <TouchableOpacity style={styles.exportButton} onPress={handleExport}>
          <Ionicons name="share-outline" size={22} color={COLORS.primary} />
        </TouchableOpacity>
      </View>

      {/* Preview Area */}
      <View style={styles.previewContainer}>
        {renderPreviewCard()}
      </View>

      {/* Satisfaction Question */}
      <View style={styles.satisfactionRow}>
        <Text style={styles.satisfactionText}>Satisfied with this {document?.document_type || 'invoice'}?</Text>
        <View style={styles.satisfactionButtons}>
          <TouchableOpacity 
            style={[styles.satisfactionBtn, isSatisfied === true && styles.satisfactionBtnActive]}
            onPress={() => setIsSatisfied(true)}
          >
            <Ionicons name="thumbs-up-outline" size={22} color={isSatisfied === true ? COLORS.success : COLORS.textSecondary} />
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.satisfactionBtn, isSatisfied === false && styles.satisfactionBtnActive]}
            onPress={() => setIsSatisfied(false)}
          >
            <Ionicons name="chatbubble-outline" size={22} color={isSatisfied === false ? COLORS.primary : COLORS.textSecondary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Tab Content */}
      <View style={styles.tabContentContainer}>
        {activeTab === 'template' && renderTemplateTab()}
        {activeTab === 'logo' && renderLogoTab()}
        {activeTab === 'color' && renderColorTab()}
        {activeTab === 'options' && renderOptionsTab()}
        {activeTab === 'info' && renderInfoTab()}
      </View>

      {/* Bottom Tab Bar */}
      <View style={styles.tabBar}>
        {[
          { id: 'template' as TabType, icon: 'document', label: 'Template' },
          { id: 'logo' as TabType, icon: 'image', label: 'Logo' },
          { id: 'color' as TabType, icon: 'color-palette', label: 'Color' },
          { id: 'options' as TabType, icon: 'options', label: 'Options' },
          { id: 'info' as TabType, icon: 'information-circle', label: 'Info' },
        ].map((tab) => (
          <TouchableOpacity 
            key={tab.id}
            style={[styles.tabItem, activeTab === tab.id && styles.tabItemActive]}
            onPress={() => setActiveTab(tab.id)}
          >
            <Ionicons 
              name={activeTab === tab.id ? tab.icon as any : `${tab.icon}-outline` as any} 
              size={22} 
              color={activeTab === tab.id ? COLORS.primary : COLORS.textSecondary} 
            />
            <Text style={[styles.tabLabel, activeTab === tab.id && styles.tabLabelActive]}>{tab.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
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
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  exportButton: {
    padding: 8,
    backgroundColor: COLORS.primary + '10',
    borderRadius: 8,
  },
  previewContainer: {
    padding: 16,
    height: SCREEN_HEIGHT * 0.38,
  },
  previewCard: {
    flex: 1,
    backgroundColor: 'white',
    borderRadius: 12,
    overflow: 'hidden',
    borderTopWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  previewContent: {
    flex: 1,
  },
  previewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  previewTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  previewLogo: {
    width: 50,
    height: 30,
  },
  previewBody: {
    flex: 1,
    padding: 16,
  },
  previewClientName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  previewDocNumber: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 16,
  },
  previewItems: {
    flex: 1,
  },
  previewItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  previewItemText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.text,
  },
  previewItemAmount: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.text,
  },
  previewMoreItems: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    paddingTop: 8,
  },
  previewTotalBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  previewTotalLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: 'white',
  },
  previewTotalAmount: {
    fontSize: 18,
    fontWeight: 'bold',
    color: 'white',
  },
  satisfactionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  satisfactionText: {
    fontSize: 15,
    fontWeight: '500',
    color: COLORS.text,
  },
  satisfactionButtons: {
    flexDirection: 'row',
    gap: 16,
  },
  satisfactionBtn: {
    padding: 8,
  },
  satisfactionBtnActive: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 8,
  },
  tabContentContainer: {
    flex: 1,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  tabContent: {
    flex: 1,
    padding: 16,
  },
  tabSectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 12,
  },
  templateScroll: {
    gap: 12,
    paddingRight: 16,
  },
  templateCard: {
    width: 90,
    alignItems: 'center',
  },
  templateCardSelected: {},
  templatePreview: {
    width: 80,
    height: 100,
    backgroundColor: 'white',
    borderRadius: 6,
    borderWidth: 2,
    overflow: 'hidden',
    marginBottom: 6,
  },
  templateHeader: {
    height: 16,
  },
  templateLines: {
    flex: 1,
    padding: 6,
    gap: 4,
  },
  templateLine: {
    height: 3,
    backgroundColor: '#E5E7EB',
    borderRadius: 2,
  },
  templateLineShort: {
    width: '60%',
    height: 2,
  },
  templateFooter: {
    padding: 4,
    alignItems: 'center',
  },
  templateNumber: {
    fontSize: 9,
    color: COLORS.textSecondary,
  },
  templateName: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  templateNameSelected: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  logoSection: {
    alignItems: 'center',
    gap: 12,
  },
  logoUploadBox: {
    width: 180,
    height: 100,
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.border,
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  logoPreviewImage: {
    width: '100%',
    height: '100%',
  },
  logoPlaceholder: {
    alignItems: 'center',
    gap: 8,
  },
  logoPlaceholderText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  removeLogoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    padding: 8,
  },
  removeLogoText: {
    fontSize: 13,
    color: COLORS.danger,
  },
  resetColorsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
    backgroundColor: COLORS.primary + '10',
    borderRadius: 8,
    marginTop: 12,
  },
  resetColorsText: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: '500',
  },
  optionsList: {
    gap: 8,
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    backgroundColor: COLORS.cardBg,
    borderRadius: 10,
  },
  optionText: {
    flex: 1,
    fontSize: 14,
    color: COLORS.text,
  },
  infoList: {
    gap: 12,
  },
  infoItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  infoLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.background,
    paddingBottom: Platform.OS === 'ios' ? 0 : 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    gap: 4,
  },
  tabItemActive: {},
  tabLabel: {
    fontSize: 10,
    color: COLORS.textSecondary,
  },
  tabLabelActive: {
    color: COLORS.primary,
    fontWeight: '600',
  },
});
