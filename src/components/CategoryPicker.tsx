// src/components/CategoryPicker.tsx
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
} from 'react-native';
import {Category} from '../store/transactionStore';

export const CATEGORIES: {id: Category; label: string; emoji: string; color: string}[] = [
  {id: 'Food', label: 'Food & Dining', emoji: '🍔', color: '#F59E0B'},
  {id: 'Transport', label: 'Transport', emoji: '🚗', color: '#3B82F6'},
  {id: 'Shopping', label: 'Shopping', emoji: '🛍️', color: '#EC4899'},
  {id: 'Rent', label: 'Rent & Bills', emoji: '🏠', color: '#8B5CF6'},
  {id: 'Health', label: 'Health', emoji: '💊', color: '#EF4444'},
  {id: 'Education', label: 'Education', emoji: '🎓', color: '#06B6D4'},
  {id: 'Investment', label: 'Investment', emoji: '💰', color: '#10B981'},
  {id: 'Entertainment', label: 'Entertainment', emoji: '🎬', color: '#F97316'},
  {id: 'Other', label: 'Other', emoji: '📦', color: '#6B7280'},
];

type Props = {
  visible: boolean;
  onSelect: (category: Category) => void;
  onClose: () => void;
};

export default function CategoryPicker({visible, onSelect, onClose}: Props) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <TouchableOpacity style={styles.overlay} onPress={onClose} activeOpacity={1}>
        <TouchableOpacity activeOpacity={1} style={styles.sheet}>
          <View style={styles.handle} />
          <Text style={styles.title}>Select Category</Text>
          <Text style={styles.subtitle}>Where did this transaction happen?</Text>

          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.grid}>
              {CATEGORIES.map(cat => (
                <TouchableOpacity
                  key={cat.id}
                  style={[styles.categoryBtn, {borderColor: cat.color}]}
                  onPress={() => onSelect(cat.id)}
                  activeOpacity={0.75}>
                  <Text style={styles.categoryEmoji}>{cat.emoji}</Text>
                  <Text style={styles.categoryLabel}>{cat.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>

          <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 36,
    maxHeight: '80%',
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: '#E5E7EB',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 20,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  categoryBtn: {
    width: '30%',
    aspectRatio: 1,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F9FAFB',
    gap: 6,
  },
  categoryEmoji: {fontSize: 26},
  categoryLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: '#374151',
    textAlign: 'center',
  },
  cancelBtn: {
    marginTop: 16,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
  },
  cancelText: {fontSize: 15, fontWeight: '600', color: '#6B7280'},
});
