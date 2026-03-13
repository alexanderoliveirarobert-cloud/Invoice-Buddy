import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Dimensions,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../utils/constants';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

const PRO_PRICE = 7.99;
const PRO_FEATURES = [
  'Unlimited invoices & estimates',
  'All 10 professional templates',
  'PDF, image & email export',
  'Profit calculator with saved reports',
  'Priority support',
];

interface SubscriptionPaywallProps {
  visible: boolean;
  onClose: () => void;
  onSubscribe: () => void;
  isProcessing?: boolean;
}

export function SubscriptionPaywall({ visible, onClose, onSubscribe, isProcessing }: SubscriptionPaywallProps) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container} data-testid="subscription-paywall">
          {/* Close button */}
          <TouchableOpacity style={styles.closeBtn} onPress={onClose} data-testid="paywall-close-btn">
            <Ionicons name="close" size={24} color={COLORS.textSecondary} />
          </TouchableOpacity>

          {/* Header */}
          <View style={styles.header}>
            <View style={styles.iconCircle}>
              <Ionicons name="diamond" size={32} color={COLORS.accent} />
            </View>
            <Text style={styles.title}>Upgrade to Pro</Text>
            <Text style={styles.subtitle}>
              You've reached the free limit of 5 documents. Unlock unlimited access.
            </Text>
          </View>

          {/* Features */}
          <View style={styles.features}>
            {PRO_FEATURES.map((feature, i) => (
              <View key={i} style={styles.featureRow}>
                <Ionicons name="checkmark-circle" size={22} color={COLORS.success} />
                <Text style={styles.featureText}>{feature}</Text>
              </View>
            ))}
          </View>

          {/* Price */}
          <View style={styles.priceSection}>
            <Text style={styles.price}>${PRO_PRICE.toFixed(2)}</Text>
            <Text style={styles.pricePeriod}> CAD / month</Text>
          </View>
          <Text style={styles.priceNote}>Cancel anytime. Billed monthly through Google Play.</Text>

          {/* CTA */}
          <TouchableOpacity
            style={[styles.subscribeBtn, isProcessing && styles.subscribeBtnDisabled]}
            onPress={onSubscribe}
            disabled={isProcessing}
            data-testid="paywall-subscribe-btn"
          >
            {isProcessing ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.subscribeBtnText}>Subscribe Now</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity onPress={onClose} data-testid="paywall-maybe-later">
            <Text style={styles.laterText}>Maybe later</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  container: {
    height: SCREEN_HEIGHT * 0.55,
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: Platform.OS === 'ios' ? 40 : 24,
  },
  closeBtn: {
    alignSelf: 'flex-end',
    padding: 4,
  },
  header: {
    alignItems: 'center',
    marginBottom: 20,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.accent + '15',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 12,
  },
  features: {
    marginBottom: 20,
    gap: 12,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  featureText: {
    fontSize: 15,
    color: COLORS.text,
    fontWeight: '500',
  },
  priceSection: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    marginBottom: 4,
  },
  price: {
    fontSize: 36,
    fontWeight: '800',
    color: COLORS.primary,
  },
  pricePeriod: {
    fontSize: 16,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  priceNote: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 16,
  },
  subscribeBtn: {
    backgroundColor: COLORS.accent,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 12,
  },
  subscribeBtnDisabled: {
    opacity: 0.6,
  },
  subscribeBtnText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#fff',
  },
  laterText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    fontWeight: '500',
  },
});
