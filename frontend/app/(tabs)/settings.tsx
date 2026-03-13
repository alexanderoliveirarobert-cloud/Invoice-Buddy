import React, { useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  ScrollView,
  Alert,
  Switch,
  TextInput,
  Modal,
  Image
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, PROVINCE_TAX_RATES, PRO_PRICE, FREE_INVOICE_LIMIT } from '../../src/utils/constants';
import { useAuthStore } from '../../src/store/authStore';
import { userApi, subscriptionApi } from '../../src/utils/api';

export default function SettingsScreen() {
  const router = useRouter();
  const { user, updateUser, logout } = useAuthStore();
  const [showPaywall, setShowPaywall] = useState(false);
  const [showProvinceModal, setShowProvinceModal] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            await logout();
            router.replace('/login');
          },
        },
      ]
    );
  };

  const handleUpdateField = async (field: string, value: any) => {
    try {
      setIsUpdating(true);
      const updated = await userApi.update({ [field]: value });
      updateUser(updated);
    } catch (error) {
      Alert.alert('Error', 'Failed to update setting');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleUpgrade = async () => {
    try {
      // In a real app, this would open Google Play Billing
      // For now, we'll simulate the upgrade
      const result = await subscriptionApi.upgrade();
      if (result.is_pro) {
        updateUser({ is_pro: true });
        setShowPaywall(false);
        Alert.alert('Success', 'You are now an Invoice Buddy Pro subscriber!');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to upgrade. Please try again.');
    }
  };

  const renderSettingRow = (
    icon: string,
    label: string,
    value?: string,
    onPress?: () => void,
    rightElement?: React.ReactNode
  ) => (
    <TouchableOpacity
      style={styles.settingRow}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={onPress ? 0.7 : 1}
    >
      <View style={styles.settingLeft}>
        <View style={styles.settingIcon}>
          <Ionicons name={icon as any} size={22} color={COLORS.primary} />
        </View>
        <View>
          <Text style={styles.settingLabel}>{label}</Text>
          {value && <Text style={styles.settingValue}>{value}</Text>}
        </View>
      </View>
      {rightElement || (onPress && (
        <Ionicons name="chevron-forward" size={20} color={COLORS.textSecondary} />
      ))}
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Settings</Text>
        </View>

        {/* Profile Section */}
        <View style={styles.profileSection}>
          <View style={styles.profileAvatar}>
            {user?.picture ? (
              <Image source={{ uri: user.picture }} style={styles.avatarImage} />
            ) : (
              <Ionicons name="person" size={40} color={COLORS.primary} />
            )}
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{user?.name}</Text>
            <Text style={styles.profileEmail}>{user?.email}</Text>
          </View>
          {user?.is_pro && (
            <View style={styles.proBadge}>
              <Ionicons name="star" size={14} color="#fff" />
              <Text style={styles.proBadgeText}>PRO</Text>
            </View>
          )}
        </View>

        {/* Subscription Card */}
        {!user?.is_pro && (
          <TouchableOpacity
            style={styles.subscriptionCard}
            onPress={() => setShowPaywall(true)}
          >
            <View style={styles.subscriptionContent}>
              <Ionicons name="rocket" size={28} color={COLORS.accent} />
              <View style={styles.subscriptionInfo}>
                <Text style={styles.subscriptionTitle}>Upgrade to Pro</Text>
                <Text style={styles.subscriptionSubtitle}>
                  {FREE_INVOICE_LIMIT - (user?.invoice_count || 0)} free invoices remaining
                </Text>
              </View>
            </View>
            <View style={styles.subscriptionPrice}>
              <Text style={styles.priceText}>${PRO_PRICE}</Text>
              <Text style={styles.priceUnit}>/mo</Text>
            </View>
          </TouchableOpacity>
        )}

        {/* Business Profile */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Business Profile</Text>
          {renderSettingRow(
            'business-outline',
            'Business Name',
            user?.business_name || 'Not set',
            () => {
              Alert.prompt(
                'Business Name',
                'Enter your business name',
                (text) => text && handleUpdateField('business_name', text),
                'plain-text',
                user?.business_name || ''
              );
            }
          )}
          {renderSettingRow(
            'location-outline',
            'Address',
            user?.business_address || 'Not set',
            () => {
              Alert.prompt(
                'Business Address',
                'Enter your business address',
                (text) => text && handleUpdateField('business_address', text),
                'plain-text',
                user?.business_address || ''
              );
            }
          )}
          {renderSettingRow(
            'call-outline',
            'Phone',
            user?.business_phone || 'Not set',
            () => {
              Alert.prompt(
                'Phone Number',
                'Enter your phone number',
                (text) => text && handleUpdateField('business_phone', text),
                'plain-text',
                user?.business_phone || ''
              );
            }
          )}
          {renderSettingRow(
            'mail-outline',
            'Email',
            user?.business_email || user?.email || 'Not set',
            () => {
              Alert.prompt(
                'Business Email',
                'Enter your business email',
                (text) => text && handleUpdateField('business_email', text),
                'plain-text',
                user?.business_email || user?.email || ''
              );
            }
          )}
        </View>

        {/* Invoice Settings */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Invoice Settings</Text>
          {renderSettingRow(
            'location',
            'Province/Territory',
            PROVINCE_TAX_RATES[user?.province || 'ON']?.name || 'Ontario',
            () => setShowProvinceModal(true)
          )}
          {renderSettingRow(
            'calculator-outline',
            'Default Tax Rate',
            `${user?.default_tax_rate || 13}% (${user?.province === 'AB' || user?.province === 'YT' || user?.province === 'NT' || user?.province === 'NU' ? 'GST' : 'HST'})`
          )}
        </View>

        {/* Payment Methods */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Payment Methods (MOCKED)</Text>
          {renderSettingRow(
            'card-outline',
            'Stripe',
            user?.stripe_connected ? 'Connected' : 'Not connected',
            () => {
              Alert.alert(
                'Stripe Integration',
                'Stripe integration is mocked for this demo. In production, this would connect to your Stripe account.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: user?.stripe_connected ? 'Disconnect' : 'Connect',
                    onPress: () => handleUpdateField('stripe_connected', !user?.stripe_connected)
                  }
                ]
              );
            }
          )}
          {renderSettingRow(
            'logo-paypal',
            'PayPal',
            user?.paypal_email || 'Not set',
            () => {
              Alert.prompt(
                'PayPal Email',
                'Enter your PayPal email for payments',
                (text) => handleUpdateField('paypal_email', text || null),
                'plain-text',
                user?.paypal_email || ''
              );
            }
          )}
          {renderSettingRow(
            'swap-horizontal-outline',
            'Interac e-Transfer',
            user?.interac_email || 'Not set',
            () => {
              Alert.prompt(
                'Interac Email',
                'Enter your Interac e-Transfer email',
                (text) => handleUpdateField('interac_email', text || null),
                'plain-text',
                user?.interac_email || ''
              );
            }
          )}
        </View>

        {/* Account */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account</Text>
          {renderSettingRow(
            'document-text-outline',
            'Terms of Service',
            undefined,
            () => Alert.alert('Terms of Service', 'Terms of Service content would be shown here.')
          )}
          {renderSettingRow(
            'shield-checkmark-outline',
            'Privacy Policy',
            undefined,
            () => Alert.alert('Privacy Policy', 'Privacy Policy content would be shown here. Invoice Buddy is PIPEDA compliant.')
          )}
          {renderSettingRow(
            'log-out-outline',
            'Logout',
            undefined,
            handleLogout
          )}
        </View>

        <View style={styles.versionContainer}>
          <Text style={styles.versionText}>Invoice Buddy v1.0.0</Text>
          <Text style={styles.versionText}>Made for Canadian Tradespeople</Text>
        </View>
      </ScrollView>

      {/* Paywall Modal */}
      <Modal
        visible={showPaywall}
        animationType="slide"
        transparent={true}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.paywallContainer}>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setShowPaywall(false)}
            >
              <Ionicons name="close" size={24} color={COLORS.text} />
            </TouchableOpacity>

            <Ionicons name="rocket" size={64} color={COLORS.accent} />
            <Text style={styles.paywallTitle}>You've used your 5 free invoices!</Text>
            <Text style={styles.paywallSubtitle}>
              Upgrade to Invoice Buddy Pro to send unlimited invoices, estimates, and more.
            </Text>

            <View style={styles.priceContainer}>
              <Text style={styles.bigPrice}>${PRO_PRICE}</Text>
              <Text style={styles.priceLabel}>CAD / month</Text>
            </View>

            <View style={styles.featureList}>
              <View style={styles.featureItem}>
                <Ionicons name="checkmark-circle" size={20} color={COLORS.success} />
                <Text style={styles.featureText}>Unlimited invoices & estimates</Text>
              </View>
              <View style={styles.featureItem}>
                <Ionicons name="checkmark-circle" size={20} color={COLORS.success} />
                <Text style={styles.featureText}>Receipt scanner with OCR</Text>
              </View>
              <View style={styles.featureItem}>
                <Ionicons name="checkmark-circle" size={20} color={COLORS.success} />
                <Text style={styles.featureText}>Logo & branding customization</Text>
              </View>
              <View style={styles.featureItem}>
                <Ionicons name="checkmark-circle" size={20} color={COLORS.success} />
                <Text style={styles.featureText}>Priority support</Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.upgradeButton}
              onPress={handleUpgrade}
            >
              <Text style={styles.upgradeButtonText}>Upgrade Now - ${PRO_PRICE}/month</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.laterButton}
              onPress={() => setShowPaywall(false)}
            >
              <Text style={styles.laterButtonText}>Maybe later</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Province Modal */}
      <Modal
        visible={showProvinceModal}
        animationType="slide"
        transparent={true}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.provinceContainer}>
            <View style={styles.provinceHeader}>
              <Text style={styles.provinceTitle}>Select Province/Territory</Text>
              <TouchableOpacity onPress={() => setShowProvinceModal(false)}>
                <Ionicons name="close" size={24} color={COLORS.text} />
              </TouchableOpacity>
            </View>
            <ScrollView>
              {Object.entries(PROVINCE_TAX_RATES).map(([code, data]) => (
                <TouchableOpacity
                  key={code}
                  style={[
                    styles.provinceItem,
                    user?.province === code && styles.provinceItemSelected
                  ]}
                  onPress={async () => {
                    await handleUpdateField('province', code);
                    await handleUpdateField('default_tax_rate', data.rate);
                    setShowProvinceModal(false);
                  }}
                >
                  <Text style={[
                    styles.provinceName,
                    user?.province === code && styles.provinceNameSelected
                  ]}>
                    {data.name}
                  </Text>
                  <Text style={styles.provinceRate}>{data.rate}%</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.text,
  },
  profileSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    padding: 16,
    backgroundColor: COLORS.cardBg,
    borderRadius: 16,
    marginBottom: 20,
  },
  profileAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.primary + '20',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 60,
    height: 60,
  },
  profileInfo: {
    flex: 1,
    marginLeft: 14,
  },
  profileName: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
  },
  profileEmail: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  proBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.accent,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  proBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  subscriptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 20,
    padding: 16,
    backgroundColor: COLORS.accent + '10',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.accent + '30',
    marginBottom: 20,
  },
  subscriptionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  subscriptionInfo: {
    marginLeft: 12,
    flex: 1,
  },
  subscriptionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
  },
  subscriptionSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  subscriptionPrice: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  priceText: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.accent,
  },
  priceUnit: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
    paddingHorizontal: 20,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 20,
    backgroundColor: COLORS.background,
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  settingIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.primary + '10',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  settingLabel: {
    fontSize: 16,
    color: COLORS.text,
  },
  settingValue: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  versionContainer: {
    alignItems: 'center',
    paddingTop: 20,
  },
  versionText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  paywallContainer: {
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingTop: 48,
    alignItems: 'center',
  },
  closeButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    padding: 8,
  },
  paywallTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
    marginTop: 16,
  },
  paywallSubtitle: {
    fontSize: 16,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 22,
  },
  priceContainer: {
    marginTop: 24,
    alignItems: 'center',
  },
  bigPrice: {
    fontSize: 48,
    fontWeight: '700',
    color: COLORS.accent,
  },
  priceLabel: {
    fontSize: 16,
    color: COLORS.textSecondary,
  },
  featureList: {
    width: '100%',
    marginTop: 24,
    gap: 12,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  featureText: {
    fontSize: 16,
    color: COLORS.text,
  },
  upgradeButton: {
    width: '100%',
    backgroundColor: COLORS.accent,
    paddingVertical: 16,
    borderRadius: 28,
    marginTop: 24,
  },
  upgradeButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  laterButton: {
    paddingVertical: 16,
  },
  laterButtonText: {
    color: COLORS.textSecondary,
    fontSize: 16,
  },
  provinceContainer: {
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '70%',
  },
  provinceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  provinceTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
  },
  provinceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  provinceItemSelected: {
    backgroundColor: COLORS.primary + '10',
  },
  provinceName: {
    fontSize: 16,
    color: COLORS.text,
  },
  provinceNameSelected: {
    fontWeight: '600',
    color: COLORS.primary,
  },
  provinceRate: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
});
