import React, { useState, useCallback } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  RefreshControl,
  Alert,
  Image
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FlashList } from '@shopify/flash-list';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../src/utils/constants';
import { receiptApi } from '../../src/utils/api';
import { Receipt } from '../../src/types';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';

export default function ReceiptsScreen() {
  const router = useRouter();
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchReceipts = async () => {
    try {
      const data = await receiptApi.getAll();
      setReceipts(data);
    } catch (error) {
      console.error('Error fetching receipts:', error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchReceipts();
    }, [])
  );

  const onRefresh = () => {
    setIsRefreshing(true);
    fetchReceipts();
  };

  const formatCurrency = (amount?: number) => {
    if (amount === undefined || amount === null) return '-';
    return new Intl.NumberFormat('en-CA', {
      style: 'currency',
      currency: 'CAD',
    }).format(amount);
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'No date';
    return new Date(dateString).toLocaleDateString('en-CA', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const handleDeleteReceipt = (receipt: Receipt) => {
    Alert.alert(
      'Delete Receipt',
      'Are you sure you want to delete this receipt?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await receiptApi.delete(receipt.receipt_id);
              fetchReceipts();
            } catch (error) {
              Alert.alert('Error', 'Failed to delete receipt');
            }
          },
        },
      ]
    );
  };

  const renderReceiptItem = ({ item }: { item: Receipt }) => (
    <TouchableOpacity
      style={styles.receiptCard}
      onPress={() => router.push(`/receipt-scanner?id=${item.receipt_id}`)}
      activeOpacity={0.7}
    >
      <View style={styles.receiptThumbnail}>
        {item.image_base64 ? (
          <Image 
            source={{ uri: `data:image/jpeg;base64,${item.image_base64}` }} 
            style={styles.thumbnail} 
          />
        ) : (
          <Ionicons name="receipt-outline" size={28} color={COLORS.textSecondary} />
        )}
      </View>
      <View style={styles.receiptInfo}>
        <Text style={styles.vendorName}>{item.vendor_name || 'Unknown Vendor'}</Text>
        <Text style={styles.receiptDate}>{formatDate(item.date)}</Text>
        {item.project_tag && (
          <View style={styles.tagContainer}>
            <Ionicons name="pricetag" size={12} color={COLORS.primary} />
            <Text style={styles.tagText}>{item.project_tag}</Text>
          </View>
        )}
      </View>
      <View style={styles.receiptRight}>
        <Text style={styles.receiptAmount}>{formatCurrency(item.total_amount)}</Text>
        <TouchableOpacity
          style={styles.deleteBtn}
          onPress={() => handleDeleteReceipt(item)}
        >
          <Ionicons name="trash-outline" size={18} color={COLORS.error} />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

  if (isLoading) {
    return <LoadingSpinner fullScreen />;
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Receipts</Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => router.push('/receipt-scanner')}
        >
          <Ionicons name="camera" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Receipt List */}
      <View style={styles.listContainer}>
        <FlashList
          data={receipts}
          renderItem={renderReceiptItem}
          estimatedItemSize={90}
          keyExtractor={(item) => item.receipt_id}
          refreshControl={
            <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="receipt-outline" size={64} color={COLORS.textSecondary} />
              <Text style={styles.emptyTitle}>No receipts yet</Text>
              <Text style={styles.emptySubtitle}>Scan receipts to track expenses</Text>
              <TouchableOpacity
                style={styles.emptyButton}
                onPress={() => router.push('/receipt-scanner')}
              >
                <Ionicons name="camera" size={20} color="#fff" />
                <Text style={styles.emptyButtonText}>Scan Receipt</Text>
              </TouchableOpacity>
            </View>
          }
          contentContainerStyle={styles.listContent}
        />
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.text,
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContainer: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  receiptCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBg,
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
  },
  receiptThumbnail: {
    width: 56,
    height: 56,
    borderRadius: 10,
    backgroundColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    overflow: 'hidden',
  },
  thumbnail: {
    width: 56,
    height: 56,
  },
  receiptInfo: {
    flex: 1,
  },
  vendorName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
  },
  receiptDate: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  tagContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    gap: 4,
  },
  tagText: {
    fontSize: 12,
    color: COLORS.primary,
  },
  receiptRight: {
    alignItems: 'flex-end',
    gap: 8,
  },
  receiptAmount: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
  },
  deleteBtn: {
    padding: 4,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
    marginTop: 16,
  },
  emptySubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 8,
  },
  emptyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
    marginTop: 20,
    gap: 8,
  },
  emptyButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
