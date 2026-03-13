import React, { useState, useEffect, useCallback } from 'react';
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
  ActivityIndicator
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { PieChart } from 'react-native-gifted-charts';
import { COLORS } from '../src/utils/constants';
import { documentApi, profitCalcApi } from '../src/utils/api';
import { Document } from '../src/types';
import { LoadingSpinner } from '../src/components/LoadingSpinner';

interface Expense {
  id: string;
  name: string;
  amount: number;
}

interface SavedCalculation {
  calculation_id: string;
  invoice_id: string;
  invoice_number: string;
  client_name: string;
  revenue: number;
  expenses: { name: string; amount: number }[];
  total_expenses: number;
  net_profit: number;
  profit_percentage: number;
  created_at: string;
  updated_at: string;
}

export default function ProfitCalculatorScreen() {
  const router = useRouter();
  
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [invoices, setInvoices] = useState<Document[]>([]);
  const [selectedInvoice, setSelectedInvoice] = useState<Document | null>(null);
  const [showInvoicePicker, setShowInvoicePicker] = useState(false);
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [newExpenseName, setNewExpenseName] = useState('');
  const [newExpenseAmount, setNewExpenseAmount] = useState('');

  // Saved calculations state
  const [savedCalculations, setSavedCalculations] = useState<SavedCalculation[]>([]);
  const [showSavedList, setShowSavedList] = useState(false);
  const [editingCalculationId, setEditingCalculationId] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [])
  );

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [docs, calcs] = await Promise.all([
        documentApi.getAll(),
        profitCalcApi.getAll(),
      ]);
      setInvoices(docs.filter((doc: Document) => doc.document_type === 'invoice'));
      setSavedCalculations(calcs);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const revenue = selectedInvoice?.total || 0;
  const totalExpenses = expenses.reduce((sum, exp) => sum + exp.amount, 0);
  const netProfit = revenue - totalExpenses;
  const profitPercentage = revenue > 0 ? ((netProfit / revenue) * 100) : 0;
  const expensePercentage = revenue > 0 ? ((totalExpenses / revenue) * 100) : 0;

  const pieData = revenue > 0 ? [
    { 
      value: Math.max(0, netProfit), 
      color: COLORS.success, 
      text: `${profitPercentage.toFixed(1)}%`,
      label: 'Profit'
    },
    { 
      value: totalExpenses, 
      color: COLORS.error || '#DC2626', 
      text: `${expensePercentage.toFixed(1)}%`,
      label: 'Expenses'
    },
  ] : [
    { value: 1, color: '#E5E7EB', text: '0%', label: 'No Data' }
  ];

  const handleSelectInvoice = (invoice: Document) => {
    setSelectedInvoice(invoice);
    setShowInvoicePicker(false);
    if (!editingCalculationId) {
      setExpenses([]);
    }
  };

  const handleAddExpense = () => {
    if (!newExpenseName.trim()) {
      Alert.alert('Error', 'Please enter an expense name');
      return;
    }
    const amount = parseFloat(newExpenseAmount);
    if (isNaN(amount) || amount <= 0) {
      Alert.alert('Error', 'Please enter a valid amount');
      return;
    }
    setExpenses([...expenses, { id: Date.now().toString(), name: newExpenseName.trim(), amount }]);
    setNewExpenseName('');
    setNewExpenseAmount('');
    setShowAddExpense(false);
  };

  const handleRemoveExpense = (id: string) => {
    Alert.alert('Remove Expense', 'Are you sure you want to remove this expense?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => setExpenses(expenses.filter(e => e.id !== id)) },
    ]);
  };

  const handleSave = async () => {
    if (!selectedInvoice) {
      Alert.alert('Error', 'Please select an invoice first');
      return;
    }
    setIsSaving(true);
    try {
      const payload = {
        invoice_id: selectedInvoice.document_id,
        invoice_number: selectedInvoice.document_number,
        client_name: selectedInvoice.client_name,
        revenue,
        expenses: expenses.map(e => ({ name: e.name, amount: e.amount })),
        total_expenses: totalExpenses,
        net_profit: netProfit,
        profit_percentage: profitPercentage,
      };

      if (editingCalculationId) {
        await profitCalcApi.update(editingCalculationId, payload);
        Alert.alert('Updated', 'Profit calculation updated successfully');
      } else {
        const result = await profitCalcApi.create(payload);
        setEditingCalculationId(result.calculation_id);
        Alert.alert('Saved', 'Profit calculation saved successfully');
      }
      // Refresh saved list
      const calcs = await profitCalcApi.getAll();
      setSavedCalculations(calcs);
    } catch (error) {
      console.error('Save error:', error);
      Alert.alert('Error', 'Failed to save calculation');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLoadCalculation = (calc: SavedCalculation) => {
    // Find the matching invoice
    const invoice = invoices.find(i => i.document_id === calc.invoice_id);
    if (invoice) {
      setSelectedInvoice(invoice);
    } else {
      // Build a minimal invoice-like object for display
      setSelectedInvoice({
        document_id: calc.invoice_id,
        document_number: calc.invoice_number,
        client_name: calc.client_name,
        total: calc.revenue,
      } as Document);
    }
    setExpenses(calc.expenses.map((e, i) => ({ id: `loaded_${i}_${Date.now()}`, name: e.name, amount: e.amount })));
    setEditingCalculationId(calc.calculation_id);
    setShowSavedList(false);
  };

  const handleNewCalculation = () => {
    setSelectedInvoice(null);
    setExpenses([]);
    setEditingCalculationId(null);
    setShowSavedList(false);
  };

  const handleDeleteCalculation = (calcId: string) => {
    Alert.alert('Delete Calculation', 'Are you sure you want to delete this saved calculation?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            await profitCalcApi.delete(calcId);
            setSavedCalculations(savedCalculations.filter(c => c.calculation_id !== calcId));
            if (editingCalculationId === calcId) {
              handleNewCalculation();
            }
          } catch (error) {
            Alert.alert('Error', 'Failed to delete calculation');
          }
        }
      },
    ]);
  };

  const formatCurrency = (amount: number) => `$${amount.toFixed(2)}`;

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <LoadingSpinner fullScreen message="Loading..." />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} data-testid="profit-calculator-screen">
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()} data-testid="profit-calc-back-btn">
            <Ionicons name="arrow-back" size={24} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Profit Calculator</Text>
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.headerBtn}
              onPress={() => setShowSavedList(true)}
              data-testid="saved-calcs-toggle"
            >
              <Ionicons name="folder-open-outline" size={22} color={COLORS.primary} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.headerBtn, styles.saveBtn, (!selectedInvoice || isSaving) && styles.saveBtnDisabled]}
              onPress={handleSave}
              disabled={!selectedInvoice || isSaving}
              data-testid="save-calc-btn"
            >
              {isSaving ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <Ionicons name="save-outline" size={18} color="#fff" />
                  <Text style={styles.saveBtnText}>{editingCalculationId ? 'Update' : 'Save'}</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Editing indicator */}
        {editingCalculationId && (
          <View style={styles.editingBanner}>
            <Ionicons name="create-outline" size={16} color={COLORS.primary} />
            <Text style={styles.editingBannerText}>
              Editing: {selectedInvoice?.document_number} - {selectedInvoice?.client_name}
            </Text>
            <TouchableOpacity onPress={handleNewCalculation} data-testid="new-calc-btn">
              <Text style={styles.newCalcLink}>+ New</Text>
            </TouchableOpacity>
          </View>
        )}

        <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer} showsVerticalScrollIndicator={false}>
          {/* Invoice Selector */}
          <View style={styles.formSection}>
            <Text style={styles.sectionTitle}>Select Invoice</Text>
            <TouchableOpacity style={styles.selector} onPress={() => setShowInvoicePicker(true)} data-testid="invoice-selector">
              {selectedInvoice ? (
                <View style={styles.selectedInvoice}>
                  <View>
                    <Text style={styles.selectedInvoiceNumber}>{selectedInvoice.document_number}</Text>
                    <Text style={styles.selectedInvoiceClient}>{selectedInvoice.client_name}</Text>
                  </View>
                  <Text style={styles.selectedInvoiceAmount}>{formatCurrency(selectedInvoice.total)}</Text>
                </View>
              ) : (
                <View style={styles.selectorPlaceholder}>
                  <Ionicons name="document-text-outline" size={20} color={COLORS.textSecondary} />
                  <Text style={styles.selectorPlaceholderText}>Choose an invoice</Text>
                </View>
              )}
              <Ionicons name="chevron-down" size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Summary Cards */}
          <View style={styles.summarySection}>
            <View style={[styles.summaryCard, styles.revenueCard]}>
              <Ionicons name="trending-up" size={24} color={COLORS.primary} />
              <Text style={styles.summaryLabel}>Total Revenue</Text>
              <Text style={styles.summaryAmount} data-testid="total-revenue">{formatCurrency(revenue)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <View style={[styles.summaryCard, styles.halfCard, styles.expenseCard]}>
                <Ionicons name="trending-down" size={20} color={COLORS.error || '#DC2626'} />
                <Text style={styles.summaryLabelSmall}>Expenses</Text>
                <Text style={[styles.summaryAmountSmall, { color: COLORS.error || '#DC2626' }]} data-testid="total-expenses">
                  {formatCurrency(totalExpenses)}
                </Text>
              </View>
              <View style={[styles.summaryCard, styles.halfCard, styles.profitCard]}>
                <Ionicons name="wallet" size={20} color={netProfit >= 0 ? COLORS.success : COLORS.error} />
                <Text style={styles.summaryLabelSmall}>Net Profit</Text>
                <Text style={[styles.summaryAmountSmall, { color: netProfit >= 0 ? COLORS.success : COLORS.error }]} data-testid="net-profit">
                  {formatCurrency(netProfit)}
                </Text>
              </View>
            </View>
          </View>

          {/* Pie Chart */}
          <View style={styles.chartSection}>
            <Text style={styles.sectionTitle}>Profit Breakdown</Text>
            <View style={styles.chartContainer}>
              <PieChart
                data={pieData}
                donut
                innerRadius={60}
                radius={100}
                innerCircleColor={COLORS.background}
                centerLabelComponent={() => (
                  <View style={styles.chartCenter}>
                    <Text style={styles.chartCenterPercent}>
                      {profitPercentage >= 0 ? `${profitPercentage.toFixed(0)}%` : '0%'}
                    </Text>
                    <Text style={styles.chartCenterLabel}>Profit</Text>
                  </View>
                )}
              />
              <View style={styles.chartLegend}>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: COLORS.success }]} />
                  <Text style={styles.legendText}>Profit ({profitPercentage.toFixed(1)}%)</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: COLORS.error || '#DC2626' }]} />
                  <Text style={styles.legendText}>Expenses ({expensePercentage.toFixed(1)}%)</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Expenses List */}
          <View style={styles.formSection}>
            <View style={styles.expenseHeader}>
              <Text style={styles.sectionTitle}>Expenses</Text>
              <TouchableOpacity style={styles.addExpenseButton} onPress={() => setShowAddExpense(true)} data-testid="add-expense-btn">
                <Ionicons name="add" size={20} color={COLORS.primary} />
                <Text style={styles.addExpenseText}>Add Expense</Text>
              </TouchableOpacity>
            </View>
            {expenses.length === 0 ? (
              <View style={styles.emptyExpenses}>
                <Ionicons name="receipt-outline" size={40} color={COLORS.textSecondary} />
                <Text style={styles.emptyExpensesText}>No expenses added yet</Text>
                <Text style={styles.emptyExpensesSubtext}>Tap "Add Expense" to track your costs</Text>
              </View>
            ) : (
              <View style={styles.expensesList}>
                {expenses.map((expense) => (
                  <View key={expense.id} style={styles.expenseItem}>
                    <View style={styles.expenseInfo}>
                      <Text style={styles.expenseName}>{expense.name}</Text>
                      <Text style={styles.expenseAmount}>-{formatCurrency(expense.amount)}</Text>
                    </View>
                    <TouchableOpacity style={styles.removeExpenseBtn} onPress={() => handleRemoveExpense(expense.id)}>
                      <Ionicons name="trash-outline" size={18} color={COLORS.error || '#DC2626'} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </View>
        </ScrollView>

        {/* Invoice Picker Modal */}
        <Modal visible={showInvoicePicker} animationType="slide" transparent onRequestClose={() => setShowInvoicePicker(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Select Invoice</Text>
                <TouchableOpacity onPress={() => setShowInvoicePicker(false)}>
                  <Ionicons name="close" size={24} color={COLORS.text} />
                </TouchableOpacity>
              </View>
              <ScrollView style={styles.modalContent}>
                {invoices.length === 0 ? (
                  <View style={styles.emptyInvoices}>
                    <Ionicons name="document-text-outline" size={48} color={COLORS.textSecondary} />
                    <Text style={styles.emptyInvoicesText}>No invoices found</Text>
                    <Text style={styles.emptyInvoicesSubtext}>Create an invoice first to calculate profit</Text>
                  </View>
                ) : (
                  invoices.map((invoice) => (
                    <TouchableOpacity
                      key={invoice.document_id}
                      style={[styles.invoiceOption, selectedInvoice?.document_id === invoice.document_id && styles.invoiceOptionSelected]}
                      onPress={() => handleSelectInvoice(invoice)}
                    >
                      <View>
                        <Text style={styles.invoiceOptionNumber}>{invoice.document_number}</Text>
                        <Text style={styles.invoiceOptionClient}>{invoice.client_name}</Text>
                        <Text style={styles.invoiceOptionDate}>{invoice.issue_date}</Text>
                      </View>
                      <Text style={styles.invoiceOptionAmount}>{formatCurrency(invoice.total)}</Text>
                    </TouchableOpacity>
                  ))
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* Add Expense Modal */}
        <Modal visible={showAddExpense} animationType="slide" transparent onRequestClose={() => setShowAddExpense(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Add Expense</Text>
                <TouchableOpacity onPress={() => setShowAddExpense(false)}>
                  <Ionicons name="close" size={24} color={COLORS.text} />
                </TouchableOpacity>
              </View>
              <View style={styles.modalContent}>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Expense Name</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g., Materials, Labor, Tools"
                    placeholderTextColor={COLORS.textSecondary}
                    value={newExpenseName}
                    onChangeText={setNewExpenseName}
                  />
                </View>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Amount</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="0.00"
                    placeholderTextColor={COLORS.textSecondary}
                    value={newExpenseAmount}
                    onChangeText={setNewExpenseAmount}
                    keyboardType="decimal-pad"
                  />
                </View>
                <TouchableOpacity style={styles.addButton} onPress={handleAddExpense}>
                  <Text style={styles.addButtonText}>Add Expense</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Saved Calculations Modal */}
        <Modal visible={showSavedList} animationType="slide" transparent onRequestClose={() => setShowSavedList(false)}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContainer, { maxHeight: '80%' }]}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Saved Calculations</Text>
                <TouchableOpacity onPress={() => setShowSavedList(false)}>
                  <Ionicons name="close" size={24} color={COLORS.text} />
                </TouchableOpacity>
              </View>

              {/* New Calculation button at top of list */}
              <TouchableOpacity style={styles.newCalcRow} onPress={handleNewCalculation} data-testid="new-calc-from-list">
                <Ionicons name="add-circle-outline" size={22} color={COLORS.primary} />
                <Text style={styles.newCalcRowText}>New Calculation</Text>
              </TouchableOpacity>

              <ScrollView style={styles.modalContent}>
                {savedCalculations.length === 0 ? (
                  <View style={styles.emptyInvoices}>
                    <Ionicons name="calculator-outline" size={48} color={COLORS.textSecondary} />
                    <Text style={styles.emptyInvoicesText}>No saved calculations</Text>
                    <Text style={styles.emptyInvoicesSubtext}>Save a calculation to see it here</Text>
                  </View>
                ) : (
                  savedCalculations.map((calc) => (
                    <View key={calc.calculation_id} style={[styles.savedCalcItem, editingCalculationId === calc.calculation_id && styles.savedCalcItemActive]}>
                      <TouchableOpacity
                        style={styles.savedCalcContent}
                        onPress={() => handleLoadCalculation(calc)}
                        data-testid={`saved-calc-${calc.calculation_id}`}
                      >
                        <View style={styles.savedCalcTop}>
                          <Text style={styles.savedCalcInvoice}>{calc.invoice_number}</Text>
                          <Text style={styles.savedCalcDate}>{formatDate(calc.updated_at)}</Text>
                        </View>
                        <Text style={styles.savedCalcClient}>{calc.client_name}</Text>
                        <View style={styles.savedCalcNumbers}>
                          <View style={styles.savedCalcStat}>
                            <Text style={styles.savedCalcStatLabel}>Revenue</Text>
                            <Text style={[styles.savedCalcStatValue, { color: COLORS.primary }]}>{formatCurrency(calc.revenue)}</Text>
                          </View>
                          <View style={styles.savedCalcStat}>
                            <Text style={styles.savedCalcStatLabel}>Expenses</Text>
                            <Text style={[styles.savedCalcStatValue, { color: COLORS.error }]}>{formatCurrency(calc.total_expenses)}</Text>
                          </View>
                          <View style={styles.savedCalcStat}>
                            <Text style={styles.savedCalcStatLabel}>Profit</Text>
                            <Text style={[styles.savedCalcStatValue, { color: calc.net_profit >= 0 ? COLORS.success : COLORS.error }]}>
                              {formatCurrency(calc.net_profit)}
                            </Text>
                          </View>
                        </View>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.savedCalcDelete}
                        onPress={() => handleDeleteCalculation(calc.calculation_id)}
                        data-testid={`delete-calc-${calc.calculation_id}`}
                      >
                        <Ionicons name="trash-outline" size={18} color={COLORS.error} />
                      </TouchableOpacity>
                    </View>
                  ))
                )}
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
    flex: 1,
    textAlign: 'center',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerBtn: {
    padding: 8,
    borderRadius: 10,
    backgroundColor: COLORS.primary + '12',
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  saveBtnDisabled: {
    opacity: 0.5,
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  editingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: COLORS.primary + '08',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  editingBannerText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.text,
    fontWeight: '500',
  },
  newCalcLink: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primary,
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 40,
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
  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  selectedInvoice: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginRight: 8,
  },
  selectedInvoiceNumber: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
  },
  selectedInvoiceClient: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  selectedInvoiceAmount: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.primary,
  },
  selectorPlaceholder: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  selectorPlaceholderText: {
    fontSize: 16,
    color: COLORS.textSecondary,
  },
  summarySection: {
    marginBottom: 24,
  },
  summaryCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
  },
  revenueCard: {
    marginBottom: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 12,
  },
  halfCard: {
    flex: 1,
    padding: 16,
  },
  expenseCard: {
    borderLeftWidth: 3,
    borderLeftColor: '#DC2626',
  },
  profitCard: {
    borderLeftWidth: 3,
    borderLeftColor: COLORS.success,
  },
  summaryLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 8,
  },
  summaryAmount: {
    fontSize: 32,
    fontWeight: '700',
    color: COLORS.primary,
    marginTop: 4,
  },
  summaryLabelSmall: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 6,
  },
  summaryAmountSmall: {
    fontSize: 20,
    fontWeight: '700',
    marginTop: 2,
  },
  chartSection: {
    marginBottom: 24,
  },
  chartContainer: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
  },
  chartCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  chartCenterPercent: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.success,
  },
  chartCenterLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  chartLegend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 24,
    marginTop: 20,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  legendText: {
    fontSize: 14,
    color: COLORS.text,
  },
  expenseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  addExpenseButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary + '15',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  addExpenseText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.primary,
  },
  emptyExpenses: {
    alignItems: 'center',
    padding: 32,
    backgroundColor: COLORS.cardBg,
    borderRadius: 16,
  },
  emptyExpensesText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginTop: 12,
  },
  emptyExpensesSubtext: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 4,
    textAlign: 'center',
  },
  expensesList: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 16,
    overflow: 'hidden',
  },
  expenseItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  expenseInfo: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginRight: 12,
  },
  expenseName: {
    fontSize: 16,
    fontWeight: '500',
    color: COLORS.text,
  },
  expenseAmount: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.error || '#DC2626',
  },
  removeExpenseBtn: {
    padding: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '70%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  modalContent: {
    padding: 20,
  },
  emptyInvoices: {
    alignItems: 'center',
    padding: 40,
  },
  emptyInvoicesText: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
    marginTop: 16,
  },
  emptyInvoicesSubtext: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 4,
    textAlign: 'center',
  },
  invoiceOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    marginBottom: 8,
  },
  invoiceOptionSelected: {
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  invoiceOptionNumber: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
  },
  invoiceOptionClient: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  invoiceOptionDate: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  invoiceOptionAmount: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.primary,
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
  addButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  addButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  // Saved calculations styles
  newCalcRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  newCalcRowText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.primary,
  },
  savedCalcItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    marginBottom: 10,
    overflow: 'hidden',
  },
  savedCalcItemActive: {
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  savedCalcContent: {
    flex: 1,
    padding: 14,
  },
  savedCalcTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  savedCalcInvoice: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  savedCalcDate: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  savedCalcClient: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 10,
  },
  savedCalcNumbers: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  savedCalcStat: {
    alignItems: 'center',
  },
  savedCalcStatLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 2,
  },
  savedCalcStatValue: {
    fontSize: 15,
    fontWeight: '700',
  },
  savedCalcDelete: {
    padding: 16,
    justifyContent: 'center',
    borderLeftWidth: 1,
    borderLeftColor: COLORS.border,
  },
});
