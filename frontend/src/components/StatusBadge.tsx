import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { DOCUMENT_STATUS } from '../utils/constants';
import { DocumentStatus } from '../types';

interface StatusBadgeProps {
  status: DocumentStatus;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const statusInfo = DOCUMENT_STATUS[status] || DOCUMENT_STATUS.draft;
  
  return (
    <View style={[styles.badge, { backgroundColor: statusInfo.color + '20' }]}>
      <Text style={[styles.text, { color: statusInfo.color }]}>
        {statusInfo.label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
  },
});
