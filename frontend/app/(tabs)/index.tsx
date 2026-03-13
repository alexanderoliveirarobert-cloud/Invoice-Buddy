import React, { useEffect, useState, useCallback } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  RefreshControl,
  Image,
  Dimensions
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, DOCUMENT_STATUS, FREE_INVOICE_LIMIT } from '../../src/utils/constants';
import { useAuthStore } from '../../src/store/authStore';
import { dashboardApi } from '../../src/utils/api';
import { DashboardStats, Document } from '../../src/types';
import { StatusBadge } from '../../src/components/StatusBadge';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';
import { Logo } from '../../src/components/Logo';

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - 48 - 16) / 2;

export default function HomeScreen() {
  const router = useRouter();
  const { user } = useAuthStore();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchStats = async () => {
    try {
      const data = await dashboardApi.getStats();
      setStats(data);
    } catch (error) {
      console.error('Error fetching stats:', error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchStats();
    }, [])
  );

  const onRefresh = () => {
    setIsRefreshing(true);
    fetchStats();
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
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.logoContainer}>
              <Logo size={48} />
            </View>
            <View>
              <Text style={styles.businessName}>{user?.business_name || 'Invoice Buddy'}</Text>
              <Text style={styles.greeting}>Welcome back, {user?.name?.split(' ')[0]}!</Text>
            </View>
          </View>
          <TouchableOpacity 
            style={styles.profileButton}
            onPress={() => router.push('/(tabs)/settings')}
          >
            {user?.picture ? (
              <Image source={{ uri: user.picture }} style={styles.profileImage} />
            ) : (
              <Ionicons name="person-circle-outline" size={40} color={COLORS.primary} />
            )}
          </TouchableOpacity>
        </View>

        {/* Free Tier Banner */}
        {!stats?.is_pro && (
          <TouchableOpacity 
            style={styles.freeTierBanner}
            onPress={() => router.push('/(tabs)/settings')}
          >
            <View style={styles.freeTierContent}>
              <Ionicons name="sparkles" size={20} color={COLORS.accent} />
              <Text style={styles.freeTierText}>
                {stats?.invoices_remaining || FREE_INVOICE_LIMIT - (stats?.invoice_count || 0)} free invoices remaining
              </Text>
            </View>
            <View style={styles.upgradeBadge}>
              <Text style={styles.upgradeText}>Upgrade</Text>
            </View>
          </TouchableOpacity>
        )}

        {/* Summary Cards */}
        <View style={styles.summarySection}>
          <Text style={styles.sectionTitle}>Overview</Text>
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.cardsRow}
          >
            <View style={[styles.summaryCard, styles.outstandingCard]}>
              <Ionicons name="cash-outline" size={24} color={COLORS.accent} />
              <Text style={styles.cardLabel}>Outstanding</Text>
              <Text style={styles.cardValue}>{formatCurrency(stats?.total_outstanding || 0)}</Text>
            </View>
            <View style={[styles.summaryCard, styles.paidCard]}>
              <Ionicons name="checkmark-circle-outline" size={24} color={COLORS.success} />
              <Text style={styles.cardLabel}>Paid This Month</Text>
              <Text style={styles.cardValue}>{formatCurrency(stats?.total_paid_this_month || 0)}</Text>
            </View>
            <View style={[styles.summaryCard, styles.clientsCard]}>
              <Ionicons name="people-outline" size={24} color={COLORS.primary} />
              <Text style={styles.cardLabel}>Active Clients</Text>
              <Text style={styles.cardValue}>{stats?.active_clients || 0}</Text>
            </View>
          </ScrollView>
        </View>

        {/* Quick Actions */}
        <View style={styles.actionsSection}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.actionsGrid}>
            <TouchableOpacity 
              style={styles.actionButton}
              onPress={() => router.push('/document-builder?type=invoice')}
            >
              <View style={[styles.actionIcon, { backgroundColor: COLORS.primary + '15' }]}>
                <Ionicons name="add-circle-outline" size={28} color={COLORS.primary} />
              </View>
              <Text style={styles.actionLabel}>New Invoice</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.actionButton}
              onPress={() => router.push('/document-builder?type=estimate')}
            >
              <View style={[styles.actionIcon, { backgroundColor: COLORS.accent + '15' }]}>
                <Ionicons name="document-outline" size={28} color={COLORS.accent} />
              </View>
              <Text style={styles.actionLabel}>New Estimate</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.actionButton}
              onPress={() => router.push('/client-form')}
            >
              <View style={[styles.actionIcon, { backgroundColor: COLORS.success + '15' }]}>
                <Ionicons name="person-add-outline" size={28} color={COLORS.success} />
              </View>
              <Text style={styles.actionLabel}>Add Client</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.actionButton}
              onPress={() => router.push('/receipt-scanner')}
            >
              <View style={[styles.actionIcon, { backgroundColor: '#8B5CF6' + '15' }]}>
                <Ionicons name="camera-outline" size={28} color="#8B5CF6" />
              </View>
              <Text style={styles.actionLabel}>Scan Receipt</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.actionButton}
              onPress={() => router.push('/profit-calculator')}
              data-testid="profit-calculator-btn"
            >
              <View style={[styles.actionIcon, { backgroundColor: COLORS.success + '15' }]}>
                <Ionicons name="calculator-outline" size={28} color={COLORS.success} />
              </View>
              <Text style={styles.actionLabel}>Profit Calculator</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Recent Activity */}
        <View style={styles.activitySection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Activity</Text>
            <TouchableOpacity onPress={() => router.push('/(tabs)/documents')}>
              <Text style={styles.viewAllText}>View All</Text>
            </TouchableOpacity>
          </View>
          
          {stats?.recent_activity && stats.recent_activity.length > 0 ? (
            stats.recent_activity.map((doc) => (
              <TouchableOpacity
                key={doc.document_id}
                style={styles.activityItem}
                onPress={() => router.push(`/document-builder?id=${doc.document_id}`)}
              >
                <View style={styles.activityIcon}>
                  <Ionicons 
                    name={doc.document_type === 'invoice' ? 'document-text' : 'clipboard'} 
                    size={24} 
                    color={COLORS.primary} 
                  />
                </View>
                <View style={styles.activityInfo}>
                  <Text style={styles.activityTitle}>{doc.document_number}</Text>
                  <Text style={styles.activitySubtitle}>{doc.client_name}</Text>
                </View>
                <View style={styles.activityRight}>
                  <Text style={styles.activityAmount}>{formatCurrency(doc.total)}</Text>
                  <StatusBadge status={doc.status} />
                </View>
              </TouchableOpacity>
            ))
          ) : (
            <View style={styles.emptyActivity}>
              <Ionicons name="document-outline" size={48} color={COLORS.textSecondary} />
              <Text style={styles.emptyText}>No recent activity</Text>
              <Text style={styles.emptySubtext}>Create your first invoice to get started</Text>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: COLORS.primary + '15',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  businessName: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  greeting: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  profileButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
  },
  profileImage: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  freeTierBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.accent + '10',
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.accent + '30',
  },
  freeTierContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  freeTierText: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.text,
  },
  upgradeBadge: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  upgradeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
  },
  summarySection: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 16,
    paddingHorizontal: 20,
  },
  cardsRow: {
    paddingHorizontal: 20,
    gap: 12,
  },
  summaryCard: {
    width: 160,
    padding: 16,
    borderRadius: 16,
    backgroundColor: COLORS.cardBg,
  },
  outstandingCard: {
    backgroundColor: COLORS.accent + '10',
  },
  paidCard: {
    backgroundColor: COLORS.success + '10',
  },
  clientsCard: {
    backgroundColor: COLORS.primary + '10',
  },
  cardLabel: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 12,
    marginBottom: 4,
  },
  cardValue: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
  },
  actionsSection: {
    marginBottom: 24,
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 20,
    gap: 12,
  },
  actionButton: {
    width: CARD_WIDTH,
    backgroundColor: COLORS.cardBg,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
  },
  actionIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  actionLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.text,
  },
  activitySection: {
    paddingHorizontal: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  viewAllText: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: '500',
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  activityIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.primary + '10',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  activityInfo: {
    flex: 1,
  },
  activityTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  activitySubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  activityRight: {
    alignItems: 'flex-end',
    gap: 6,
  },
  activityAmount: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  emptyActivity: {
    alignItems: 'center',
    paddingVertical: 40,
    backgroundColor: COLORS.cardBg,
    borderRadius: 16,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '500',
    color: COLORS.text,
    marginTop: 12,
  },
  emptySubtext: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
});
