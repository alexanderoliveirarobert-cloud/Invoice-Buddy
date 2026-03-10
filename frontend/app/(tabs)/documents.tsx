import React, { useState, useCallback } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  TextInput,
  RefreshControl,
  Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FlashList } from '@shopify/flash-list';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, DOCUMENT_STATUS } from '../../src/utils/constants';
import { documentApi } from '../../src/utils/api';
import { Document, DocumentType, DocumentStatus } from '../../src/types';
import { LoadingSpinner } from '../../src/components/LoadingSpinner';
import { StatusBadge } from '../../src/components/StatusBadge';

export default function DocumentsScreen() {
  const router = useRouter();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<DocumentType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<DocumentStatus | 'all'>('all');

  const fetchDocuments = async () => {
    try {
      const data = await documentApi.getAll({ 
        search: searchQuery || undefined,
        doc_type: typeFilter !== 'all' ? typeFilter : undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined
      });
      setDocuments(data);
    } catch (error) {
      console.error('Error fetching documents:', error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchDocuments();
    }, [searchQuery, typeFilter, statusFilter])
  );

  const onRefresh = () => {
    setIsRefreshing(true);
    fetchDocuments();
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-CA', {
      style: 'currency',
      currency: 'CAD',
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-CA', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const handleDeleteDocument = (doc: Document) => {
    Alert.alert(
      'Delete Document',
      `Are you sure you want to delete ${doc.document_number}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await documentApi.delete(doc.document_id);
              fetchDocuments();
            } catch (error) {
              Alert.alert('Error', 'Failed to delete document');
            }
          },
        },
      ]
    );
  };

  const handleDuplicateDocument = async (doc: Document) => {
    try {
      await documentApi.duplicate(doc.document_id);
      fetchDocuments();
      Alert.alert('Success', 'Document duplicated successfully');
    } catch (error) {
      Alert.alert('Error', 'Failed to duplicate document');
    }
  };

  const renderDocumentItem = ({ item }: { item: Document }) => (
    <TouchableOpacity
      style={styles.documentCard}
      onPress={() => router.push(`/document-builder?id=${item.document_id}`)}
      activeOpacity={0.7}
    >
      <View style={styles.docIcon}>
        <Ionicons 
          name={item.document_type === 'invoice' ? 'document-text' : 'clipboard-outline'} 
          size={24} 
          color={COLORS.primary} 
        />
      </View>
      <View style={styles.docInfo}>
        <View style={styles.docHeader}>
          <Text style={styles.docNumber}>{item.document_number}</Text>
          <StatusBadge status={item.status} />
        </View>
        <Text style={styles.docClient}>{item.client_name}</Text>
        <View style={styles.docMeta}>
          <Text style={styles.metaText}>{formatDate(item.issue_date)}</Text>
          <Text style={styles.metaDot}>•</Text>
          <Text style={styles.metaAmount}>{formatCurrency(item.total)}</Text>
        </View>
      </View>
      <TouchableOpacity
        style={styles.menuButton}
        onPress={() => {
          Alert.alert(
            item.document_number,
            'Choose an action',
            [
              { text: 'Edit', onPress: () => router.push(`/document-builder?id=${item.document_id}`) },
              { text: 'Duplicate', onPress: () => handleDuplicateDocument(item) },
              { text: 'Delete', onPress: () => handleDeleteDocument(item), style: 'destructive' },
              { text: 'Cancel', style: 'cancel' },
            ]
          );
        }}
      >
        <Ionicons name="ellipsis-vertical" size={20} color={COLORS.textSecondary} />
      </TouchableOpacity>
    </TouchableOpacity>
  );

  if (isLoading) {
    return <LoadingSpinner fullScreen />;
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Documents</Text>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => router.push('/document-builder?type=invoice')}
        >
          <Ionicons name="add" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={20} color={COLORS.textSecondary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search documents..."
            placeholderTextColor={COLORS.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Type Filter Tabs */}
      <View style={styles.filterContainer}>
        {(['all', 'invoice', 'estimate', 'quote'] as const).map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.filterTab, typeFilter === t && styles.filterTabActive]}
            onPress={() => setTypeFilter(t)}
          >
            <Text style={[styles.filterText, typeFilter === t && styles.filterTextActive]}>
              {t === 'all' ? 'All' : t.charAt(0).toUpperCase() + t.slice(1) + 's'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Status Filter */}
      <View style={styles.statusFilterContainer}>
        {(['all', 'draft', 'sent', 'paid', 'overdue'] as const).map((s) => (
          <TouchableOpacity
            key={s}
            style={[
              styles.statusChip,
              statusFilter === s && styles.statusChipActive,
              statusFilter === s && s !== 'all' && { backgroundColor: DOCUMENT_STATUS[s as DocumentStatus]?.color + '20' }
            ]}
            onPress={() => setStatusFilter(s)}
          >
            <Text style={[
              styles.statusChipText,
              statusFilter === s && styles.statusChipTextActive,
              statusFilter === s && s !== 'all' && { color: DOCUMENT_STATUS[s as DocumentStatus]?.color }
            ]}>
              {s === 'all' ? 'All' : DOCUMENT_STATUS[s as DocumentStatus]?.label || s}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Document List */}
      <View style={styles.listContainer}>
        <FlashList
          data={documents}
          renderItem={renderDocumentItem}
          estimatedItemSize={100}
          keyExtractor={(item) => item.document_id}
          refreshControl={
            <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="document-text-outline" size={64} color={COLORS.textSecondary} />
              <Text style={styles.emptyTitle}>No documents yet</Text>
              <Text style={styles.emptySubtitle}>Create your first invoice or estimate</Text>
              <TouchableOpacity
                style={styles.emptyButton}
                onPress={() => router.push('/document-builder?type=invoice')}
              >
                <Ionicons name="add" size={20} color="#fff" />
                <Text style={styles.emptyButtonText}>New Invoice</Text>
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
  searchContainer: {
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    fontSize: 16,
    color: COLORS.text,
  },
  filterContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 12,
    gap: 8,
  },
  filterTab: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: COLORS.cardBg,
  },
  filterTabActive: {
    backgroundColor: COLORS.primary,
  },
  filterText: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  filterTextActive: {
    color: '#fff',
  },
  statusFilterContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 16,
    gap: 6,
    flexWrap: 'wrap',
  },
  statusChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: COLORS.cardBg,
  },
  statusChipActive: {
    backgroundColor: COLORS.primary + '15',
  },
  statusChipText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  statusChipTextActive: {
    fontWeight: '600',
    color: COLORS.primary,
  },
  listContainer: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  documentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBg,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },
  docIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: COLORS.primary + '15',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  docInfo: {
    flex: 1,
  },
  docHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  docNumber: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
  },
  docClient: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  docMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  metaText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  metaDot: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginHorizontal: 6,
  },
  metaAmount: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  menuButton: {
    padding: 8,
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
