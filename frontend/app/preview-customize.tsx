import React, { useState, useEffect, useRef } from 'react';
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
import { WebView } from 'react-native-webview';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as ImagePicker from 'expo-image-picker';
import { COLORS } from '../src/utils/constants';
import { useAuthStore } from '../src/store/authStore';
import { documentApi, userApi } from '../src/utils/api';
import { Document, DocumentCreate } from '../src/types';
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

// Generate preview HTML for the selected template
const generatePreviewHtml = (
  doc: DocumentCreate | null,
  user: any,
  layout: LayoutType,
  customLogo?: string,
  customColors?: CustomColors
): string => {
  if (!doc) return '<html><body><p>Loading...</p></body></html>';
  
  const colors = customColors || DEFAULT_COLORS[layout];
  const logoHtml = customLogo || user?.business_logo 
    ? `<img src="data:image/png;base64,${customLogo || user?.business_logo}" style="max-width: 120px; max-height: 60px; object-fit: contain;" />`
    : '';

  const lineItemsHtml = doc.line_items?.map((item) => `
    <tr>
      <td style="padding: 8px; border-bottom: 1px solid #E5E7EB; font-size: 11px;">${item.description || 'Item'}</td>
      <td style="padding: 8px; border-bottom: 1px solid #E5E7EB; text-align: right; font-size: 11px;">$${(item.total || 0).toFixed(2)}</td>
    </tr>
  `).join('') || '';

  // Simplified preview template
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=0.5">
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { 
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          font-size: 12px;
          color: ${colors.textColor};
          padding: 20px;
          background: white;
        }
        .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 20px; }
        .title { font-size: 24px; font-weight: bold; color: ${colors.primaryColor}; }
        .logo { text-align: right; }
        .info-row { display: flex; justify-content: space-between; margin-bottom: 15px; font-size: 11px; }
        .info-col { }
        .label { color: ${colors.primaryColor}; font-weight: 600; font-size: 10px; text-transform: uppercase; }
        table { width: 100%; border-collapse: collapse; margin: 15px 0; }
        th { background: ${colors.primaryColor}; color: ${colors.headerTextColor}; padding: 8px; text-align: left; font-size: 10px; }
        .totals { margin-top: 15px; }
        .total-row { display: flex; justify-content: space-between; padding: 5px 0; font-size: 11px; }
        .total-bar { background: #333; color: white; padding: 10px; display: flex; justify-content: space-between; font-weight: bold; }
        .payment { margin-top: 15px; font-size: 10px; }
        .payment-title { font-weight: bold; margin-bottom: 5px; }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="title">${doc.document_type?.toUpperCase() || 'INVOICE'}</div>
        <div class="logo">${logoHtml}</div>
      </div>
      
      <div class="info-row">
        <div class="info-col">
          <div class="label">${doc.document_type?.toUpperCase() || 'INVOICE'} FROM:</div>
          <div><strong>${user?.business_name || 'Your Business'}</strong></div>
        </div>
        <div class="info-col">
          <div class="label">FOR:</div>
          <div>${doc.client_name || 'Client Name'}</div>
        </div>
        <div class="info-col" style="text-align: right;">
          <div>Number: ${doc.document_number || 'INV-001'}</div>
          <div>Date: ${doc.issue_date || new Date().toLocaleDateString()}</div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Description</th>
            <th style="text-align: right;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${lineItemsHtml || '<tr><td colspan="2" style="padding: 8px; text-align: center; color: #999;">No items</td></tr>'}
        </tbody>
      </table>

      <div class="totals">
        <div class="total-row"><span>SUBTOTAL:</span><span>$${(doc.subtotal || 0).toFixed(2)}</span></div>
        <div class="total-row"><span>TAX:</span><span>$${(doc.tax_amount || 0).toFixed(2)}</span></div>
        <div class="total-bar"><span>TOTAL</span><span>$${(doc.total || 0).toFixed(2)}</span></div>
      </div>

      ${doc.payment_instructions ? `
        <div class="payment">
          <div class="payment-title">Payment instructions</div>
          <div>${doc.payment_instructions}</div>
        </div>
      ` : ''}
    </body>
    </html>
  `;
};

export default function PreviewCustomizeScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { user, updateUser } = useAuthStore();
  
  const documentId = params.id as string | undefined;
  const documentDataParam = params.documentData as string | undefined;
  
  const [isLoading, setIsLoading] = useState(true);
  const [document, setDocument] = useState<DocumentCreate | null>(null);
  const [selectedLayout, setSelectedLayout] = useState<LayoutType>('contractor');
  const [customColors, setCustomColors] = useState<CustomColors>(DEFAULT_COLORS['contractor']);
  const [customLogo, setCustomLogo] = useState<string | undefined>(user?.business_logo);
  const [activeTab, setActiveTab] = useState<TabType>('template');
  const [isSatisfied, setIsSatisfied] = useState<boolean | null>(null);
  
  const webViewRef = useRef<WebView>(null);

  useEffect(() => {
    loadDocument();
  }, []);

  const loadDocument = async () => {
    try {
      if (documentDataParam) {
        // Document data passed as parameter
        const parsedDoc = JSON.parse(documentDataParam);
        setDocument(parsedDoc);
      } else if (documentId) {
        // Fetch document from API
        const doc = await documentApi.getById(documentId);
        setDocument(doc);
      }
    } catch (error) {
      console.error('Error loading document:', error);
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
      // Import the full template generator
      const { generatePdfHtml } = await import('./document-builder');
      const html = generatePdfHtml(document, user, selectedLayout, customLogo, customColors);
      
      if (Platform.OS === 'web') {
        const printWindow = window.open('', '_blank');
        if (printWindow) {
          printWindow.document.write(html);
          printWindow.document.close();
          printWindow.print();
        }
      } else {
        const { uri } = await Print.printToFileAsync({ html, width: 612, height: 792 });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, { mimeType: 'application/pdf' });
        }
      }
    } catch (error) {
      console.error('Export error:', error);
      Alert.alert('Export Error', 'Could not export document');
    }
  };

  const handleSaveAndContinue = () => {
    // Return to document builder with selected template settings
    router.back();
  };

  const previewHtml = generatePreviewHtml(document, user, selectedLayout, customLogo, customColors);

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
            <View style={[styles.templatePreview, { borderColor: layout.color }]}>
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
      <ColorPicker
        label="Text Color"
        color={customColors.textColor}
        onColorChange={(color) => setCustomColors(prev => ({ ...prev, textColor: color }))}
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
        <TouchableOpacity style={styles.optionItem}>
          <Ionicons name="document-text-outline" size={22} color={COLORS.primary} />
          <Text style={styles.optionText}>Page Size: Letter</Text>
          <Ionicons name="chevron-forward" size={18} color={COLORS.textSecondary} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.optionItem}>
          <Ionicons name="text-outline" size={22} color={COLORS.primary} />
          <Text style={styles.optionText}>Font: System Default</Text>
          <Ionicons name="chevron-forward" size={18} color={COLORS.textSecondary} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.optionItem}>
          <Ionicons name="grid-outline" size={22} color={COLORS.primary} />
          <Text style={styles.optionText}>Show Grid Lines</Text>
          <Ionicons name="toggle" size={22} color={COLORS.success} />
        </TouchableOpacity>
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
        <View style={styles.previewCard}>
          <TouchableOpacity style={styles.fullscreenBtn}>
            <Ionicons name="expand-outline" size={20} color={COLORS.textSecondary} />
          </TouchableOpacity>
          {Platform.OS === 'web' ? (
            <iframe
              srcDoc={previewHtml}
              style={{ width: '100%', height: '100%', border: 'none' }}
            />
          ) : (
            <WebView
              ref={webViewRef}
              source={{ html: previewHtml }}
              style={styles.webView}
              scrollEnabled={true}
              scalesPageToFit={true}
              showsVerticalScrollIndicator={false}
            />
          )}
        </View>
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
            <Ionicons name="chatbubble-outline" size={22} color={isSatisfied === false ? COLORS.danger : COLORS.textSecondary} />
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
        <TouchableOpacity 
          style={[styles.tabItem, activeTab === 'template' && styles.tabItemActive]}
          onPress={() => setActiveTab('template')}
        >
          <Ionicons 
            name={activeTab === 'template' ? 'document' : 'document-outline'} 
            size={22} 
            color={activeTab === 'template' ? COLORS.primary : COLORS.textSecondary} 
          />
          <Text style={[styles.tabLabel, activeTab === 'template' && styles.tabLabelActive]}>Template</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.tabItem, activeTab === 'logo' && styles.tabItemActive]}
          onPress={() => setActiveTab('logo')}
        >
          <Ionicons 
            name={activeTab === 'logo' ? 'image' : 'image-outline'} 
            size={22} 
            color={activeTab === 'logo' ? COLORS.primary : COLORS.textSecondary} 
          />
          <Text style={[styles.tabLabel, activeTab === 'logo' && styles.tabLabelActive]}>Logo</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.tabItem, activeTab === 'color' && styles.tabItemActive]}
          onPress={() => setActiveTab('color')}
        >
          <Ionicons 
            name={activeTab === 'color' ? 'color-palette' : 'color-palette-outline'} 
            size={22} 
            color={activeTab === 'color' ? COLORS.primary : COLORS.textSecondary} 
          />
          <Text style={[styles.tabLabel, activeTab === 'color' && styles.tabLabelActive]}>Color</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.tabItem, activeTab === 'options' && styles.tabItemActive]}
          onPress={() => setActiveTab('options')}
        >
          <Ionicons 
            name={activeTab === 'options' ? 'options' : 'options-outline'} 
            size={22} 
            color={activeTab === 'options' ? COLORS.primary : COLORS.textSecondary} 
          />
          <Text style={[styles.tabLabel, activeTab === 'options' && styles.tabLabelActive]}>Options</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.tabItem, activeTab === 'info' && styles.tabItemActive]}
          onPress={() => setActiveTab('info')}
        >
          <Ionicons 
            name={activeTab === 'info' ? 'information-circle' : 'information-circle-outline'} 
            size={22} 
            color={activeTab === 'info' ? COLORS.primary : COLORS.textSecondary} 
          />
          <Text style={[styles.tabLabel, activeTab === 'info' && styles.tabLabelActive]}>Info</Text>
        </TouchableOpacity>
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
    flex: 1,
    padding: 16,
    maxHeight: SCREEN_HEIGHT * 0.42,
  },
  previewCard: {
    flex: 1,
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  fullscreenBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    zIndex: 10,
    backgroundColor: 'white',
    padding: 6,
    borderRadius: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  webView: {
    flex: 1,
    backgroundColor: 'white',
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
    height: 180,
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
    width: 100,
    alignItems: 'center',
  },
  templateCardSelected: {
    
  },
  templatePreview: {
    width: 90,
    height: 110,
    backgroundColor: 'white',
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    overflow: 'hidden',
    marginBottom: 6,
  },
  templateHeader: {
    height: 18,
  },
  templateLines: {
    flex: 1,
    padding: 8,
    gap: 4,
  },
  templateLine: {
    height: 4,
    backgroundColor: '#E5E7EB',
    borderRadius: 2,
  },
  templateLineShort: {
    width: '60%',
    height: 3,
  },
  templateFooter: {
    padding: 4,
    alignItems: 'center',
  },
  templateNumber: {
    fontSize: 10,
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
  tabItemActive: {
    
  },
  tabLabel: {
    fontSize: 10,
    color: COLORS.textSecondary,
  },
  tabLabelActive: {
    color: COLORS.primary,
    fontWeight: '600',
  },
});
