import React, { useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, WORK_TYPES, INVOICING_METHODS, INVOICES_PER_MONTH } from '../src/utils/constants';
import { useAuthStore } from '../src/store/authStore';
import { userApi } from '../src/utils/api';

export default function OnboardingScreen() {
  const router = useRouter();
  const { user, updateUser } = useAuthStore();
  const [step, setStep] = useState(0);
  const [workType, setWorkType] = useState('');
  const [invoicingMethod, setInvoicingMethod] = useState('');
  const [invoicesPerMonth, setInvoicesPerMonth] = useState('');
  const [businessName, setBusinessName] = useState(user?.business_name || '');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleNext = async () => {
    if (step < 3) {
      setStep(step + 1);
    } else {
      // Submit onboarding data
      setIsSubmitting(true);
      try {
        const data = {
          work_type: workType,
          current_invoicing_method: invoicingMethod,
          invoices_per_month: invoicesPerMonth,
          business_name: businessName || undefined,
        };
        const updatedUser = await userApi.completeOnboarding(data);
        updateUser(updatedUser);
        router.replace('/(tabs)');
      } catch (error) {
        console.error('Onboarding error:', error);
        Alert.alert('Error', 'Failed to complete onboarding. Please try again.');
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const canProceed = () => {
    switch (step) {
      case 0: return true; // Welcome screen
      case 1: return workType !== '';
      case 2: return invoicingMethod !== '' && invoicesPerMonth !== '';
      case 3: return true; // Business name is optional
      default: return false;
    }
  };

  const getPersonalizedStat = () => {
    const workTypeLabel = WORK_TYPES.find(w => w.id === workType)?.label || 'Professionals';
    return `${workTypeLabel} like you save 4+ hours a week using Invoice Buddy.`;
  };

  const renderStep = () => {
    switch (step) {
      case 0: // Welcome
        return (
          <View style={styles.stepContent}>
            <View style={styles.iconContainer}>
              <Ionicons name="rocket-outline" size={64} color={COLORS.accent} />
            </View>
            <Text style={styles.stepTitle}>Welcome to Invoice Buddy!</Text>
            <Text style={styles.stepSubtitle}>
              Let's personalize your experience to help you get paid faster.
            </Text>
          </View>
        );

      case 1: // Work Type
        return (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>What type of work do you do?</Text>
            <Text style={styles.stepSubtitle}>Select the option that best describes your business</Text>
            
            <View style={styles.optionsContainer}>
              {WORK_TYPES.map((type) => (
                <TouchableOpacity
                  key={type.id}
                  style={[
                    styles.optionCard,
                    workType === type.id && styles.optionCardSelected
                  ]}
                  onPress={() => setWorkType(type.id)}
                >
                  <Text style={[
                    styles.optionText,
                    workType === type.id && styles.optionTextSelected
                  ]}>
                    {type.label}
                  </Text>
                  {workType === type.id && (
                    <Ionicons name="checkmark-circle" size={24} color={COLORS.primary} />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </View>
        );

      case 2: // Invoicing Method & Volume
        return (
          <View style={styles.stepContent}>
            <Text style={styles.stepTitle}>Tell us about your invoicing</Text>
            
            <Text style={styles.sectionLabel}>How are you currently sending invoices?</Text>
            <View style={styles.optionsContainer}>
              {INVOICING_METHODS.map((method) => (
                <TouchableOpacity
                  key={method.id}
                  style={[
                    styles.optionCard,
                    invoicingMethod === method.id && styles.optionCardSelected
                  ]}
                  onPress={() => setInvoicingMethod(method.id)}
                >
                  <Text style={[
                    styles.optionText,
                    invoicingMethod === method.id && styles.optionTextSelected
                  ]}>
                    {method.label}
                  </Text>
                  {invoicingMethod === method.id && (
                    <Ionicons name="checkmark-circle" size={24} color={COLORS.primary} />
                  )}
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.sectionLabel, { marginTop: 24 }]}>How many invoices per month?</Text>
            <View style={styles.pillContainer}>
              {INVOICES_PER_MONTH.map((amount) => (
                <TouchableOpacity
                  key={amount.id}
                  style={[
                    styles.pillOption,
                    invoicesPerMonth === amount.id && styles.pillOptionSelected
                  ]}
                  onPress={() => setInvoicesPerMonth(amount.id)}
                >
                  <Text style={[
                    styles.pillText,
                    invoicesPerMonth === amount.id && styles.pillTextSelected
                  ]}>
                    {amount.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        );

      case 3: // Value Proof & Business Name
        return (
          <View style={styles.stepContent}>
            <View style={styles.valueProofCard}>
              <Ionicons name="time-outline" size={32} color={COLORS.accent} />
              <Text style={styles.valueProofText}>{getPersonalizedStat()}</Text>
            </View>

            <Text style={[styles.sectionLabel, { marginTop: 24 }]}>
              What's your business name? (Optional)
            </Text>
            <TextInput
              style={styles.textInput}
              placeholder="Enter your business name"
              placeholderTextColor={COLORS.textSecondary}
              value={businessName}
              onChangeText={setBusinessName}
            />

            <View style={styles.benefitsList}>
              <View style={styles.benefitRow}>
                <Ionicons name="checkmark-circle" size={20} color={COLORS.success} />
                <Text style={styles.benefitText}>Professional PDF invoices</Text>
              </View>
              <View style={styles.benefitRow}>
                <Ionicons name="checkmark-circle" size={20} color={COLORS.success} />
                <Text style={styles.benefitText}>Client management</Text>
              </View>
              <View style={styles.benefitRow}>
                <Ionicons name="checkmark-circle" size={20} color={COLORS.success} />
                <Text style={styles.benefitText}>Accept payments online</Text>
              </View>
            </View>
          </View>
        );

      default:
        return null;
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        {/* Progress Indicator */}
        <View style={styles.progressContainer}>
          {[0, 1, 2, 3].map((i) => (
            <View
              key={i}
              style={[
                styles.progressDot,
                i <= step && styles.progressDotActive
              ]}
            />
          ))}
        </View>

        <ScrollView 
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {renderStep()}
        </ScrollView>

        {/* Bottom Button */}
        <View style={styles.bottomSection}>
          <TouchableOpacity
            style={[
              styles.continueButton,
              !canProceed() && styles.continueButtonDisabled
            ]}
            onPress={handleNext}
            disabled={!canProceed() || isSubmitting}
          >
            <Text style={styles.continueButtonText}>
              {isSubmitting ? 'Setting up...' : step === 3 ? 'Start Using Invoice Buddy' : 'Continue'}
            </Text>
            <Ionicons name="arrow-forward" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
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
  progressContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  progressDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.border,
  },
  progressDotActive: {
    backgroundColor: COLORS.primary,
    width: 24,
  },
  scrollContent: {
    flexGrow: 1,
    padding: 24,
  },
  stepContent: {
    flex: 1,
  },
  iconContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },
  stepTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 12,
    textAlign: 'center',
  },
  stepSubtitle: {
    fontSize: 16,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
  },
  sectionLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 12,
  },
  optionsContainer: {
    gap: 12,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 16,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  optionCardSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary + '08',
  },
  optionText: {
    fontSize: 16,
    color: COLORS.text,
  },
  optionTextSelected: {
    fontWeight: '600',
    color: COLORS.primary,
  },
  pillContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  pillOption: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 24,
    backgroundColor: COLORS.cardBg,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  pillOptionSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary + '08',
  },
  pillText: {
    fontSize: 16,
    color: COLORS.text,
  },
  pillTextSelected: {
    fontWeight: '600',
    color: COLORS.primary,
  },
  valueProofCard: {
    backgroundColor: COLORS.accent + '15',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
  },
  valueProofText: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
    textAlign: 'center',
    marginTop: 12,
  },
  textInput: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  benefitsList: {
    marginTop: 24,
    gap: 16,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  benefitText: {
    fontSize: 16,
    color: COLORS.text,
  },
  bottomSection: {
    padding: 24,
    paddingTop: 12,
  },
  continueButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: 28,
    paddingVertical: 16,
    gap: 8,
  },
  continueButtonDisabled: {
    backgroundColor: COLORS.textSecondary,
  },
  continueButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
});
