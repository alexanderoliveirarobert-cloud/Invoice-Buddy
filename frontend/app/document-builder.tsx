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
  Modal,
  Image
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import * as MailComposer from 'expo-mail-composer';
import * as MediaLibrary from 'expo-media-library';
import { COLORS, PROVINCE_TAX_RATES } from '../src/utils/constants';
import { useAuthStore } from '../src/store/authStore';
import { documentApi, clientApi, userApi, subscriptionApi } from '../src/utils/api';
import { Document, DocumentCreate, DocumentType, LineItem, Client } from '../src/types';
import { LoadingSpinner } from '../src/components/LoadingSpinner';
import { ColorPicker } from '../src/components/ColorPicker';
import { SubscriptionPaywall } from '../src/components/SubscriptionPaywall';
import { purchaseSubscription } from '../src/services/subscription';

type LayoutType = 'classic' | 'modern' | 'minimal' | 'professional' | 'elegant' | 'corporate' | 'bold' | 'contractor' | 'executive' | 'creative';

interface CustomColors {
  primaryColor: string;
  accentColor: string;
  textColor: string;
  headerTextColor: string;
}

const LAYOUTS: Array<{ id: LayoutType; name: string; description: string }> = [
  { id: 'classic', name: 'Classic', description: 'Traditional professional look' },
  { id: 'modern', name: 'Modern', description: 'Clean and contemporary' },
  { id: 'minimal', name: 'Minimal', description: 'Simple and elegant' },
  { id: 'professional', name: 'Professional', description: 'Navy sidebar executive style' },
  { id: 'elegant', name: 'Elegant', description: 'Purple accents with footer' },
  { id: 'corporate', name: 'Corporate', description: 'Teal header business style' },
  { id: 'bold', name: 'Bold', description: 'High contrast modern design' },
  { id: 'contractor', name: 'Contractor', description: 'Brown tones for trades' },
  { id: 'executive', name: 'Executive', description: 'Dark premium theme' },
  { id: 'creative', name: 'Creative', description: 'Colorful unique layout' },
];

const DEFAULT_COLORS: Record<LayoutType, CustomColors> = {
  classic: {
    primaryColor: '#1A3557',
    accentColor: '#F4841E',
    textColor: '#1C1C1E',
    headerTextColor: '#FFFFFF',
  },
  modern: {
    primaryColor: '#2563EB',
    accentColor: '#10B981',
    textColor: '#1C1C1E',
    headerTextColor: '#FFFFFF',
  },
  minimal: {
    primaryColor: '#374151',
    accentColor: '#6B7280',
    textColor: '#374151',
    headerTextColor: '#374151',
  },
  professional: {
    primaryColor: '#1E3A5F',
    accentColor: '#2D5A87',
    textColor: '#1C1C1E',
    headerTextColor: '#FFFFFF',
  },
  elegant: {
    primaryColor: '#7C3AED',
    accentColor: '#A855F7',
    textColor: '#1C1C1E',
    headerTextColor: '#FFFFFF',
  },
  corporate: {
    primaryColor: '#5B9A9A',
    accentColor: '#F4C430',
    textColor: '#1C1C1E',
    headerTextColor: '#FFFFFF',
  },
  bold: {
    primaryColor: '#DC2626',
    accentColor: '#1C1C1E',
    textColor: '#1C1C1E',
    headerTextColor: '#FFFFFF',
  },
  contractor: {
    primaryColor: '#8B4513',
    accentColor: '#A0522D',
    textColor: '#1C1C1E',
    headerTextColor: '#FFFFFF',
  },
  executive: {
    primaryColor: '#1F2937',
    accentColor: '#374151',
    textColor: '#1C1C1E',
    headerTextColor: '#FFFFFF',
  },
  creative: {
    primaryColor: '#EC4899',
    accentColor: '#8B5CF6',
    textColor: '#1C1C1E',
    headerTextColor: '#FFFFFF',
  },
};

