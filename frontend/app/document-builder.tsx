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
  Modal
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { COLORS, PROVINCE_TAX_RATES } from '../src/utils/constants';
import { useAuthStore } from '../src/store/authStore';
import { documentApi, clientApi } from '../src/utils/api';
import { Document, DocumentCreate, DocumentType, LineItem, Client } from '../src/types';
import { LoadingSpinner } from '../src/components/LoadingSpinner';

const generatePdfHtml = (
  doc: DocumentCreate,
  user: any
) => {
  const lineItemsHtml = doc.line_items.map((item, index) => `
    <tr>
      <td style="padding: 12px; border-bottom: 1px solid #E5E7EB;">${item.description}</td>
      <td style="padding: 12px; border-bottom: 1px solid #E5E7EB; text-align: center;">${item.quantity}</td>
      <td style="padding: 12px; border-bottom: 1px solid #E5E7EB; text-align: right;">$${item.unit_price.toFixed(2)}</td>
      <td style="padding: 12px; border-bottom: 1px solid #E5E7EB; text-align: right;">$${item.total.toFixed(2)}</td>
    </tr>
  `).join('');

  const paymentMethods = [];
  if (user?.stripe_connected) {
    paymentMethods.push('<p><strong>Credit/Debit Card:</strong> Payment link will be provided via email</p>');
  }
  if (user?.paypal_email) {
    paymentMethods.push(`<p><strong>PayPal:</strong> ${user.paypal_email}</p>`);
  }
  if (user?.interac_email) {
    paymentMethods.push(`<p><strong>Interac e-Transfer:</strong> ${user.interac_email}</p>`);
  }

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <style>
        body {
          font-family: 'Helvetica Neue', Arial, sans-serif;
          margin: 0;
          padding: 40px;
          color: #1C1C1E;
          font-size: 14px;
        }
        .header {
          display: flex;
          justify-content: space-between;
          margin-bottom: 40px;
        }
        .company-info {
          max-width: 300px;
        }
        .company-name {
          font-size: 24px;
          font-weight: bold;
          color: #1A3557;
          margin-bottom: 8px;
        }
        .company-details {
          color: #6B7280;
          line-height: 1.6;
        }
        .document-info {
          text-align: right;
        }
        .document-type {
          font-size: 28px;
          font-weight: bold;
          color: #1A3557;
          text-transform: uppercase;
        }
        .document-number {
          font-size: 16px;
          color: #6B7280;
          margin-top: 4px;
        }
        .dates {
          margin-top: 16px;
        }
        .dates p {
          margin: 4px 0;
          color: #6B7280;
        }
        .bill-to {
          background-color: #F9FAFB;
          padding: 20px;
          border-radius: 8px;
          margin-bottom: 30px;
        }
        .bill-to-title {
          font-size: 12px;
          color: #6B7280;
          text-transform: uppercase;
          margin-bottom: 8px;
        }
        .client-name {
          font-size: 18px;
          font-weight: 600;
          color: #1C1C1E;
        }
        .client-details {
          color: #6B7280;
          margin-top: 4px;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 24px;
        }
        th {
          background-color: #1A3557;
          color: white;
          padding: 12px;
          text-align: left;
        }
        th:nth-child(2), th:nth-child(3), th:nth-child(4) {
          text-align: center;
        }
        th:last-child {
          text-align: right;
        }
        .totals {
          margin-left: auto;
          width: 300px;
        }
        .total-row {
          display: flex;
          justify-content: space-between;
          padding: 8px 0;
          border-bottom: 1px solid #E5E7EB;
        }
        .total-row.grand-total {
          font-size: 18px;
          font-weight: bold;
          color: #1A3557;
          border-bottom: 2px solid #1A3557;
        }
        .notes-section {
          margin-top: 30px;
          padding: 20px;
          background-color: #F9FAFB;
          border-radius: 8px;
        }
        .section-title {
          font-size: 12px;
          color: #6B7280;
          text-transform: uppercase;
          margin-bottom: 8px;
        }
        .payment-section {
          margin-top: 30px;
          padding: 20px;
          border: 2px solid #F4841E;
          border-radius: 8px;
        }
        .payment-section h3 {
          color: #F4841E;
          margin: 0 0 12px 0;
        }
        .terms-section {
          margin-top: 30px;
          padding-top: 20px;
          border-top: 1px solid #E5E7EB;
          font-size: 12px;
          color: #6B7280;
        }
        .footer {
          margin-top: 40px;
          text-align: center;
          color: #6B7280;
          font-size: 12px;
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="company-info">
          <div class="company-name">${user?.business_name || 'Your Business'}</div>
          <div class="company-details">
            ${user?.business_address ? `<p>${user.business_address}</p>` : ''}
            ${user?.business_phone ? `<p>${user.business_phone}</p>` : ''}
            ${user?.business_email ? `<p>${user.business_email}</p>` : ''}
          </div>
        </div>
        <div class="document-info">
          <div class="document-type">${doc.document_type}</div>
          <div class="document-number">#${doc.document_number}</div>
          <div class="dates">
            <p><strong>Issue Date:</strong> ${doc.issue_date}</p>
            ${doc.due_date ? `<p><strong>Due Date:</strong> ${doc.due_date}</p>` : ''}
          </div>
        </div>
      </div>

      <div class="bill-to">
        <div class="bill-to-title">Bill To</div>
        <div class="client-name">${doc.client_name}</div>
        ${doc.client_company ? `<div class="client-details">${doc.client_company}</div>` : ''}
        ${doc.client_email ? `<div class="client-details">${doc.client_email}</div>` : ''}
        ${doc.client_address ? `<div class="client-details">${doc.client_address}</div>` : ''}
      </div>

      <table>
        <thead>
          <tr>
            <th>Description</th>
            <th>Qty</th>
            <th>Unit Price</th>
            <th>Amount</th>
          </tr>
        </thead>
        <tbody>
          ${lineItemsHtml}
        </tbody>
      </table>

      <div class="totals">
        <div class="total-row">
          <span>Subtotal</span>
          <span>$${doc.subtotal.toFixed(2)}</span>
        </div>
        <div class="total-row">
          <span>Tax (${doc.tax_rate}%)</span>
          <span>$${doc.tax_amount.toFixed(2)}</span>
        </div>
        <div class="total-row grand-total">
          <span>Total</span>
          <span>$${doc.total.toFixed(2)} CAD</span>
        </div>
      </div>

      ${doc.notes ? `
        <div class="notes-section">
          <div class="section-title">Notes</div>
          <p>${doc.notes}</p>
        </div>
      ` : ''}

      ${paymentMethods.length > 0 || doc.payment_instructions ? `
        <div class="payment-section">
          <h3>Payment Options</h3>
          ${paymentMethods.join('')}
          ${doc.payment_instructions ? `<p>${doc.payment_instructions}</p>` : ''}
        </div>
      ` : ''}

      ${doc.terms ? `
        <div class="terms-section">
          <div class="section-title">Terms & Conditions</div>
          <p>${doc.terms}</p>
        </div>
      ` : ''}

      <div class="footer">
        <p>Thank you for your business!</p>
        <p>Generated with Invoice Buddy</p>
      </div>
    </body>
    </html>
  `;
};

export default function DocumentBuilderScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { user } = useAuthStore();
  
  const documentId = params.id as string | undefined;
  const initialType = (params.type as DocumentType) || 'invoice';
  const initialClientId = params.client_id as string | undefined;
  
  const isEditing = !!documentId;

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [clients, setClients] = useState<Client[]>([]);
  const [showClientPicker, setShowClientPicker] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  
  const [document, setDocument] = useState<DocumentCreate>({
    document_type: initialType,
    document_number: '',
    client_id: '',
    client_name: '',
    client_company: '',
    client_email: '',
    client_address: '',
    issue_date: new Date().toISOString().split('T')[0],
    due_date: '',
    line_items: [{ description: '', quantity: 1, unit_price: 0, total: 0 }],
    subtotal: 0,
    tax_rate: user?.default_tax_rate || 13,
    tax_amount: 0,
    total: 0,
    notes: '',
    terms: user?.default_terms || '',
    payment_instructions: user?.default_payment_instructions || '',
    status: 'draft',
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      // Fetch clients
      const clientsData = await clientApi.getAll();
      setClients(clientsData);

      if (documentId) {
        // Load existing document
        const docData = await documentApi.get(documentId);
        setDocument({
          document_type: docData.document_type,
          document_number: docData.document_number,
          client_id: docData.client_id,
          client_name: docData.client_name,
          client_company: docData.client_company || '',
          client_email: docData.client_email || '',
          client_address: docData.client_address || '',
          issue_date: docData.issue_date,
          due_date: docData.due_date || '',
          line_items: docData.line_items.length > 0 ? docData.line_items : [{ description: '', quantity: 1, unit_price: 0, total: 0 }],
          subtotal: docData.subtotal,
          tax_rate: docData.tax_rate,
          tax_amount: docData.tax_amount,
          total: docData.total,
          notes: docData.notes || '',
          terms: docData.terms || '',
          payment_instructions: docData.payment_instructions || '',
          status: docData.status,
        });
      } else {
        // Get next document number
        const nextNum = await documentApi.getNextNumber(initialType);
        setDocument(prev => ({ ...prev, document_number: nextNum.next_number }));

        // Set due date (Net 30 by default)
        const dueDate = new Date();
        dueDate.setDate(dueDate.getDate() + 30);
        setDocument(prev => ({ 
          ...prev, 
          due_date: dueDate.toISOString().split('T')[0] 
        }));

        // If client_id provided, select that client
        if (initialClientId) {
          const client = clientsData.find((c: Client) => c.client_id === initialClientId);
          if (client) {
            handleSelectClient(client);
          }
        }
      }
    } catch (error) {
      console.error('Error loading data:', error);
      Alert.alert('Error', 'Failed to load document data');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectClient = (client: Client) => {
    setDocument(prev => ({
      ...prev,
      client_id: client.client_id,
      client_name: client.name,
      client_company: client.company || '',
      client_email: client.email || '',
      client_address: client.billing_address || '',
    }));
    setShowClientPicker(false);
  };

  const updateLineItem = (index: number, field: keyof LineItem, value: string | number) => {
    const newLineItems = [...document.line_items];
    newLineItems[index] = { ...newLineItems[index], [field]: value };
    
    // Recalculate line total
    const qty = field === 'quantity' ? Number(value) : newLineItems[index].quantity;
    const price = field === 'unit_price' ? Number(value) : newLineItems[index].unit_price;
    newLineItems[index].total = qty * price;
    
    // Recalculate totals
    const subtotal = newLineItems.reduce((sum, item) => sum + item.total, 0);
    const taxAmount = subtotal * (document.tax_rate / 100);
    const total = subtotal + taxAmount;
    
    setDocument(prev => ({
      ...prev,
      line_items: newLineItems,
      subtotal,
      tax_amount: taxAmount,
      total,
    }));
  };

  const addLineItem = () => {
    setDocument(prev => ({
      ...prev,
      line_items: [...prev.line_items, { description: '', quantity: 1, unit_price: 0, total: 0 }],
    }));
  };

  const removeLineItem = (index: number) => {
    if (document.line_items.length <= 1) return;
    
    const newLineItems = document.line_items.filter((_, i) => i !== index);
    const subtotal = newLineItems.reduce((sum, item) => sum + item.total, 0);
    const taxAmount = subtotal * (document.tax_rate / 100);
    const total = subtotal + taxAmount;
    
    setDocument(prev => ({
      ...prev,
      line_items: newLineItems,
      subtotal,
      tax_amount: taxAmount,
      total,
    }));
  };

  const updateTaxRate = (rate: number) => {
    const taxAmount = document.subtotal * (rate / 100);
    const total = document.subtotal + taxAmount;
    
    setDocument(prev => ({
      ...prev,
      tax_rate: rate,
      tax_amount: taxAmount,
      total,
    }));
  };

  const handleSave = async (status: 'draft' | 'sent' = 'draft') => {
    if (!document.client_name.trim()) {
      Alert.alert('Error', 'Please select a client');
      return;
    }
    
    if (document.line_items.every(item => !item.description.trim())) {
      Alert.alert('Error', 'Please add at least one line item');
      return;
    }

    setIsSaving(true);
    try {
      const docToSave = { ...document, status };
      
      if (isEditing) {
        await documentApi.update(documentId!, docToSave);
      } else {
        await documentApi.create(docToSave);
      }
      router.back();
    } catch (error: any) {
      if (error.message === 'UPGRADE_REQUIRED') {
        Alert.alert(
          'Free Tier Limit Reached',
          'You\'ve used all 5 free invoices. Upgrade to Pro for unlimited invoices!',
          [
            { text: 'Later', style: 'cancel' },
            { text: 'Upgrade', onPress: () => router.push('/(tabs)/settings') }
          ]
        );
      } else {
        Alert.alert('Error', `Failed to save ${document.document_type}`);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleGeneratePdf = async () => {
    try {
      const html = generatePdfHtml(document, user);
      const { uri } = await Print.printToFileAsync({ html });
      
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: `Share ${document.document_type} ${document.document_number}`,
        });
      } else {
        Alert.alert('Success', 'PDF generated successfully');
      }
    } catch (error) {
      console.error('PDF generation error:', error);
      Alert.alert('Error', 'Failed to generate PDF');
    }
  };

  const handlePreview = async () => {
    try {
      const html = generatePdfHtml(document, user);
      await Print.printAsync({ html });
    } catch (error) {
      console.error('Preview error:', error);
      Alert.alert('Error', 'Failed to preview document');
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-CA', {
      style: 'currency',
      currency: 'CAD',
    }).format(amount);
  };

  if (isLoading) {
    return <LoadingSpinner fullScreen />;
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
            {isEditing ? 'Edit' : 'New'} {document.document_type.charAt(0).toUpperCase() + document.document_type.slice(1)}
          </Text>
          <TouchableOpacity 
            style={styles.moreButton}
            onPress={() => {
              Alert.alert(
                'Actions',
                '',
                [
                  { text: 'Preview PDF', onPress: handlePreview },
                  { text: 'Download/Share PDF', onPress: handleGeneratePdf },
                  { text: 'Cancel', style: 'cancel' },
                ]
              );
            }}
          >
            <Ionicons name="ellipsis-horizontal" size={24} color={COLORS.text} />
          </TouchableOpacity>
        </View>

        <ScrollView 
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Document Type Toggle */}
          <View style={styles.typeToggle}>
            {(['invoice', 'estimate', 'quote'] as DocumentType[]).map((type) => (
              <TouchableOpacity
                key={type}
                style={[
                  styles.typeButton,
                  document.document_type === type && styles.typeButtonActive
                ]}
                onPress={async () => {
                  if (!isEditing) {
                    const nextNum = await documentApi.getNextNumber(type);
                    setDocument(prev => ({ 
                      ...prev, 
                      document_type: type,
                      document_number: nextNum.next_number
                    }));
                  }
                }}
                disabled={isEditing}
              >
                <Text style={[
                  styles.typeButtonText,
                  document.document_type === type && styles.typeButtonTextActive
                ]}>
                  {type.charAt(0).toUpperCase() + type.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Document Info */}
          <View style={styles.section}>
            <View style={styles.row}>
              <View style={[styles.inputGroup, { flex: 1, marginRight: 8 }]}>
                <Text style={styles.inputLabel}>Document #</Text>
                <TextInput
                  style={styles.input}
                  value={document.document_number}
                  onChangeText={(text) => setDocument(prev => ({ ...prev, document_number: text }))}
                />
              </View>
              <View style={[styles.inputGroup, { flex: 1, marginLeft: 8 }]}>
                <Text style={styles.inputLabel}>Issue Date</Text>
                <TextInput
                  style={styles.input}
                  value={document.issue_date}
                  onChangeText={(text) => setDocument(prev => ({ ...prev, issue_date: text }))}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={COLORS.textSecondary}
                />
              </View>
            </View>
            
            {document.document_type === 'invoice' && (
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Due Date</Text>
                <TextInput
                  style={styles.input}
                  value={document.due_date}
                  onChangeText={(text) => setDocument(prev => ({ ...prev, due_date: text }))}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={COLORS.textSecondary}
                />
              </View>
            )}
          </View>

          {/* Client Selection */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Bill To</Text>
            <TouchableOpacity
              style={styles.clientSelector}
              onPress={() => setShowClientPicker(true)}
            >
              {document.client_name ? (
                <View style={styles.selectedClient}>
                  <View style={styles.clientAvatar}>
                    <Text style={styles.clientInitial}>
                      {document.client_name.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.clientInfo}>
                    <Text style={styles.clientName}>{document.client_name}</Text>
                    {document.client_company && (
                      <Text style={styles.clientCompany}>{document.client_company}</Text>
                    )}
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={COLORS.textSecondary} />
                </View>
              ) : (
                <View style={styles.addClientPrompt}>
                  <Ionicons name="person-add-outline" size={24} color={COLORS.primary} />
                  <Text style={styles.addClientText}>Select or add a client</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* Line Items */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Line Items</Text>
            {document.line_items.map((item, index) => (
              <View key={index} style={styles.lineItem}>
                <View style={styles.lineItemHeader}>
                  <Text style={styles.lineItemNumber}>Item {index + 1}</Text>
                  {document.line_items.length > 1 && (
                    <TouchableOpacity onPress={() => removeLineItem(index)}>
                      <Ionicons name="trash-outline" size={18} color={COLORS.error} />
                    </TouchableOpacity>
                  )}
                </View>
                <TextInput
                  style={styles.input}
                  placeholder="Description"
                  placeholderTextColor={COLORS.textSecondary}
                  value={item.description}
                  onChangeText={(text) => updateLineItem(index, 'description', text)}
                />
                <View style={styles.row}>
                  <View style={[styles.inputGroup, { flex: 1, marginRight: 4 }]}>
                    <Text style={styles.miniLabel}>Qty</Text>
                    <TextInput
                      style={[styles.input, styles.smallInput]}
                      value={item.quantity.toString()}
                      onChangeText={(text) => updateLineItem(index, 'quantity', parseFloat(text) || 0)}
                      keyboardType="decimal-pad"
                    />
                  </View>
                  <View style={[styles.inputGroup, { flex: 1, marginHorizontal: 4 }]}>
                    <Text style={styles.miniLabel}>Unit Price</Text>
                    <TextInput
                      style={[styles.input, styles.smallInput]}
                      value={item.unit_price.toString()}
                      onChangeText={(text) => updateLineItem(index, 'unit_price', parseFloat(text) || 0)}
                      keyboardType="decimal-pad"
                    />
                  </View>
                  <View style={[styles.inputGroup, { flex: 1, marginLeft: 4 }]}>
                    <Text style={styles.miniLabel}>Total</Text>
                    <View style={[styles.input, styles.smallInput, styles.totalField]}>
                      <Text style={styles.totalText}>{formatCurrency(item.total)}</Text>
                    </View>
                  </View>
                </View>
              </View>
            ))}
            <TouchableOpacity style={styles.addLineButton} onPress={addLineItem}>
              <Ionicons name="add-circle-outline" size={20} color={COLORS.primary} />
              <Text style={styles.addLineText}>Add Line Item</Text>
            </TouchableOpacity>
          </View>

          {/* Totals */}
          <View style={styles.totalsSection}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Subtotal</Text>
              <Text style={styles.totalValue}>{formatCurrency(document.subtotal)}</Text>
            </View>
            <View style={styles.totalRow}>
              <View style={styles.taxRow}>
                <Text style={styles.totalLabel}>Tax</Text>
                <TextInput
                  style={styles.taxInput}
                  value={document.tax_rate.toString()}
                  onChangeText={(text) => updateTaxRate(parseFloat(text) || 0)}
                  keyboardType="decimal-pad"
                />
                <Text style={styles.percentSign}>%</Text>
              </View>
              <Text style={styles.totalValue}>{formatCurrency(document.tax_amount)}</Text>
            </View>
            <View style={[styles.totalRow, styles.grandTotalRow]}>
              <Text style={styles.grandTotalLabel}>Total</Text>
              <Text style={styles.grandTotalValue}>{formatCurrency(document.total)} CAD</Text>
            </View>
          </View>

          {/* Notes & Terms */}
          <View style={styles.section}>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Notes</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Additional notes for this document..."
                placeholderTextColor={COLORS.textSecondary}
                value={document.notes}
                onChangeText={(text) => setDocument(prev => ({ ...prev, notes: text }))}
                multiline
                numberOfLines={3}
              />
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Terms & Conditions</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Payment terms, conditions..."
                placeholderTextColor={COLORS.textSecondary}
                value={document.terms}
                onChangeText={(text) => setDocument(prev => ({ ...prev, terms: text }))}
                multiline
                numberOfLines={3}
              />
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Payment Instructions</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="How to pay..."
                placeholderTextColor={COLORS.textSecondary}
                value={document.payment_instructions}
                onChangeText={(text) => setDocument(prev => ({ ...prev, payment_instructions: text }))}
                multiline
                numberOfLines={2}
              />
            </View>
          </View>
        </ScrollView>

        {/* Bottom Actions */}
        <View style={styles.bottomActions}>
          <TouchableOpacity
            style={styles.draftButton}
            onPress={() => handleSave('draft')}
            disabled={isSaving}
          >
            <Text style={styles.draftButtonText}>Save Draft</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.sendButton, isSaving && styles.sendButtonDisabled]}
            onPress={() => handleSave('sent')}
            disabled={isSaving}
          >
            <Text style={styles.sendButtonText}>
              {isSaving ? 'Saving...' : 'Save & Send'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Client Picker Modal */}
        <Modal
          visible={showClientPicker}
          animationType="slide"
          transparent={true}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.clientPickerContainer}>
              <View style={styles.clientPickerHeader}>
                <Text style={styles.clientPickerTitle}>Select Client</Text>
                <TouchableOpacity onPress={() => setShowClientPicker(false)}>
                  <Ionicons name="close" size={24} color={COLORS.text} />
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                style={styles.newClientButton}
                onPress={() => {
                  setShowClientPicker(false);
                  router.push('/client-form');
                }}
              >
                <Ionicons name="add-circle-outline" size={24} color={COLORS.primary} />
                <Text style={styles.newClientButtonText}>Add New Client</Text>
              </TouchableOpacity>
              <ScrollView style={styles.clientList}>
                {clients.map((client) => (
                  <TouchableOpacity
                    key={client.client_id}
                    style={styles.clientOption}
                    onPress={() => handleSelectClient(client)}
                  >
                    <View style={styles.clientAvatar}>
                      <Text style={styles.clientInitial}>
                        {client.name.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <View style={styles.clientOptionInfo}>
                      <Text style={styles.clientOptionName}>{client.name}</Text>
                      {client.company && (
                        <Text style={styles.clientOptionCompany}>{client.company}</Text>
                      )}
                    </View>
                    {document.client_id === client.client_id && (
                      <Ionicons name="checkmark-circle" size={24} color={COLORS.primary} />
                    )}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>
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
  moreButton: {
    padding: 8,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 120,
  },
  typeToggle: {
    flexDirection: 'row',
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 4,
    marginBottom: 24,
  },
  typeButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  typeButtonActive: {
    backgroundColor: COLORS.primary,
  },
  typeButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  typeButtonTextActive: {
    color: '#fff',
  },
  section: {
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
  row: {
    flexDirection: 'row',
  },
  inputGroup: {
    marginBottom: 12,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.text,
    marginBottom: 8,
  },
  miniLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  input: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 10,
    padding: 12,
    fontSize: 15,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  smallInput: {
    padding: 10,
    fontSize: 14,
    textAlign: 'center',
  },
  totalField: {
    backgroundColor: COLORS.primary + '10',
    borderColor: COLORS.primary + '30',
    justifyContent: 'center',
    alignItems: 'center',
  },
  totalText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.primary,
  },
  textArea: {
    minHeight: 70,
    textAlignVertical: 'top',
  },
  clientSelector: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  selectedClient: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
  },
  clientAvatar: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.primary + '20',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  clientInitial: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.primary,
  },
  clientInfo: {
    flex: 1,
  },
  clientName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
  },
  clientCompany: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  addClientPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    gap: 10,
  },
  addClientText: {
    fontSize: 16,
    color: COLORS.primary,
    fontWeight: '500',
  },
  lineItem: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  lineItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  lineItemNumber: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  addLineButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
    gap: 8,
  },
  addLineText: {
    fontSize: 16,
    color: COLORS.primary,
    fontWeight: '500',
  },
  totalsSection: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  totalLabel: {
    fontSize: 15,
    color: COLORS.textSecondary,
  },
  totalValue: {
    fontSize: 15,
    fontWeight: '500',
    color: COLORS.text,
  },
  taxRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  taxInput: {
    backgroundColor: COLORS.background,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    width: 50,
    textAlign: 'center',
    marginLeft: 8,
    fontSize: 14,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  percentSign: {
    marginLeft: 4,
    color: COLORS.textSecondary,
  },
  grandTotalRow: {
    borderBottomWidth: 0,
    paddingTop: 14,
    marginTop: 4,
  },
  grandTotalLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
  },
  grandTotalValue: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.primary,
  },
  bottomActions: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    padding: 16,
    paddingBottom: Platform.OS === 'ios' ? 32 : 16,
    backgroundColor: COLORS.background,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 12,
  },
  draftButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: COLORS.primary,
    alignItems: 'center',
  },
  draftButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.primary,
  },
  sendButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 24,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: COLORS.textSecondary,
  },
  sendButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  clientPickerContainer: {
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '70%',
  },
  clientPickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  clientPickerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
  },
  newClientButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  newClientButtonText: {
    fontSize: 16,
    color: COLORS.primary,
    fontWeight: '500',
  },
  clientList: {
    maxHeight: 400,
  },
  clientOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  clientOptionInfo: {
    flex: 1,
    marginLeft: 12,
  },
  clientOptionName: {
    fontSize: 16,
    fontWeight: '500',
    color: COLORS.text,
  },
  clientOptionCompany: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
});