export const generatePdfHtml = (
  doc: DocumentCreate,
  user: any,
  layout: LayoutType = 'classic',
  customLogo?: string,
  customColors?: CustomColors
) => {
  // Better logo handling - supports square, wide, and tall logos
  const logoHtml = customLogo || user?.business_logo 
    ? `<img src="data:image/png;base64,${customLogo || user?.business_logo}" style="max-width: 180px; max-height: 100px; width: auto; height: auto; object-fit: contain;" />`
    : '';

  const lineItemsHtml = doc.line_items.map((item, index) => {
    const detailsHtml = item.details && item.details.length > 0
      ? `<ul style="margin: 8px 0 0 0; padding-left: 20px; color: #6B7280; font-size: 12px;">
          ${item.details.filter(d => d.trim()).map(detail => `<li style="margin-bottom: 4px;">${detail}</li>`).join('')}
         </ul>`
      : '';
    
    return `
      <tr>
        <td style="padding: 12px; border-bottom: 1px solid #E5E7EB;">
          ${item.description}
          ${detailsHtml}
        </td>
        <td style="padding: 12px; border-bottom: 1px solid #E5E7EB; text-align: center; vertical-align: top;">${item.quantity}</td>
        <td style="padding: 12px; border-bottom: 1px solid #E5E7EB; text-align: right; vertical-align: top;">$${item.unit_price.toFixed(2)}</td>
        <td style="padding: 12px; border-bottom: 1px solid #E5E7EB; text-align: right; vertical-align: top;">$${item.total.toFixed(2)}</td>
      </tr>
    `;
  }).join('');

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

  // Layout-specific styles - use custom colors if provided
  const colors = customColors || DEFAULT_COLORS[layout];
  const layoutStyles: Record<LayoutType, any> = {
    classic: {
      primaryColor: colors.primaryColor,
      accentColor: colors.accentColor,
      headerBg: colors.primaryColor,
      textColor: colors.textColor,
      headerTextColor: colors.headerTextColor,
      fontFamily: "'Georgia', serif",
    },
    modern: {
      primaryColor: colors.primaryColor,
      accentColor: colors.accentColor,
      headerBg: colors.primaryColor,
      textColor: colors.textColor,
      headerTextColor: colors.headerTextColor,
      fontFamily: "'Helvetica Neue', Arial, sans-serif",
    },
    minimal: {
      primaryColor: colors.primaryColor,
      accentColor: colors.accentColor,
      headerBg: '#F9FAFB',
      textColor: colors.textColor,
      headerTextColor: colors.headerTextColor,
      fontFamily: "'Inter', 'SF Pro Display', sans-serif",
    },
    professional: {
      primaryColor: colors.primaryColor,
      accentColor: colors.accentColor,
      headerBg: colors.primaryColor,
      textColor: colors.textColor,
      headerTextColor: colors.headerTextColor,
      fontFamily: "'Arial', sans-serif",
    },
    elegant: {
      primaryColor: colors.primaryColor,
      accentColor: colors.accentColor,
      headerBg: colors.primaryColor,
      textColor: colors.textColor,
      headerTextColor: colors.headerTextColor,
      fontFamily: "'Playfair Display', Georgia, serif",
    },
    corporate: {
      primaryColor: colors.primaryColor,
      accentColor: colors.accentColor,
      headerBg: colors.primaryColor,
      textColor: colors.textColor,
      headerTextColor: colors.headerTextColor,
      fontFamily: "'Helvetica Neue', Arial, sans-serif",
    },
    bold: {
      primaryColor: colors.primaryColor,
      accentColor: colors.accentColor,
      headerBg: colors.primaryColor,
      textColor: colors.textColor,
      headerTextColor: colors.headerTextColor,
      fontFamily: "'Roboto', Arial, sans-serif",
    },
    contractor: {
      primaryColor: colors.primaryColor,
      accentColor: colors.accentColor,
      headerBg: colors.primaryColor,
      textColor: colors.textColor,
      headerTextColor: colors.headerTextColor,
      fontFamily: "'Arial', sans-serif",
    },
    executive: {
      primaryColor: colors.primaryColor,
      accentColor: colors.accentColor,
      headerBg: colors.primaryColor,
      textColor: colors.textColor,
      headerTextColor: colors.headerTextColor,
      fontFamily: "'Georgia', serif",
    },
    creative: {
      primaryColor: colors.primaryColor,
      accentColor: colors.accentColor,
      headerBg: colors.primaryColor,
      textColor: colors.textColor,
      headerTextColor: colors.headerTextColor,
      fontFamily: "'Poppins', 'Helvetica Neue', sans-serif",
    },
  };

  const style = layoutStyles[layout];

  // Check for new templates first
  const newTemplateHtml = getTemplateHtml(layout, doc, user, style, logoHtml, lineItemsHtml, paymentMethods);
  if (newTemplateHtml) {
    return newTemplateHtml;
  }

  if (layout === 'minimal') {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <style>
          body { font-family: ${style.fontFamily}; margin: 0; padding: 50px; color: ${style.textColor}; font-size: 14px; line-height: 1.6; }
          .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 50px; padding-bottom: 30px; border-bottom: 1px solid #E5E7EB; }
          .logo-section { }
          .logo { margin-bottom: 10px; }
          .company-name { font-size: 20px; font-weight: 600; color: ${style.primaryColor}; }
          .document-info { text-align: right; }
          .document-type { font-size: 14px; text-transform: uppercase; letter-spacing: 2px; color: ${style.accentColor}; margin-bottom: 5px; }
          .document-number { font-size: 28px; font-weight: 300; color: ${style.primaryColor}; }
          .dates { margin-top: 15px; font-size: 13px; color: ${style.textColor}; opacity: 0.7; }
          .bill-to { margin-bottom: 40px; }
          .bill-to-label { font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: ${style.textColor}; opacity: 0.5; margin-bottom: 8px; }
          .client-name { font-size: 18px; color: ${style.textColor}; }
          .client-details { color: ${style.textColor}; opacity: 0.7; font-size: 14px; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
          th { padding: 15px 12px; text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: ${style.textColor}; opacity: 0.5; border-bottom: 1px solid #E5E7EB; font-weight: 500; }
          td { padding: 15px 12px; border-bottom: 1px solid #F3F4F6; color: ${style.textColor}; }
          .totals { margin-left: auto; width: 280px; }
          .total-row { display: flex; justify-content: space-between; padding: 10px 0; font-size: 14px; color: ${style.textColor}; }
          .grand-total { font-size: 20px; font-weight: 600; color: ${style.primaryColor}; border-top: 2px solid ${style.textColor}; margin-top: 10px; padding-top: 15px; }
          .notes { margin-top: 40px; padding-top: 30px; border-top: 1px solid #E5E7EB; font-size: 13px; color: ${style.textColor}; opacity: 0.7; }
          .footer { margin-top: 50px; text-align: center; font-size: 12px; color: ${style.textColor}; opacity: 0.5; }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="logo-section">
            ${logoHtml ? `<div class="logo">${logoHtml}</div>` : ''}
            <div class="company-name">${user?.business_name || 'Your Business'}</div>
          </div>
          <div class="document-info">
            <div class="document-type">${doc.document_type}</div>
            <div class="document-number">#${doc.document_number}</div>
            <div class="dates">
              <div>Issued: ${doc.issue_date}</div>
              ${doc.due_date ? `<div>Due: ${doc.due_date}</div>` : ''}
            </div>
          </div>
        </div>
        <div class="bill-to">
          <div class="bill-to-label">Billed To</div>
          <div class="client-name">${doc.client_name}</div>
          <div class="client-details">
            ${doc.client_company ? `${doc.client_company}<br>` : ''}
            ${doc.client_email || ''}
          </div>
        </div>
        <table>
          <thead><tr><th>Description</th><th style="text-align:center">Qty</th><th style="text-align:right">Rate</th><th style="text-align:right">Amount</th></tr></thead>
          <tbody>${lineItemsHtml}</tbody>
        </table>
        <div class="totals">
          <div class="total-row"><span>Subtotal</span><span>$${doc.subtotal.toFixed(2)}</span></div>
          <div class="total-row"><span>Tax (${doc.tax_rate}%)</span><span>$${doc.tax_amount.toFixed(2)}</span></div>
          <div class="total-row grand-total"><span>Total</span><span>$${doc.total.toFixed(2)} CAD</span></div>
        </div>
        ${doc.notes ? `<div class="notes"><strong>Notes:</strong> ${doc.notes}</div>` : ''}
        <div class="footer">Thank you for your business</div>
      </body>
      </html>
    `;
  }

  if (layout === 'modern') {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <style>
          body { font-family: ${style.fontFamily}; margin: 0; padding: 0; color: ${style.textColor}; font-size: 14px; }
          .header-bar { background: linear-gradient(135deg, ${style.primaryColor}, ${style.accentColor}); padding: 40px; color: ${style.headerTextColor}; }
          .header-content { display: flex; justify-content: space-between; align-items: center; }
          .logo-section { display: flex; align-items: center; gap: 20px; }
          .logo { background: white; padding: 10px; border-radius: 10px; }
          .logo img { max-width: 100px; max-height: 60px; }
          .company-name { font-size: 28px; font-weight: 700; color: ${style.headerTextColor}; }
          .document-badge { background: rgba(255,255,255,0.2); padding: 15px 25px; border-radius: 10px; text-align: right; }
          .document-type { font-size: 12px; text-transform: uppercase; letter-spacing: 2px; opacity: 0.9; color: ${style.headerTextColor}; }
          .document-number { font-size: 24px; font-weight: 700; margin-top: 5px; color: ${style.headerTextColor}; }
          .content { padding: 40px; }
          .info-cards { display: flex; gap: 20px; margin-bottom: 40px; }
          .info-card { flex: 1; background: #F8FAFC; border-radius: 12px; padding: 20px; }
          .info-label { font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: ${style.textColor}; opacity: 0.6; margin-bottom: 8px; }
          .info-value { font-size: 16px; font-weight: 600; color: ${style.textColor}; }
          .info-sub { font-size: 14px; color: ${style.textColor}; opacity: 0.7; margin-top: 4px; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 30px; border-radius: 12px; overflow: hidden; }
          th { background: ${style.primaryColor}; color: ${style.headerTextColor}; padding: 15px; text-align: left; font-weight: 600; }
          td { padding: 15px; border-bottom: 1px solid #E2E8F0; color: ${style.textColor}; }
          tr:hover { background: #F8FAFC; }
          .totals { background: linear-gradient(135deg, #F8FAFC, #EEF2FF); border-radius: 12px; padding: 25px; margin-left: auto; width: 320px; }
          .total-row { display: flex; justify-content: space-between; padding: 10px 0; color: ${style.textColor}; }
          .grand-total { font-size: 22px; font-weight: 700; color: ${style.primaryColor}; border-top: 2px solid ${style.primaryColor}; margin-top: 15px; padding-top: 15px; }
          .payment-box { background: linear-gradient(135deg, #FEF3C7, #FDE68A); border-radius: 12px; padding: 25px; margin-top: 30px; }
          .payment-title { font-size: 16px; font-weight: 700; color: #92400E; margin-bottom: 15px; }
          .footer { text-align: center; padding: 30px; color: ${style.textColor}; opacity: 0.6; font-size: 13px; }
        </style>
      </head>
      <body>
        <div class="header-bar">
          <div class="header-content">
            <div class="logo-section">
              ${logoHtml ? `<div class="logo">${logoHtml}</div>` : ''}
              <div class="company-name">${user?.business_name || 'Your Business'}</div>
            </div>
            <div class="document-badge">
              <div class="document-type">${doc.document_type}</div>
              <div class="document-number">#${doc.document_number}</div>
            </div>
          </div>
        </div>
        <div class="content">
          <div class="info-cards">
            <div class="info-card">
              <div class="info-label">Bill To</div>
              <div class="info-value">${doc.client_name}</div>
              <div class="info-sub">${doc.client_company || ''}</div>
            </div>
            <div class="info-card">
              <div class="info-label">Issue Date</div>
              <div class="info-value">${doc.issue_date}</div>
            </div>
            ${doc.due_date ? `<div class="info-card"><div class="info-label">Due Date</div><div class="info-value">${doc.due_date}</div></div>` : ''}
          </div>
          <table>
            <thead><tr><th>Description</th><th style="text-align:center">Qty</th><th style="text-align:right">Rate</th><th style="text-align:right">Amount</th></tr></thead>
            <tbody>${lineItemsHtml}</tbody>
          </table>
          <div class="totals">
            <div class="total-row"><span>Subtotal</span><span>$${doc.subtotal.toFixed(2)}</span></div>
            <div class="total-row"><span>Tax (${doc.tax_rate}%)</span><span>$${doc.tax_amount.toFixed(2)}</span></div>
            <div class="total-row grand-total"><span>Total Due</span><span>$${doc.total.toFixed(2)} CAD</span></div>
          </div>
          ${paymentMethods.length > 0 ? `<div class="payment-box"><div class="payment-title">Payment Options</div>${paymentMethods.join('')}</div>` : ''}
        </div>
        <div class="footer">Thank you for your business! • Generated with Invoice Buddy</div>
      </body>
      </html>
    `;
  }

  // Classic layout (default)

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
          color: ${style.textColor};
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
          color: ${style.primaryColor};
          margin-bottom: 8px;
        }
        .company-details {
          color: ${style.textColor};
          opacity: 0.7;
          line-height: 1.6;
        }
        .document-info {
          text-align: right;
        }
        .document-type {
          font-size: 28px;
          font-weight: bold;
          color: ${style.primaryColor};
          text-transform: uppercase;
        }
        .document-number {
          font-size: 16px;
          color: ${style.textColor};
          opacity: 0.7;
          margin-top: 4px;
        }
        .dates {
          margin-top: 16px;
        }
        .dates p {
          margin: 4px 0;
          color: ${style.textColor};
          opacity: 0.7;
        }
        .bill-to {
          background-color: #F9FAFB;
          padding: 20px;
          border-radius: 8px;
          margin-bottom: 30px;
        }
        .bill-to-title {
          font-size: 12px;
          color: ${style.textColor};
          opacity: 0.6;
          text-transform: uppercase;
          margin-bottom: 8px;
        }
        .client-name {
          font-size: 18px;
          font-weight: 600;
          color: ${style.textColor};
        }
        .client-details {
          color: ${style.textColor};
          opacity: 0.7;
          margin-top: 4px;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 24px;
        }
        th {
          background-color: ${style.primaryColor};
          color: ${style.headerTextColor};
          padding: 12px;
          text-align: left;
        }
        th:nth-child(2), th:nth-child(3), th:nth-child(4) {
          text-align: center;
        }
        th:last-child {
          text-align: right;
        }
        td {
          color: ${style.textColor};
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
          color: ${style.textColor};
        }
        .total-row.grand-total {
          font-size: 18px;
          font-weight: bold;
          color: ${style.primaryColor};
          border-bottom: 2px solid ${style.primaryColor};
        }
        .notes-section {
          margin-top: 30px;
          padding: 20px;
          background-color: #F9FAFB;
          border-radius: 8px;
        }
        .section-title {
          font-size: 12px;
          color: ${style.textColor};
          opacity: 0.6;
          text-transform: uppercase;
          margin-bottom: 8px;
        }
        .payment-section {
          margin-top: 30px;
          padding: 20px;
          border: 2px solid ${style.accentColor};
          border-radius: 8px;
        }
        .payment-section h3 {
          color: ${style.accentColor};
          margin: 0 0 12px 0;
        }
        .terms-section {
          margin-top: 30px;
          padding-top: 20px;
          border-top: 1px solid #E5E7EB;
          font-size: 12px;
          color: ${style.textColor};
          opacity: 0.7;
        }
        .footer {
          margin-top: 40px;
          text-align: center;
          color: ${style.textColor};
          opacity: 0.6;
          font-size: 12px;
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="company-info">
          ${logoHtml ? `<div style="margin-bottom: 15px;">${logoHtml}</div>` : ''}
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

// Template 4: Professional - Navy sidebar style
const generateProfessionalTemplate = (doc: DocumentCreate, user: any, style: any, logoHtml: string, lineItemsHtml: string, paymentMethods: string[]) => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    @page { margin: 0; }
    body { font-family: ${style.fontFamily}; margin: 0; padding: 0; color: ${style.textColor}; font-size: 14px; display: flex; min-height: 100vh; }
    .sidebar { width: 60px; background: ${style.primaryColor}; position: fixed; left: 0; top: 0; bottom: 0; display: flex; align-items: center; justify-content: center; }
    .sidebar-text { color: white; writing-mode: vertical-lr; transform: rotate(180deg); font-size: 32px; font-weight: bold; letter-spacing: 8px; }
    .main-content { margin-left: 80px; padding: 40px; flex: 1; }
    .header-row { display: flex; justify-content: space-between; margin-bottom: 30px; }
    .doc-info { font-size: 13px; }
    .doc-info p { margin: 4px 0; }
    .logo-circle { width: 80px; height: 80px; border-radius: 50%; background: ${style.primaryColor}; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; }
    .logo-circle img { max-width: 60px; max-height: 60px; border-radius: 50%; }
    .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin: 30px 0; padding: 20px; background: #F9FAFB; border-radius: 8px; }
    .info-box h4 { font-size: 11px; text-transform: uppercase; color: #6B7280; margin: 0 0 8px 0; }
    .info-box p { margin: 2px 0; }
    table { width: 100%; border-collapse: collapse; margin: 20px 0; }
    th { background: ${style.primaryColor}; color: white; padding: 12px; text-align: left; text-transform: uppercase; font-size: 11px; }
    td { padding: 12px; border-bottom: 1px solid #E5E7EB; }
    .totals-section { margin-left: auto; width: 280px; }
    .total-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #E5E7EB; }
    .balance-due { background: ${style.primaryColor}; color: white; padding: 15px; text-align: center; border-radius: 4px; margin-top: 15px; }
    .balance-due .label { font-size: 11px; text-transform: uppercase; }
    .balance-due .amount { font-size: 28px; font-weight: bold; }
    .footer-bar { background: ${style.primaryColor}; height: 20px; margin-top: 40px; }
  </style>
</head>
<body>
  <div class="sidebar">
    <span class="sidebar-text">${doc.document_type.toUpperCase()}</span>
  </div>
  <div class="main-content">
    <div class="header-row">
      <div class="doc-info">
        <p>DATE: ${doc.issue_date}</p>
        <p>${doc.document_type.toUpperCase()} NUMBER: ${doc.document_number}</p>
        ${doc.due_date ? `<p>DUE DATE: ${doc.due_date}</p>` : ''}
      </div>
      <div class="logo-circle">
        ${logoHtml ? logoHtml : 'LOGO'}
      </div>
    </div>
    
    <div class="info-grid">
      <div class="info-box">
        <h4>Bill To:</h4>
        <p><strong>${doc.client_name}</strong></p>
        ${doc.client_company ? `<p>${doc.client_company}</p>` : ''}
        ${doc.client_address ? `<p>${doc.client_address}</p>` : ''}
        ${doc.client_email ? `<p>${doc.client_email}</p>` : ''}
      </div>
      <div class="info-box">
        <h4>From:</h4>
        <p><strong>${user?.business_name || 'Your Business'}</strong></p>
        ${user?.business_address ? `<p>${user.business_address}</p>` : ''}
        ${user?.business_email ? `<p>${user.business_email}</p>` : ''}
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Item Description</th>
          <th style="text-align: center;">Quantity</th>
          <th style="text-align: right;">Price</th>
          <th style="text-align: right;">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${lineItemsHtml}
      </tbody>
    </table>

    <div class="totals-section">
      <div class="total-row"><span>Sub-Total:</span><span>$${doc.subtotal.toFixed(2)}</span></div>
      <div class="total-row"><span>Tax (${doc.tax_rate}%):</span><span>$${doc.tax_amount.toFixed(2)}</span></div>
      <div class="balance-due">
        <div class="label">Balance Due</div>
        <div class="amount">$${doc.total.toFixed(2)}</div>
      </div>
    </div>

    ${paymentMethods.length > 0 || doc.payment_instructions ? `
      <div style="margin-top: 30px;">
        <h4 style="text-transform: uppercase; font-size: 11px; color: #6B7280;">Payment Information:</h4>
        ${paymentMethods.join('')}
        ${doc.payment_instructions ? `<p>${doc.payment_instructions}</p>` : ''}
      </div>
    ` : ''}
    
    <div class="footer-bar"></div>
  </div>
</body>
</html>
`;

// Template 5: Elegant - Purple with header/footer bands
const generateElegantTemplate = (doc: DocumentCreate, user: any, style: any, logoHtml: string, lineItemsHtml: string, paymentMethods: string[]) => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    @page { margin: 0; }
    body { font-family: ${style.fontFamily}; margin: 0; padding: 0; color: ${style.textColor}; font-size: 14px; }
    .header-band { background: ${style.primaryColor}; height: 15px; }
    .content { padding: 40px 50px; }
    .logo-area { text-align: right; margin-bottom: 10px; }
    .logo-area img { max-width: 80px; max-height: 80px; border-radius: 50%; }
    .logo-placeholder { width: 70px; height: 70px; border-radius: 50%; background: ${style.primaryColor}; color: white; display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: bold; }
    .title { font-size: 42px; font-weight: bold; font-style: italic; color: ${style.textColor}; margin-bottom: 30px; }
    .info-section { display: flex; justify-content: space-between; margin-bottom: 30px; }
    .info-col h4 { color: ${style.primaryColor}; font-style: italic; margin: 0 0 8px 0; font-size: 13px; }
    .info-col p { margin: 2px 0; }
    .invoice-details { text-align: right; color: ${style.primaryColor}; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; margin: 30px 0; }
    th { padding: 12px; text-align: left; border-bottom: 2px solid ${style.textColor}; font-weight: normal; }
    td { padding: 12px; border-bottom: 1px solid #E5E7EB; }
    .totals { display: flex; justify-content: space-between; margin-top: 30px; }
    .terms-col { max-width: 45%; font-size: 12px; }
    .terms-col h4 { color: ${style.primaryColor}; font-style: italic; margin-bottom: 8px; }
    .amounts-col { width: 280px; }
    .amount-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #E5E7EB; }
    .balance-box { background: ${style.accentColor}; color: white; padding: 10px 15px; display: flex; justify-content: space-between; margin-top: 10px; }
    .footer-band { background: ${style.primaryColor}; padding: 20px 50px; color: white; display: flex; justify-content: space-between; margin-top: 40px; font-size: 13px; }
    .footer-item { display: flex; align-items: center; gap: 8px; }
  </style>
</head>
<body>
  <div class="header-band"></div>
  <div class="content">
    <div class="logo-area">
      ${logoHtml ? logoHtml : `<div class="logo-placeholder">LOGO</div>`}
    </div>
    <div class="title">${doc.document_type.toUpperCase()}</div>
    
    <div class="info-section">
      <div class="info-col">
        <h4>Bill to:</h4>
        <p><strong>${doc.client_name}</strong></p>
        ${doc.client_company ? `<p>${doc.client_company}</p>` : ''}
        ${doc.client_email ? `<p>${doc.client_email}</p>` : ''}
      </div>
      <div class="info-col">
        <h4>Ship to:</h4>
        <p>${doc.client_name}</p>
        ${doc.client_address ? `<p>${doc.client_address}</p>` : ''}
      </div>
      <div class="invoice-details">
        <p><strong>${doc.document_type === 'invoice' ? 'Invoice' : 'Estimate'} #${doc.document_number}</strong></p>
        <p>Date: ${doc.issue_date}</p>
        ${doc.due_date ? `<p>Due date: ${doc.due_date}</p>` : ''}
      </div>
    </div>

    <div style="font-style: italic; margin-bottom: 20px;">
      <strong>Payment Terms:</strong> ${doc.terms || 'Please pay within 30 days.'}
    </div>

    <table>
      <thead>
        <tr>
          <th>Description</th>
          <th style="text-align: right;">Price</th>
          <th style="text-align: right;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${doc.line_items.map(item => `
          <tr>
            <td>${item.description}</td>
            <td style="text-align: right;">$${item.unit_price.toFixed(2)}</td>
            <td style="text-align: right;">$${item.total.toFixed(2)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <div class="totals">
      <div class="terms-col">
        ${doc.notes ? `<h4>Terms & Conditions:</h4><p>${doc.notes}</p>` : ''}
        ${paymentMethods.length > 0 ? `<h4>Payment Terms & Notes:</h4>${paymentMethods.join('')}` : ''}
      </div>
      <div class="amounts-col">
        <div class="amount-row"><span>SUB-TOTAL:</span><span>$${doc.subtotal.toFixed(2)}</span></div>
        <div class="amount-row"><span>TAX (${doc.tax_rate}%):</span><span>$${doc.tax_amount.toFixed(2)}</span></div>
        <div class="amount-row"><span>TOTAL AMOUNT:</span><span>$${doc.total.toFixed(2)}</span></div>
        <div class="balance-box">
          <span>BALANCE DUE</span>
          <span style="font-size: 18px; font-weight: bold;">$${doc.total.toFixed(2)}</span>
        </div>
      </div>
    </div>
  </div>
  <div class="footer-band">
    <div class="footer-item">
      <span>📞</span>
      <span>${user?.business_phone || '123-456-7890'}</span>
    </div>
    <div class="footer-item">
      <span>📍</span>
      <span>${user?.business_address || '123 Anywhere St., Any City'}</span>
    </div>
  </div>
</body>
</html>
`;

// Template 6: Corporate - Teal header with yellow accents
const generateCorporateTemplate = (doc: DocumentCreate, user: any, style: any, logoHtml: string, lineItemsHtml: string, paymentMethods: string[]) => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    @page { margin: 0; }
    body { font-family: ${style.fontFamily}; margin: 0; padding: 0; color: ${style.textColor}; font-size: 14px; background: #F5F5F5; }
    .header { background: ${style.primaryColor}; padding: 30px 40px; text-align: center; }
    .header-title { color: white; font-size: 36px; letter-spacing: 12px; font-weight: 300; margin-bottom: 5px; }
    .header-sub { color: rgba(255,255,255,0.7); font-size: 12px; }
    .accent-line { height: 8px; background: ${style.accentColor}; }
    .content { background: white; margin: 0 20px; padding: 30px 40px; }
    .info-row { display: flex; justify-content: space-between; margin-bottom: 30px; font-size: 13px; }
    .info-col h4 { color: #6B7280; margin: 0 0 10px 0; }
    .info-col p { margin: 3px 0; }
    table { width: 100%; border-collapse: collapse; margin: 20px 0; }
    th { background: ${style.primaryColor}; color: white; padding: 12px; text-align: left; }
    td { padding: 12px; border-bottom: 1px solid #E5E7EB; }
    tr:nth-child(even) { background: #F9FAFB; }
    .totals { width: 280px; margin-left: auto; margin-top: 20px; }
    .total-row { display: flex; justify-content: space-between; padding: 8px 0; }
    .total-row.tax { background: ${style.primaryColor}; color: white; padding: 8px 12px; margin: 0 -12px; }
    .total-row.final { background: ${style.accentColor}; color: ${style.textColor}; padding: 12px; margin: 0 -12px; font-weight: bold; }
    .payment-info { margin-top: 30px; font-size: 13px; }
    .payment-info h4 { color: #6B7280; text-transform: uppercase; }
    .footer { text-align: center; padding: 30px; font-size: 28px; font-weight: 300; letter-spacing: 8px; color: #6B7280; }
    .footer-contact { background: ${style.primaryColor}; color: white; text-align: center; padding: 15px; font-size: 13px; }
  </style>
</head>
<body>
  <div class="header">
    <div class="header-title">I N V O I C E</div>
    ${logoHtml ? `<div style="margin-top: 10px;">${logoHtml}</div>` : ''}
  </div>
  <div class="accent-line"></div>
  <div class="content">
    <div class="info-row">
      <div class="info-col">
        <p>Invoice Number: ${doc.document_number}</p>
        <p>Date: ${doc.issue_date}</p>
      </div>
      <div></div>
    </div>
    <div class="info-row">
      <div class="info-col">
        <h4>Bill To:</h4>
        <p>${doc.client_name}</p>
        ${doc.client_address ? `<p>${doc.client_address}</p>` : ''}
        ${doc.client_email ? `<p>${doc.client_email}</p>` : ''}
      </div>
      <div class="info-col">
        <h4>Your Company Name:</h4>
        <p>${user?.business_name || 'Your Business'}</p>
        ${user?.business_address ? `<p>${user.business_address}</p>` : ''}
        ${user?.business_email ? `<p>${user.business_email}</p>` : ''}
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Item Description</th>
          <th style="text-align: center;">Quantity</th>
          <th style="text-align: right;">Price</th>
          <th style="text-align: right;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${lineItemsHtml}
      </tbody>
    </table>

    <div class="totals">
      <div class="total-row tax"><span>Tax (${doc.tax_rate}%)</span><span>$${doc.tax_amount.toFixed(2)}</span></div>
      <div class="total-row final"><span>Total</span><span>$ ${doc.total.toFixed(2)}</span></div>
    </div>

    <div class="payment-info">
      <h4>Payment Method:</h4>
      ${paymentMethods.length > 0 ? paymentMethods.join('') : '<p>Contact for payment details</p>'}
    </div>
  </div>
  <div class="footer">T H A N K  Y O U</div>
  <div class="footer-contact">
    ${user?.business_phone || '+123-456-7890'} | ${user?.business_address || '123 Anywhere St., Any City'}
  </div>
  <div class="accent-line"></div>
</body>
</html>
`;

// Template 7: Bold - High contrast red accent
const generateBoldTemplate = (doc: DocumentCreate, user: any, style: any, logoHtml: string, lineItemsHtml: string, paymentMethods: string[]) => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    @page { margin: 20px; }
    body { font-family: ${style.fontFamily}; margin: 0; padding: 30px; color: ${style.textColor}; font-size: 14px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 40px; }
    .logo { max-width: 150px; }
    .title-section { text-align: right; }
    .title { font-size: 48px; font-weight: 900; color: ${style.primaryColor}; margin: 0; }
    .doc-number { font-size: 18px; color: #6B7280; }
    .red-bar { height: 6px; background: ${style.primaryColor}; margin: 20px 0; }
    .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin: 30px 0; }
    .info-block h3 { font-size: 12px; text-transform: uppercase; letter-spacing: 2px; color: ${style.primaryColor}; margin: 0 0 10px 0; }
    .info-block p { margin: 3px 0; }
    table { width: 100%; border-collapse: collapse; margin: 30px 0; }
    th { background: ${style.accentColor}; color: white; padding: 15px; text-align: left; text-transform: uppercase; font-size: 12px; letter-spacing: 1px; }
    td { padding: 15px; border-bottom: 2px solid #E5E7EB; }
    .totals { background: #F9FAFB; padding: 20px; width: 300px; margin-left: auto; }
    .total-row { display: flex; justify-content: space-between; padding: 10px 0; font-size: 15px; }
    .total-row.final { font-size: 24px; font-weight: 900; color: ${style.primaryColor}; border-top: 3px solid ${style.primaryColor}; margin-top: 10px; padding-top: 15px; }
    .footer { margin-top: 50px; text-align: center; }
    .footer-text { font-size: 24px; font-weight: 300; color: #9CA3AF; letter-spacing: 4px; }
  </style>
</head>
<body>
  <div class="header">
    <div class="logo">${logoHtml || `<div style="font-size: 24px; font-weight: 900; color: ${style.primaryColor};">${user?.business_name || 'COMPANY'}</div>`}</div>
    <div class="title-section">
      <h1 class="title">${doc.document_type.toUpperCase()}</h1>
      <p class="doc-number">#${doc.document_number}</p>
    </div>
  </div>
  <div class="red-bar"></div>
  
  <div class="info-grid">
    <div class="info-block">
      <h3>From</h3>
      <p><strong>${user?.business_name || 'Your Business'}</strong></p>
      ${user?.business_address ? `<p>${user.business_address}</p>` : ''}
      ${user?.business_email ? `<p>${user.business_email}</p>` : ''}
      ${user?.business_phone ? `<p>${user.business_phone}</p>` : ''}
    </div>
    <div class="info-block">
      <h3>Bill To</h3>
      <p><strong>${doc.client_name}</strong></p>
      ${doc.client_company ? `<p>${doc.client_company}</p>` : ''}
      ${doc.client_address ? `<p>${doc.client_address}</p>` : ''}
      ${doc.client_email ? `<p>${doc.client_email}</p>` : ''}
    </div>
  </div>

  <p><strong>Date:</strong> ${doc.issue_date} ${doc.due_date ? `| <strong>Due:</strong> ${doc.due_date}` : ''}</p>

  <table>
    <thead>
      <tr>
        <th>Description</th>
        <th style="text-align: center;">Qty</th>
        <th style="text-align: right;">Rate</th>
        <th style="text-align: right;">Amount</th>
      </tr>
    </thead>
    <tbody>
      ${lineItemsHtml}
    </tbody>
  </table>

  <div class="totals">
    <div class="total-row"><span>Subtotal</span><span>$${doc.subtotal.toFixed(2)}</span></div>
    <div class="total-row"><span>Tax (${doc.tax_rate}%)</span><span>$${doc.tax_amount.toFixed(2)}</span></div>
    <div class="total-row final"><span>TOTAL</span><span>$${doc.total.toFixed(2)}</span></div>
  </div>

  ${paymentMethods.length > 0 || doc.payment_instructions ? `
    <div style="margin-top: 30px;">
      <h3 style="font-size: 12px; text-transform: uppercase; letter-spacing: 2px; color: ${style.primaryColor};">Payment Information</h3>
      ${paymentMethods.join('')}
      ${doc.payment_instructions ? `<p>${doc.payment_instructions}</p>` : ''}
    </div>
  ` : ''}

  <div class="footer">
    <p class="footer-text">THANK YOU FOR YOUR BUSINESS</p>
  </div>
</body>
</html>
`;

// Template 8: Contractor - Brown/terracotta for trades
const generateContractorTemplate = (doc: DocumentCreate, user: any, style: any, logoHtml: string, lineItemsHtml: string, paymentMethods: string[]) => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    @page { margin: 20px; }
    body { font-family: ${style.fontFamily}; margin: 0; padding: 30px; color: ${style.textColor}; font-size: 14px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 20px; }
    .title { font-size: 36px; font-weight: 900; color: ${style.textColor}; margin: 0; }
    .logo-area { text-align: right; }
    .logo-area img { max-width: 150px; max-height: 80px; }
    .info-row { display: flex; justify-content: space-between; margin: 20px 0; font-size: 13px; }
    .info-col span.label { color: ${style.primaryColor}; font-weight: bold; }
    .info-col p { margin: 2px 0; }
    .doc-details { text-align: right; }
    table { width: 100%; border-collapse: collapse; margin: 20px 0; }
    th { background: ${style.primaryColor}; color: white; padding: 10px 12px; text-align: left; font-size: 12px; }
    td { padding: 10px 12px; border-bottom: 1px solid #E5E7EB; font-size: 13px; }
    .totals-section { display: flex; justify-content: space-between; margin-top: 20px; }
    .payment-box { max-width: 45%; font-size: 12px; }
    .payment-box h4 { margin: 0 0 8px 0; }
    .amounts { width: 250px; }
    .amount-row { display: flex; justify-content: space-between; padding: 6px 0; font-size: 13px; }
    .amount-row.subtotal { font-weight: bold; }
    .total-bar { background: #333; color: white; padding: 12px 15px; display: flex; justify-content: space-between; margin-top: 10px; font-size: 16px; font-weight: bold; }
  </style>
</head>
<body>
  <div class="header">
    <h1 class="title">${doc.document_type.toUpperCase()}</h1>
    <div class="logo-area">
      ${logoHtml || ''}
    </div>
  </div>

  <div class="info-row">
    <div class="info-col">
      <span class="label">${doc.document_type.toUpperCase()} FROM:</span>
      <p><strong>${user?.business_name || 'Your Business'}</strong></p>
      ${user?.business_address ? `<p>${user.business_address}</p>` : ''}
    </div>
    <div class="info-col">
      <span class="label">FOR:</span>
      <p><strong>${doc.client_name}</strong></p>
      ${doc.client_company ? `<p>${doc.client_company}</p>` : ''}
    </div>
    <div class="doc-details">
      <p>Number: ${doc.document_number}</p>
      <p>Date: ${doc.issue_date}</p>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width: 50%;">Description</th>
        <th style="text-align: right;">TAX</th>
        <th style="text-align: right;">Amount</th>
      </tr>
    </thead>
    <tbody>
      ${doc.line_items.map(item => `
        <tr>
          <td>${item.description}</td>
          <td style="text-align: right;">-</td>
          <td style="text-align: right;">$${item.total.toFixed(2)}</td>
        </tr>
      `).join('')}
    </tbody>
  </table>

  <div class="totals-section">
    <div class="payment-box">
      <h4>Payment instructions</h4>
      ${paymentMethods.length > 0 ? paymentMethods.join('') : `<p>${doc.payment_instructions || 'Contact for payment details'}</p>`}
    </div>
    <div class="amounts">
      <div class="amount-row subtotal"><span>SUBTOTAL:</span><span>$${doc.subtotal.toFixed(2)}</span></div>
      <div class="amount-row"><span>TAX:</span><span>$${doc.tax_amount.toFixed(2)}</span></div>
      <div class="total-bar"><span>TOTAL</span><span>$${doc.total.toFixed(2)}</span></div>
    </div>
  </div>
</body>
</html>
`;

// Template 9: Executive - Dark premium theme
const generateExecutiveTemplate = (doc: DocumentCreate, user: any, style: any, logoHtml: string, lineItemsHtml: string, paymentMethods: string[]) => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    @page { margin: 0; }
    body { font-family: ${style.fontFamily}; margin: 0; padding: 0; color: #E5E7EB; font-size: 14px; background: ${style.primaryColor}; }
    .container { background: white; margin: 30px; color: ${style.textColor}; min-height: calc(100vh - 60px); }
    .header { background: ${style.primaryColor}; padding: 30px 40px; display: flex; justify-content: space-between; align-items: center; }
    .header-left { color: white; }
    .company-name { font-size: 24px; font-weight: bold; margin-bottom: 5px; }
    .company-details { font-size: 12px; opacity: 0.8; }
    .doc-badge { background: ${style.accentColor}; color: white; padding: 20px 30px; text-align: center; }
    .doc-type { font-size: 12px; text-transform: uppercase; letter-spacing: 2px; }
    .doc-number { font-size: 20px; font-weight: bold; margin-top: 5px; }
    .content { padding: 40px; }
    .info-section { display: flex; justify-content: space-between; margin-bottom: 30px; }
    .info-box { }
    .info-label { font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #9CA3AF; margin-bottom: 8px; }
    table { width: 100%; border-collapse: collapse; margin: 20px 0; }
    th { background: ${style.primaryColor}; color: white; padding: 15px; text-align: left; }
    td { padding: 15px; border-bottom: 1px solid #E5E7EB; }
    .totals-area { display: flex; justify-content: flex-end; }
    .totals-box { width: 300px; background: #F9FAFB; padding: 20px; }
    .total-row { display: flex; justify-content: space-between; padding: 8px 0; }
    .total-row.final { background: ${style.primaryColor}; color: white; margin: 10px -20px -20px; padding: 15px 20px; font-weight: bold; font-size: 18px; }
    .footer { background: ${style.accentColor}; color: white; padding: 20px 40px; display: flex; justify-content: center; gap: 40px; font-size: 13px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="header-left">
        ${logoHtml ? `<div style="margin-bottom: 10px; filter: brightness(0) invert(1);">${logoHtml}</div>` : ''}
        <div class="company-name">${user?.business_name || 'Your Business'}</div>
        <div class="company-details">
          ${user?.business_address || ''}<br/>
          ${user?.business_phone || ''} | ${user?.business_email || ''}
        </div>
      </div>
      <div class="doc-badge">
        <div class="doc-type">${doc.document_type}</div>
        <div class="doc-number">#${doc.document_number}</div>
      </div>
    </div>

    <div class="content">
      <div class="info-section">
        <div class="info-box">
          <div class="info-label">Bill To</div>
          <p><strong>${doc.client_name}</strong></p>
          ${doc.client_company ? `<p>${doc.client_company}</p>` : ''}
          ${doc.client_address ? `<p>${doc.client_address}</p>` : ''}
          ${doc.client_email ? `<p>${doc.client_email}</p>` : ''}
        </div>
        <div class="info-box" style="text-align: right;">
          <div class="info-label">Document Details</div>
          <p><strong>Date:</strong> ${doc.issue_date}</p>
          ${doc.due_date ? `<p><strong>Due:</strong> ${doc.due_date}</p>` : ''}
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Description</th>
            <th style="text-align: center;">Qty</th>
            <th style="text-align: right;">Rate</th>
            <th style="text-align: right;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${lineItemsHtml}
        </tbody>
      </table>

      <div class="totals-area">
        <div class="totals-box">
          <div class="total-row"><span>Subtotal</span><span>$${doc.subtotal.toFixed(2)}</span></div>
          <div class="total-row"><span>Tax (${doc.tax_rate}%)</span><span>$${doc.tax_amount.toFixed(2)}</span></div>
          <div class="total-row final"><span>Total Due</span><span>$${doc.total.toFixed(2)}</span></div>
        </div>
      </div>

      ${paymentMethods.length > 0 ? `
        <div style="margin-top: 30px;">
          <div class="info-label">Payment Methods</div>
          ${paymentMethods.join('')}
        </div>
      ` : ''}
    </div>

    <div class="footer">
      <span>📞 ${user?.business_phone || 'Contact us'}</span>
      <span>✉️ ${user?.business_email || 'email@example.com'}</span>
      <span>📍 ${user?.business_address || 'Your Address'}</span>
    </div>
  </div>
</body>
</html>
`;

// Template 10: Creative - Colorful gradient style
const generateCreativeTemplate = (doc: DocumentCreate, user: any, style: any, logoHtml: string, lineItemsHtml: string, paymentMethods: string[]) => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    @page { margin: 20px; }
    body { font-family: ${style.fontFamily}; margin: 0; padding: 30px; color: ${style.textColor}; font-size: 14px; }
    .header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 40px; }
    .brand { display: flex; align-items: center; gap: 15px; }
    .brand-circle { width: 60px; height: 60px; background: linear-gradient(135deg, ${style.primaryColor}, ${style.accentColor}); border-radius: 50%; display: flex; align-items: center; justify-content: center; }
    .brand-circle img { max-width: 40px; max-height: 40px; border-radius: 50%; }
    .brand-name { font-size: 20px; font-weight: bold; }
    .doc-info { text-align: right; }
    .doc-type { font-size: 32px; font-weight: 900; background: linear-gradient(135deg, ${style.primaryColor}, ${style.accentColor}); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; }
    .gradient-line { height: 4px; background: linear-gradient(90deg, ${style.primaryColor}, ${style.accentColor}); border-radius: 2px; margin: 20px 0; }
    .info-cards { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin: 30px 0; }
    .info-card { background: linear-gradient(135deg, #F9FAFB, #EEF2FF); padding: 20px; border-radius: 12px; border-left: 4px solid ${style.primaryColor}; }
    .info-card h4 { margin: 0 0 10px 0; color: ${style.primaryColor}; font-size: 12px; text-transform: uppercase; letter-spacing: 1px; }
    table { width: 100%; border-collapse: separate; border-spacing: 0 8px; margin: 20px 0; }
    th { background: linear-gradient(135deg, ${style.primaryColor}, ${style.accentColor}); color: white; padding: 15px; text-align: left; }
    th:first-child { border-radius: 8px 0 0 8px; }
    th:last-child { border-radius: 0 8px 8px 0; }
    td { padding: 15px; background: #F9FAFB; }
    tr td:first-child { border-radius: 8px 0 0 8px; }
    tr td:last-child { border-radius: 0 8px 8px 0; }
    .totals { background: linear-gradient(135deg, #F9FAFB, #FDF4FF); padding: 25px; border-radius: 12px; width: 300px; margin-left: auto; }
    .total-row { display: flex; justify-content: space-between; padding: 10px 0; }
    .total-row.final { font-size: 22px; font-weight: bold; color: ${style.primaryColor}; border-top: 2px dashed ${style.accentColor}; margin-top: 10px; padding-top: 15px; }
    .footer { text-align: center; margin-top: 40px; padding: 20px; background: linear-gradient(135deg, ${style.primaryColor}10, ${style.accentColor}10); border-radius: 12px; }
    .footer-text { font-size: 18px; font-weight: 600; color: ${style.primaryColor}; }
  </style>
</head>
<body>
  <div class="header">
    <div class="brand">
      <div class="brand-circle">
        ${logoHtml ? logoHtml : '✨'}
      </div>
      <div class="brand-name">${user?.business_name || 'Your Business'}</div>
    </div>
    <div class="doc-info">
      <div class="doc-type">${doc.document_type.toUpperCase()}</div>
      <p style="margin: 5px 0; color: #6B7280;">#${doc.document_number} | ${doc.issue_date}</p>
    </div>
  </div>

  <div class="gradient-line"></div>

  <div class="info-cards">
    <div class="info-card">
      <h4>From</h4>
      <p><strong>${user?.business_name || 'Your Business'}</strong></p>
      ${user?.business_address ? `<p>${user.business_address}</p>` : ''}
      ${user?.business_email ? `<p>${user.business_email}</p>` : ''}
    </div>
    <div class="info-card">
      <h4>Bill To</h4>
      <p><strong>${doc.client_name}</strong></p>
      ${doc.client_company ? `<p>${doc.client_company}</p>` : ''}
      ${doc.client_email ? `<p>${doc.client_email}</p>` : ''}
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Service / Item</th>
        <th style="text-align: center;">Qty</th>
        <th style="text-align: right;">Price</th>
        <th style="text-align: right;">Total</th>
      </tr>
    </thead>
    <tbody>
      ${lineItemsHtml}
    </tbody>
  </table>

  <div class="totals">
    <div class="total-row"><span>Subtotal</span><span>$${doc.subtotal.toFixed(2)}</span></div>
    <div class="total-row"><span>Tax (${doc.tax_rate}%)</span><span>$${doc.tax_amount.toFixed(2)}</span></div>
    <div class="total-row final"><span>Total</span><span>$${doc.total.toFixed(2)}</span></div>
  </div>

  ${paymentMethods.length > 0 ? `
    <div style="margin-top: 30px; padding: 20px; background: #F9FAFB; border-radius: 12px;">
      <h4 style="color: ${style.primaryColor}; margin: 0 0 10px 0;">💳 Payment Options</h4>
      ${paymentMethods.join('')}
    </div>
  ` : ''}

  <div class="footer">
    <p class="footer-text">Thank you for your business! 🎉</p>
    <p style="color: #6B7280; margin: 5px 0;">We appreciate your trust in us.</p>
  </div>
</body>
</html>
`;

// Main template selector function
const getTemplateHtml = (
  layout: LayoutType,
  doc: DocumentCreate,
  user: any,
  style: any,
  logoHtml: string,
  lineItemsHtml: string,
  paymentMethods: string[]
): string => {
  switch (layout) {
    case 'professional':
      return generateProfessionalTemplate(doc, user, style, logoHtml, lineItemsHtml, paymentMethods);
    case 'elegant':
      return generateElegantTemplate(doc, user, style, logoHtml, lineItemsHtml, paymentMethods);
    case 'corporate':
      return generateCorporateTemplate(doc, user, style, logoHtml, lineItemsHtml, paymentMethods);
    case 'bold':
      return generateBoldTemplate(doc, user, style, logoHtml, lineItemsHtml, paymentMethods);
    case 'contractor':
      return generateContractorTemplate(doc, user, style, logoHtml, lineItemsHtml, paymentMethods);
    case 'executive':
      return generateExecutiveTemplate(doc, user, style, logoHtml, lineItemsHtml, paymentMethods);
    case 'creative':
      return generateCreativeTemplate(doc, user, style, logoHtml, lineItemsHtml, paymentMethods);
    default:
      return ''; // Will be handled by the original templates
  }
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
  const [showLayoutPicker, setShowLayoutPicker] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [selectedLayout, setSelectedLayout] = useState<LayoutType>('classic');
  const [customLogo, setCustomLogo] = useState<string | undefined>(user?.business_logo);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [customColors, setCustomColors] = useState<CustomColors>(DEFAULT_COLORS['classic']);
  const [showPaywall, setShowPaywall] = useState(false);
  const [isSubscribing, setIsSubscribing] = useState(false);
  const { updateUser } = useAuthStore();
  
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
      line_items: [...prev.line_items, { description: '', details: [], quantity: 1, unit_price: 0, total: 0 }],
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

  // Add a detail bullet point to a line item
  const addItemDetail = (itemIndex: number) => {
    const newLineItems = [...document.line_items];
    const currentDetails = newLineItems[itemIndex].details || [];
    newLineItems[itemIndex].details = [...currentDetails, ''];
    setDocument(prev => ({ ...prev, line_items: newLineItems }));
  };

  // Update a detail bullet point
  const updateItemDetail = (itemIndex: number, detailIndex: number, value: string) => {
    const newLineItems = [...document.line_items];
    const details = [...(newLineItems[itemIndex].details || [])];
    details[detailIndex] = value;
    newLineItems[itemIndex].details = details;
    setDocument(prev => ({ ...prev, line_items: newLineItems }));
  };

  // Remove a detail bullet point
  const removeItemDetail = (itemIndex: number, detailIndex: number) => {
    const newLineItems = [...document.line_items];
    const details = [...(newLineItems[itemIndex].details || [])];
    details.splice(detailIndex, 1);
    newLineItems[itemIndex].details = details;
    setDocument(prev => ({ ...prev, line_items: newLineItems }));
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
        setShowPaywall(true);
      } else {
        Alert.alert('Error', `Failed to save ${document.document_type}`);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubscribe = async () => {
    setIsSubscribing(true);
    try {
      const success = await purchaseSubscription();
      if (success) {
        setShowPaywall(false);
        // Refresh user data to get updated is_pro status
        const updatedUser = await userApi.getMe();
        updateUser(updatedUser);
        Alert.alert('Welcome to Pro!', 'You now have unlimited invoices and estimates.');
      }
    } catch (e) {
      Alert.alert('Error', 'Subscription failed. Please try again.');
    } finally {
      setIsSubscribing(false);
    }
  };

  const handleGeneratePdf = async () => {
    try {
      const html = generatePdfHtml(document, user, selectedLayout, customLogo, customColors);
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

  // Export as PDF and save to device
  const handleExportPdf = async () => {
    setIsExporting(true);
    try {
      const html = generatePdfHtml(document, user, selectedLayout, customLogo, customColors);
      
      if (Platform.OS === 'web') {
        // For web, open print dialog which allows saving as PDF
        const printWindow = window.open('', '_blank');
        if (printWindow) {
          printWindow.document.write(html);
          printWindow.document.close();
          printWindow.focus();
          setTimeout(() => {
            printWindow.print();
          }, 500);
          Alert.alert('Info', 'Use your browser\'s "Save as PDF" option in the print dialog');
        } else {
          Alert.alert('Error', 'Please allow pop-ups to download PDF');
        }
        setShowExportModal(false);
      } else {
        // For mobile, use expo-print with proper dimensions
        const { uri } = await Print.printToFileAsync({ 
          html,
          width: 612,  // 8.5 inches at 72 DPI (letter size)
          height: 792  // 11 inches at 72 DPI
        });
        
        // Share directly from the temporary location (no copy needed)
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, {
            mimeType: 'application/pdf',
            dialogTitle: `Save ${document.document_type} ${document.document_number}`,
            UTI: 'com.adobe.pdf',
          });
        } else {
          Alert.alert('PDF Generated', 'PDF created but sharing is not available on this device');
        }
        setShowExportModal(false);
      }
    } catch (error: any) {
      console.error('Export PDF error:', error, error?.message);
      // Fallback for web
      if (Platform.OS === 'web') {
        try {
          const html = generatePdfHtml(document, user, selectedLayout, customLogo, customColors);
          const blob = new Blob([html], { type: 'text/html' });
          const url = URL.createObjectURL(blob);
          const a = window.document.createElement('a');
          a.href = url;
          a.download = `${document.document_type}_${document.document_number}.html`;
          a.click();
          URL.revokeObjectURL(url);
          Alert.alert('Info', 'Document downloaded as HTML. Open and print to PDF.');
          setShowExportModal(false);
        } catch (e) {
          Alert.alert('Error', 'Failed to export PDF. Try using the Preview option instead.');
        }
      } else {
        // Mobile fallback - try opening print preview instead
        try {
          const html = generatePdfHtml(document, user, selectedLayout, customLogo, customColors);
          await Print.printAsync({ html });
          setShowExportModal(false);
        } catch (printError) {
          Alert.alert(
            'Export Issue', 
            'PDF export may have limited functionality in Expo Go. For full PDF support, please use the "Preview PDF" option from the menu, or test on a production build.',
            [{ text: 'OK' }]
          );
        }
      }
    } finally {
      setIsExporting(false);
    }
  };

  // Export as Image and save to gallery
  const handleExportImage = async () => {
    setIsExporting(true);
    try {
      if (Platform.OS === 'web') {
        // For web, offer to download as HTML or use screenshot
        const html = generatePdfHtml(document, user, selectedLayout, customLogo, customColors);
        const printWindow = window.open('', '_blank');
        if (printWindow) {
          printWindow.document.write(html);
          printWindow.document.close();
          Alert.alert('Info', 'Document opened in new tab. Use your browser to screenshot or save.');
        } else {
          Alert.alert('Error', 'Please allow pop-ups to view document');
        }
        setShowExportModal(false);
      } else {
        // Request media library permissions
        const { status } = await MediaLibrary.requestPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permission Required', 'Please grant permission to save images to your gallery');
          setIsExporting(false);
          return;
        }

        const html = generatePdfHtml(document, user, selectedLayout, customLogo, customColors);
        
        const { uri } = await Print.printToFileAsync({ 
          html,
          width: 612,
          height: 792,
        });
        
        // Save to media library
        const asset = await MediaLibrary.createAssetAsync(uri);
        await MediaLibrary.createAlbumAsync('Invoice Buddy', asset, false);
        
        Alert.alert(
          'Success', 
          `${document.document_type} saved to your Photos in "Invoice Buddy" album`,
          [{ text: 'OK' }]
        );
        setShowExportModal(false);
      }
    } catch (error) {
      console.error('Export Image error:', error);
      Alert.alert('Error', 'Failed to export image. Please try the PDF option instead.');
    } finally {
      setIsExporting(false);
    }
  };

  // Send via Email
  const handleSendEmail = async () => {
    setIsExporting(true);
    try {
      if (Platform.OS === 'web') {
        // For web, create a mailto link
        const subject = encodeURIComponent(`${document.document_type === 'invoice' ? 'Invoice' : 'Estimate'} #${document.document_number} from ${user?.business_name || 'Invoice Buddy'}`);
        const body = encodeURIComponent(`
Dear ${document.client_name},

Please find your ${document.document_type === 'invoice' ? 'Invoice' : 'Estimate'} #${document.document_number}.

Document Details:
- Document Type: ${document.document_type === 'invoice' ? 'Invoice' : 'Estimate'}
- Document Number: ${document.document_number}
- Issue Date: ${document.issue_date}
${document.due_date ? `- Due Date: ${document.due_date}` : ''}
- Total Amount: $${document.total.toFixed(2)} CAD

${document.document_type === 'invoice' && user?.interac_email ? `Payment via Interac e-Transfer: ${user.interac_email}` : ''}
${document.document_type === 'invoice' && user?.paypal_email ? `Payment via PayPal: ${user.paypal_email}` : ''}

${document.notes ? `Notes: ${document.notes}` : ''}

Thank you for your business!

Best regards,
${user?.name || ''}
${user?.business_name || ''}
        `.trim());
        
        const recipient = document.client_email || '';
        const mailtoUrl = `mailto:${recipient}?subject=${subject}&body=${body}`;
        
        window.open(mailtoUrl, '_self');
        
        Alert.alert(
          'Email Opened', 
          'Your email client should open. Please attach the PDF manually after downloading it.',
          [
            { text: 'Download PDF First', onPress: handleExportPdf },
            { text: 'OK' }
          ]
        );
        setShowExportModal(false);
      } else {
        const isAvailable = await MailComposer.isAvailableAsync();
        if (!isAvailable) {
          Alert.alert('Email Not Available', 'Please set up an email account on your device to send emails.');
          setIsExporting(false);
          return;
        }

        // Generate PDF with proper dimensions
        const html = generatePdfHtml(document, user, selectedLayout, customLogo, customColors);
        const { uri } = await Print.printToFileAsync({ 
          html,
          width: 612,
          height: 792
        });
        
        const subject = `${document.document_type === 'invoice' ? 'Invoice' : 'Estimate'} #${document.document_number} from ${user?.business_name || 'Invoice Buddy'}`;
        
        const body = `
Dear ${document.client_name},

Please find attached ${document.document_type === 'invoice' ? 'Invoice' : 'Estimate'} #${document.document_number}.

Document Details:
- Document Type: ${document.document_type === 'invoice' ? 'Invoice' : 'Estimate'}
- Document Number: ${document.document_number}
- Issue Date: ${document.issue_date}
${document.due_date ? `- Due Date: ${document.due_date}` : ''}
- Total Amount: $${document.total.toFixed(2)} CAD

${document.document_type === 'invoice' && user?.interac_email ? `Payment via Interac e-Transfer: ${user.interac_email}` : ''}
${document.document_type === 'invoice' && user?.paypal_email ? `Payment via PayPal: ${user.paypal_email}` : ''}

${document.notes ? `Notes: ${document.notes}` : ''}

Thank you for your business!

Best regards,
${user?.name || ''}
${user?.business_name || ''}
${user?.business_phone ? `Phone: ${user.business_phone}` : ''}
${user?.business_email ? `Email: ${user.business_email}` : ''}
        `.trim();

        await MailComposer.composeAsync({
          recipients: document.client_email ? [document.client_email] : [],
          subject,
          body,
          attachments: [uri],
          isHtml: false,
        });
        
        setShowExportModal(false);
      }
    } catch (error: any) {
      console.error('Send Email error:', error, error?.message);
      // Fallback - try without attachment
      Alert.alert(
        'Email Issue',
        'Could not attach PDF. Would you like to open email without attachment?',
        [
          { text: 'Cancel', style: 'cancel' },
          { 
            text: 'Open Email', 
            onPress: async () => {
              try {
                const subject = `${document.document_type === 'invoice' ? 'Invoice' : 'Estimate'} #${document.document_number} from ${user?.business_name || 'Invoice Buddy'}`;
                const body = `Dear ${document.client_name},\n\nPlease find Invoice #${document.document_number} for $${document.total.toFixed(2)} CAD.\n\nThank you!`;
                
                await MailComposer.composeAsync({
                  recipients: document.client_email ? [document.client_email] : [],
                  subject,
                  body,
                  isHtml: false,
                });
                setShowExportModal(false);
              } catch (e) {
                Alert.alert('Error', 'Could not open email composer.');
              }
            }
          }
        ]
      );
    } finally {
      setIsExporting(false);
    }
  };

  // Quick share (opens native share sheet)
  const handleQuickShare = async () => {
    setIsExporting(true);
    try {
      if (Platform.OS === 'web') {
        // For web, try Web Share API first
        if (navigator.share) {
          try {
            await navigator.share({
              title: `${document.document_type} ${document.document_number}`,
              text: `${document.document_type === 'invoice' ? 'Invoice' : 'Estimate'} #${document.document_number} - $${document.total.toFixed(2)} CAD`,
            });
            setShowExportModal(false);
          } catch (shareError) {
            // User cancelled or share failed, fallback to download
            handleExportPdf();
          }
        } else {
          // Web Share API not available, fallback to download
          handleExportPdf();
        }
      } else {
        const html = generatePdfHtml(document, user, selectedLayout, customLogo, customColors);
        const { uri } = await Print.printToFileAsync({ 
          html,
          width: 612,
          height: 792
        });
        
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, {
            mimeType: 'application/pdf',
            dialogTitle: `Share ${document.document_type} ${document.document_number}`,
          });
        } else {
          Alert.alert('Sharing Not Available', 'Sharing is not available on this device');
        }
        setShowExportModal(false);
      }
    } catch (error: any) {
      console.error('Quick share error:', error, error?.message);
      // Fallback - try print preview
      try {
        const html = generatePdfHtml(document, user, selectedLayout, customLogo, customColors);
        await Print.printAsync({ html });
        setShowExportModal(false);
      } catch (printError) {
        Alert.alert(
          'Share Issue',
          'Could not share document. Please try using "Preview PDF" from the menu instead.'
        );
      }
    } finally {
      setIsExporting(false);
    }
  };

  const [showPreviewModal, setShowPreviewModal] = useState(false);
  
  const handlePreview = async () => {
    setShowPreviewModal(true);
  };

  const handlePickLogo = async () => {
    // Allow free-form cropping - no forced aspect ratio
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.7,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      setCustomLogo(result.assets[0].base64);
      // Also save to user profile
      try {
        await userApi.update({ business_logo: result.assets[0].base64 });
        updateUser({ business_logo: result.assets[0].base64 });
      } catch (error) {
        console.error('Failed to save logo:', error);
      }
    }
  };

  const handleRemoveLogo = () => {
    setCustomLogo(undefined);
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
                  { text: 'Export / Share', onPress: () => setShowExportModal(true) },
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
          {/* Document Type Toggle - Invoice or Estimate only */}
          <View style={styles.typeToggle}>
            {(['invoice', 'estimate'] as DocumentType[]).map((type) => (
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

          {/* Customization Section - Logo & Layout */}
          <View style={styles.customizationSection}>
            {/* Logo Upload */}
            <View style={styles.logoSection}>
              <Text style={styles.sectionTitle}>Business Logo</Text>
              <TouchableOpacity 
                style={styles.logoContainer}
                onPress={handlePickLogo}
              >
                {customLogo ? (
                  <View style={styles.logoPreview}>
                    <Image 
                      source={{ uri: `data:image/png;base64,${customLogo}` }} 
                      style={styles.logoImage}
                      resizeMode="contain"
                    />
                    <TouchableOpacity 
                      style={styles.removeLogoBtn}
                      onPress={handleRemoveLogo}
                    >
                      <Ionicons name="close-circle" size={22} color={COLORS.error} />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.uploadPrompt}>
                    <Ionicons name="image-outline" size={32} color={COLORS.primary} />
                    <Text style={styles.uploadText}>Tap to upload logo</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Quick Preview Button */}
          <TouchableOpacity 
            style={styles.previewButton}
            onPress={handlePreview}
          >
            <Ionicons name="eye-outline" size={20} color={COLORS.primary} />
            <Text style={styles.previewButtonText}>Preview & Customize</Text>
          </TouchableOpacity>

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
                
                {/* Item Details (Bullet Points) */}
                <View style={styles.itemDetailsSection}>
                  <View style={styles.itemDetailsHeader}>
                    <Ionicons name="list-outline" size={16} color={COLORS.textSecondary} />
                    <Text style={styles.itemDetailsLabel}>Details (optional)</Text>
                  </View>
                  {(item.details || []).map((detail, detailIndex) => (
                    <View key={detailIndex} style={styles.detailRow}>
                      <Text style={styles.bulletPoint}>•</Text>
                      <TextInput
                        style={styles.detailInput}
                        placeholder="Add detail..."
                        placeholderTextColor={COLORS.textSecondary}
                        value={detail}
                        onChangeText={(text) => updateItemDetail(index, detailIndex, text)}
                      />
                      <TouchableOpacity 
                        onPress={() => removeItemDetail(index, detailIndex)}
                        style={styles.removeDetailBtn}
                      >
                        <Ionicons name="close-circle" size={18} color={COLORS.textSecondary} />
                      </TouchableOpacity>
                    </View>
                  ))}
                  <TouchableOpacity 
                    style={styles.addDetailBtn} 
                    onPress={() => addItemDetail(index)}
                  >
                    <Ionicons name="add" size={16} color={COLORS.primary} />
                    <Text style={styles.addDetailText}>Add bullet point</Text>
                  </TouchableOpacity>
                </View>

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
            style={styles.exportButton}
            onPress={() => setShowExportModal(true)}
          >
            <Ionicons name="share-outline" size={20} color={COLORS.primary} />
          </TouchableOpacity>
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

        {/* Export Options Modal */}
        <Modal
          visible={showExportModal}
          animationType="slide"
          transparent={true}
          onRequestClose={() => setShowExportModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.exportModalContainer}>
              <View style={styles.exportModalHeader}>
                <Text style={styles.exportModalTitle}>Export {document.document_type === 'invoice' ? 'Invoice' : 'Estimate'}</Text>
                <TouchableOpacity onPress={() => setShowExportModal(false)}>
                  <Ionicons name="close" size={24} color={COLORS.text} />
                </TouchableOpacity>
              </View>
              
              <Text style={styles.exportModalSubtitle}>
                {document.document_number} • ${document.total.toFixed(2)} CAD
              </Text>

              <View style={styles.exportOptions}>
                {/* Download as PDF */}
                <TouchableOpacity 
                  style={styles.exportOption}
                  onPress={handleExportPdf}
                  disabled={isExporting}
                >
                  <View style={[styles.exportIconContainer, { backgroundColor: '#DC262620' }]}>
                    <Ionicons name="document-text" size={28} color="#DC2626" />
                  </View>
                  <View style={styles.exportOptionInfo}>
                    <Text style={styles.exportOptionTitle}>Download PDF</Text>
                    <Text style={styles.exportOptionDesc}>Save as PDF file to your device</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={COLORS.textSecondary} />
                </TouchableOpacity>

                {/* Download as Image */}
                <TouchableOpacity 
                  style={styles.exportOption}
                  onPress={handleExportImage}
                  disabled={isExporting}
                >
                  <View style={[styles.exportIconContainer, { backgroundColor: '#7C3AED20' }]}>
                    <Ionicons name="image" size={28} color="#7C3AED" />
                  </View>
                  <View style={styles.exportOptionInfo}>
                    <Text style={styles.exportOptionTitle}>Save as Image</Text>
                    <Text style={styles.exportOptionDesc}>Save to your photo gallery</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={COLORS.textSecondary} />
                </TouchableOpacity>

                {/* Send via Email */}
                <TouchableOpacity 
                  style={styles.exportOption}
                  onPress={handleSendEmail}
                  disabled={isExporting}
                >
                  <View style={[styles.exportIconContainer, { backgroundColor: '#2563EB20' }]}>
                    <Ionicons name="mail" size={28} color="#2563EB" />
                  </View>
                  <View style={styles.exportOptionInfo}>
                    <Text style={styles.exportOptionTitle}>Send via Email</Text>
                    <Text style={styles.exportOptionDesc}>
                      {document.client_email ? `To: ${document.client_email}` : 'Compose email with attachment'}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={COLORS.textSecondary} />
                </TouchableOpacity>

                {/* Quick Share */}
                <TouchableOpacity 
                  style={styles.exportOption}
                  onPress={handleQuickShare}
                  disabled={isExporting}
                >
                  <View style={[styles.exportIconContainer, { backgroundColor: '#10B98120' }]}>
                    <Ionicons name="share-social" size={28} color="#10B981" />
                  </View>
                  <View style={styles.exportOptionInfo}>
                    <Text style={styles.exportOptionTitle}>Quick Share</Text>
                    <Text style={styles.exportOptionDesc}>Share via any app (WhatsApp, etc.)</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={COLORS.textSecondary} />
                </TouchableOpacity>
              </View>

              {isExporting && (
                <View style={styles.exportingOverlay}>
                  <LoadingSpinner message="Preparing document..." />
                </View>
              )}
            </View>
          </View>
        </Modal>

        {/* Preview & Customize Modal */}
        <Modal
          visible={showPreviewModal}
          animationType="slide"
          presentationStyle="fullScreen"
          onRequestClose={() => setShowPreviewModal(false)}
        >
          <SafeAreaView style={styles.previewModalContainer}>
            {/* Preview Header */}
            <View style={styles.previewModalHeader}>
              <TouchableOpacity onPress={() => setShowPreviewModal(false)}>
                <Ionicons name="arrow-back" size={24} color={COLORS.text} />
              </TouchableOpacity>
              <Text style={styles.previewModalTitle}>Preview & Customize</Text>
              <TouchableOpacity onPress={() => {
                setShowPreviewModal(false);
                setShowExportModal(true);
              }}>
                <Ionicons name="share-outline" size={24} color={COLORS.primary} />
              </TouchableOpacity>
            </View>

            {/* Preview Card */}
            <View style={styles.previewCardContainer}>
              <View style={[styles.previewCard, { borderTopColor: customColors.primaryColor }]}>
                <View style={[styles.previewCardHeader, { backgroundColor: customColors.primaryColor }]}>
                  <Text style={styles.previewCardTitle}>{document.document_type.toUpperCase()}</Text>
                  {customLogo && (
                    <Image 
                      source={{ uri: `data:image/png;base64,${customLogo}` }}
                      style={styles.previewCardLogo}
                      resizeMode="contain"
                    />
                  )}
                </View>
                <View style={styles.previewCardBody}>
                  <Text style={styles.previewCardClient}>{document.client_name || 'Client Name'}</Text>
                  <Text style={styles.previewCardNumber}>#{document.document_number}</Text>
                  <ScrollView style={styles.previewCardItems} showsVerticalScrollIndicator={false}>
                    {document.line_items.slice(0, 3).map((item, idx) => (
                      <View key={idx} style={styles.previewCardItemContainer}>
                        <View style={styles.previewCardItemRow}>
                          <Text style={styles.previewCardItemText} numberOfLines={2}>{item.description}</Text>
                          <Text style={styles.previewCardItemAmount}>${item.total.toFixed(2)}</Text>
                        </View>
                        {item.details && item.details.length > 0 && (
                          <View style={styles.previewCardItemDetails}>
                            {item.details.filter(d => d.trim()).slice(0, 3).map((detail, detailIdx) => (
                              <View key={detailIdx} style={styles.previewCardDetailRow}>
                                <Text style={styles.previewCardBullet}>•</Text>
                                <Text style={styles.previewCardDetailText} numberOfLines={1}>{detail}</Text>
                              </View>
                            ))}
                            {item.details.filter(d => d.trim()).length > 3 && (
                              <Text style={styles.previewCardMoreDetails}>+{item.details.filter(d => d.trim()).length - 3} more</Text>
                            )}
                          </View>
                        )}
                      </View>
                    ))}
                    {document.line_items.length > 3 && (
                      <Text style={styles.previewCardMoreItems}>+{document.line_items.length - 3} more items</Text>
                    )}
                  </ScrollView>
                  <View style={[styles.previewCardTotalBar, { backgroundColor: customColors.primaryColor }]}>
                    <Text style={styles.previewCardTotalLabel}>TOTAL</Text>
                    <Text style={styles.previewCardTotalAmount}>${document.total.toFixed(2)}</Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Template Selector */}
            <View style={styles.templateSection}>
              <Text style={styles.templateSectionTitle}>Select Template</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.templateScrollContent}>
                {LAYOUTS.map((layout, index) => (
                  <TouchableOpacity
                    key={layout.id}
                    style={[
                      styles.templateItem,
                      selectedLayout === layout.id && styles.templateItemSelected
                    ]}
                    onPress={() => {
                      setSelectedLayout(layout.id);
                      setCustomColors(DEFAULT_COLORS[layout.id]);
                    }}
                  >
                    <View style={[styles.templateItemPreview, { borderColor: selectedLayout === layout.id ? DEFAULT_COLORS[layout.id].primaryColor : '#E5E7EB' }]}>
                      <View style={[styles.templateItemHeader, { backgroundColor: DEFAULT_COLORS[layout.id].primaryColor }]} />
                      <View style={styles.templateItemLines}>
                        <View style={[styles.templateItemLine, { backgroundColor: DEFAULT_COLORS[layout.id].primaryColor }]} />
                        <View style={styles.templateItemLineShort} />
                        <View style={styles.templateItemLineShort} />
                      </View>
                      <View style={styles.templateItemFooter}>
                        <Text style={styles.templateItemNumber}>{index + 1}</Text>
                      </View>
                    </View>
                    <Text style={[styles.templateItemName, selectedLayout === layout.id && styles.templateItemNameSelected]}>
                      {layout.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            {/* Bottom Tab Bar */}
            <View style={styles.previewTabBar}>
              <TouchableOpacity style={styles.previewTabItem}>
                <Ionicons name="document" size={22} color={COLORS.primary} />
                <Text style={[styles.previewTabLabel, { color: COLORS.primary }]}>Template</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.previewTabItem}
                onPress={handlePickLogo}
              >
                <Ionicons name="image-outline" size={22} color={COLORS.textSecondary} />
                <Text style={styles.previewTabLabel}>Logo</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.previewTabItem}
                onPress={() => Alert.alert('Coming Soon', 'Color customization will be available soon!')}
              >
                <Ionicons name="color-palette-outline" size={22} color={COLORS.textSecondary} />
                <Text style={styles.previewTabLabel}>Color</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.previewTabItem}>
                <Ionicons name="options-outline" size={22} color={COLORS.textSecondary} />
                <Text style={styles.previewTabLabel}>Options</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.previewTabItem}>
                <Ionicons name="information-circle-outline" size={22} color={COLORS.textSecondary} />
                <Text style={styles.previewTabLabel}>Info</Text>
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        </Modal>

        {/* Subscription Paywall */}
        <SubscriptionPaywall
          visible={showPaywall}
          onClose={() => setShowPaywall(false)}
          onSubscribe={handleSubscribe}
          isProcessing={isSubscribing}
        />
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
  itemDetailsSection: {
    marginTop: 8,
    marginBottom: 12,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  itemDetailsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  itemDetailsLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    gap: 8,
  },
  bulletPoint: {
    fontSize: 16,
    color: COLORS.primary,
    fontWeight: 'bold',
    width: 16,
  },
  detailInput: {
    flex: 1,
    backgroundColor: COLORS.background,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.text,
  },
  removeDetailBtn: {
    padding: 4,
  },
  addDetailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  addDetailText: {
    fontSize: 13,
    color: COLORS.primary,
    fontWeight: '500',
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
  // New styles for logo and layout
  customizationSection: {
    marginBottom: 20,
  },
  logoSection: {
    marginBottom: 16,
  },
  logoContainer: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  logoPreview: {
    position: 'relative',
    padding: 16,
    alignItems: 'center',
    minHeight: 100,
    justifyContent: 'center',
  },
  logoImage: {
    width: 180,
    height: 100,
    maxWidth: '100%',
  },
  removeLogoBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
  uploadPrompt: {
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  uploadText: {
    fontSize: 14,
    color: COLORS.primary,
  },
  layoutSection: {
    marginBottom: 8,
  },
  layoutSubtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 12,
  },
  layoutOptionsScroll: {
    paddingRight: 16,
    gap: 12,
  },
  layoutOptions: {
    flexDirection: 'row',
    gap: 12,
  },
  layoutOption: {
    width: 95,
    alignItems: 'center',
    padding: 10,
    borderRadius: 12,
    backgroundColor: COLORS.cardBg,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  layoutOptionSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary + '08',
  },
  layoutPreviewBox: {
    width: '100%',
    height: 50,
    backgroundColor: COLORS.background,
    borderRadius: 6,
    padding: 8,
    justifyContent: 'center',
    gap: 4,
    marginBottom: 6,
  },
  layoutPreviewBoxSelected: {
    backgroundColor: COLORS.primary + '10',
  },
  layoutLine: {
    height: 4,
    backgroundColor: COLORS.primary,
    borderRadius: 2,
    width: '100%',
  },
  layoutLineModern: {
    backgroundColor: '#2563EB',
  },
  layoutLineMinimal: {
    backgroundColor: '#374151',
    height: 2,
  },
  layoutLineShort: {
    width: '60%',
    height: 3,
    backgroundColor: COLORS.border,
  },
  layoutName: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 2,
  },
  layoutNameSelected: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  layoutDesc: {
    fontSize: 9,
    color: COLORS.textSecondary,
    opacity: 0.7,
    textAlign: 'center',
  },
  colorCustomizationSection: {
    backgroundColor: COLORS.background,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  colorSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  colorSectionSubtitle: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  resetColorsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: COLORS.primary + '10',
    borderRadius: 8,
  },
  resetColorsText: {
    fontSize: 13,
    color: COLORS.primary,
    fontWeight: '500',
  },
  previewButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary + '10',
    borderRadius: 12,
    paddingVertical: 14,
    marginBottom: 20,
    gap: 8,
  },
  previewButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.primary,
  },
  exportButton: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: COLORS.primary + '15',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  exportModalContainer: {
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 16,
    paddingBottom: 40,
    maxHeight: '70%',
  },
  exportModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  exportModalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  exportModalSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  exportOptions: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  exportOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBg,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
  },
  exportIconContainer: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  exportOptionInfo: {
    flex: 1,
  },
  exportOptionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 3,
  },
  exportOptionDesc: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  exportingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  // Preview Modal Styles
  previewModalContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  previewModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  previewModalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  previewCardContainer: {
    flex: 1,
    padding: 16,
    minHeight: '55%',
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
  previewCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  previewCardTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: 'white',
  },
  previewCardLogo: {
    width: 50,
    height: 30,
  },
  previewCardBody: {
    flex: 1,
    padding: 16,
  },
  previewCardClient: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 4,
  },
  previewCardNumber: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 16,
  },
  previewCardItems: {
    flex: 1,
    maxHeight: 220,
  },
  previewCardItemContainer: {
    marginBottom: 8,
  },
  previewCardItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  previewCardItemText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.text,
    marginRight: 8,
  },
  previewCardItemAmount: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.text,
  },
  previewCardItemDetails: {
    paddingLeft: 8,
    paddingTop: 4,
    paddingBottom: 4,
  },
  previewCardDetailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 2,
  },
  previewCardBullet: {
    fontSize: 12,
    color: COLORS.primary,
    marginRight: 6,
    fontWeight: 'bold',
  },
  previewCardDetailText: {
    flex: 1,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  previewCardMoreDetails: {
    fontSize: 10,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
    paddingLeft: 12,
  },
  previewCardMoreItems: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    paddingTop: 8,
  },
  previewCardTotalBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  previewCardTotalLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: 'white',
  },
  previewCardTotalAmount: {
    fontSize: 18,
    fontWeight: 'bold',
    color: 'white',
  },
  templateSection: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  templateSectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 12,
  },
  templateScrollContent: {
    gap: 12,
    paddingRight: 16,
  },
  templateItem: {
    width: 85,
    alignItems: 'center',
  },
  templateItemSelected: {},
  templateItemPreview: {
    width: 75,
    height: 95,
    backgroundColor: 'white',
    borderRadius: 6,
    borderWidth: 2,
    overflow: 'hidden',
    marginBottom: 6,
  },
  templateItemHeader: {
    height: 14,
  },
  templateItemLines: {
    flex: 1,
    padding: 6,
    gap: 3,
  },
  templateItemLine: {
    height: 3,
    borderRadius: 1,
  },
  templateItemLineShort: {
    width: '60%',
    height: 2,
    backgroundColor: '#E5E7EB',
  },
  templateItemFooter: {
    padding: 3,
    alignItems: 'center',
  },
  templateItemNumber: {
    fontSize: 8,
    color: COLORS.textSecondary,
  },
  templateItemName: {
    fontSize: 10,
    fontWeight: '500',
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  templateItemNameSelected: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  previewTabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.background,
    paddingBottom: Platform.OS === 'ios' ? 0 : 8,
  },
  previewTabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    gap: 4,
  },
  previewTabLabel: {
    fontSize: 10,
    color: COLORS.textSecondary,
  },
});
