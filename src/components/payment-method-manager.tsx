import React, { useEffect, useState } from 'react';
import {
  Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput,
  TouchableWithoutFeedback, View,
} from 'react-native';
import {
  ArrowLeft, Banknote, Building2, Check, CreditCard,
  Edit2, Landmark, Plus, Smartphone, Trash2, Wallet, X,
} from 'lucide-react-native';
import {
  getPaymentMethods, savePaymentMethods,
  type PaymentMethod,
} from '@/services/db';
import { useTheme } from '@/theme';

// ─── Icon helpers ─────────────────────────────────────────────────────────────
export const PM_ICON_OPTIONS: { key: string; Icon: React.ComponentType<{ size: number; color: string }>; label: string }[] = [
  { key: 'credit-card', Icon: CreditCard, label: 'Card'    },
  { key: 'smartphone',  Icon: Smartphone, label: 'Phone'   },
  { key: 'banknote',    Icon: Banknote,   label: 'Cash'    },
  { key: 'landmark',    Icon: Landmark,   label: 'Bank'    },
  { key: 'wallet',      Icon: Wallet,     label: 'Wallet'  },
  { key: 'building-2',  Icon: Building2,  label: 'Account' },
];

export function getPMIcon(key: string): React.ComponentType<{ size: number; color: string }> {
  return PM_ICON_OPTIONS.find(i => i.key === key)?.Icon ?? Wallet;
}

export const PM_COLORS = [
  '#1a1f71', '#B8860B', '#006a33', '#007DFF',
  '#dc2626', '#7c3aed', '#ea580c', '#0891b2',
];

// ─── Component ────────────────────────────────────────────────────────────────
interface Props {
  visible: boolean;
  onClose: () => void;
}

type Mode = 'list' | 'edit';

function newId() { return Date.now().toString(); }

export function PaymentMethodManager({ visible, onClose }: Props) {
  const C = useTheme();
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [mode, setMode]       = useState<Mode>('list');
  const [editing, setEditing] = useState<PaymentMethod | null>(null);
  const [name, setName]       = useState('');
  const [icon, setIcon]       = useState('credit-card');
  const [color, setColor]     = useState(PM_COLORS[0]);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  useEffect(() => {
    if (visible) { setMethods(getPaymentMethods()); setMode('list'); }
  }, [visible]);

  function openAdd() {
    setEditing(null);
    setName(''); setIcon('credit-card'); setColor(PM_COLORS[0]);
    setMode('edit');
  }

  function openEdit(m: PaymentMethod) {
    setEditing(m);
    setName(m.name); setIcon(m.icon); setColor(m.color);
    setMode('edit');
  }

  function save() {
    const trimmed = name.trim();
    if (!trimmed) return;
    let updated: PaymentMethod[];
    if (editing) {
      updated = methods.map(m => m.id === editing.id ? { ...m, name: trimmed, icon, color } : m);
    } else {
      updated = [...methods, { id: newId(), name: trimmed, icon, color }];
    }
    savePaymentMethods(updated);
    setMethods(updated);
    setMode('list');
  }

  function confirmDelete(id: string) {
    const updated = methods.filter(m => m.id !== id);
    savePaymentMethods(updated);
    setMethods(updated);
    setDeleteTarget(null);
  }

  const s = StyleSheet.create({
    backdrop:    { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    sheet:       { backgroundColor: C.surfaceLowest, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingBottom: Platform.OS === 'ios' ? 34 : 24, maxHeight: '85%' as any },
    handle:      { width: 40, height: 4, borderRadius: 2, backgroundColor: C.outlineVariant, alignSelf: 'center', marginTop: 12, marginBottom: 4 },
    header:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14 },
    title:       { fontSize: 17, fontWeight: '800', color: C.onSurface },
    closeBtn:    { padding: 6, borderRadius: 20 },

    // List
    methodRow:   { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: C.surfaceLow },
    methodIcon:  { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    methodName:  { flex: 1, fontSize: 15, fontWeight: '700', color: C.onSurface },
    actionBtn:   { padding: 8, borderRadius: 16 },
    addRow:      { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingVertical: 16, marginTop: 4 },
    addIcon:     { width: 40, height: 40, borderRadius: 12, backgroundColor: C.primaryContainerAlpha, alignItems: 'center', justifyContent: 'center' },
    addLabel:    { fontSize: 15, fontWeight: '700', color: C.primary },

    // Edit form
    formScroll:  { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 16 },
    fieldLabel:  { fontSize: 11, fontWeight: '700', color: C.onSurfaceVariant, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 8, marginTop: 20 },
    nameInput:   { backgroundColor: C.surfaceLow, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 13, fontSize: 16, fontWeight: '600', color: C.onSurface },
    iconGrid:    { flexDirection: 'row', gap: 10 },
    iconOption:  { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 10, borderRadius: 14, backgroundColor: C.surfaceLow },
    iconLabel:   { fontSize: 9, fontWeight: '600', color: C.onSurfaceVariant },
    colorRow:    { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
    colorSwatch: { width: 36, height: 36, borderRadius: 18 },
    saveBtn:     { backgroundColor: C.primary, borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginTop: 28 },
    saveBtnText: { fontSize: 14, fontWeight: '800', color: '#fff', letterSpacing: 0.5 },

    // Delete confirm
    delOverlay:  { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
    delCard:     { width: '100%' as any, backgroundColor: C.surfaceLowest, borderRadius: 24, padding: 24 },
    delTitle:    { fontSize: 17, fontWeight: '800', color: C.onSurface, marginBottom: 8 },
    delBody:     { fontSize: 14, color: C.onSurfaceVariant, lineHeight: 20, marginBottom: 24 },
    delBtnRow:   { flexDirection: 'row', gap: 12 },
    delCancel:   { flex: 1, paddingVertical: 13, borderRadius: 14, backgroundColor: C.surfaceLow, alignItems: 'center' },
    delCancelTxt:{ fontSize: 14, fontWeight: '700', color: C.onSurface },
    delConfirm:  { flex: 1, paddingVertical: 13, borderRadius: 14, backgroundColor: C.danger, alignItems: 'center' },
    delConfirmTxt:{ fontSize: 14, fontWeight: '700', color: '#fff' },
  });

  const PreviewIcon = getPMIcon(icon);

  return (
    <>
      <Modal transparent visible={visible} animationType="slide" onRequestClose={onClose}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <TouchableWithoutFeedback onPress={() => { Keyboard.dismiss(); if (mode === 'list') onClose(); }}>
            <View style={s.backdrop}>
              <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                <View style={s.sheet}>
                  <View style={s.handle} />

                  {/* Header */}
                  <View style={s.header}>
                    {mode === 'edit' ? (
                      <Pressable onPress={() => setMode('list')} style={s.closeBtn}>
                        <ArrowLeft size={20} color={C.onSurface} />
                      </Pressable>
                    ) : (
                      <View style={{ width: 32 }} />
                    )}
                    <Text style={s.title}>
                      {mode === 'list' ? 'Payment Methods' : editing ? 'Edit Method' : 'New Method'}
                    </Text>
                    <Pressable onPress={onClose} style={s.closeBtn}>
                      <X size={20} color={C.onSurfaceVariant} />
                    </Pressable>
                  </View>

                  {/* List View */}
                  {mode === 'list' && (
                    <ScrollView showsVerticalScrollIndicator={false}>
                      {methods.map(m => {
                        const Icon = getPMIcon(m.icon);
                        return (
                          <View key={m.id} style={s.methodRow}>
                            <View style={[s.methodIcon, { backgroundColor: m.color + '22' }]}>
                              <Icon size={18} color={m.color} />
                            </View>
                            <Text style={s.methodName}>{m.name}</Text>
                            <Pressable style={s.actionBtn} onPress={() => openEdit(m)}>
                              <Edit2 size={16} color={C.onSurfaceVariant} />
                            </Pressable>
                            <Pressable style={s.actionBtn} onPress={() => setDeleteTarget(m.id)}>
                              <Trash2 size={16} color={C.danger} />
                            </Pressable>
                          </View>
                        );
                      })}
                      <Pressable style={s.addRow} onPress={openAdd}>
                        <View style={s.addIcon}><Plus size={18} color={C.primary} /></View>
                        <Text style={s.addLabel}>Add Payment Method</Text>
                      </Pressable>
                    </ScrollView>
                  )}

                  {/* Edit / Add View */}
                  {mode === 'edit' && (
                    <ScrollView style={{ flex: 1 }} contentContainerStyle={s.formScroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

                      <Text style={s.fieldLabel}>Name</Text>
                      <TextInput
                        style={s.nameInput}
                        value={name}
                        onChangeText={setName}
                        placeholder="e.g. BDO Savings"
                        placeholderTextColor={C.outline}
                        autoFocus
                        returnKeyType="done"
                        onSubmitEditing={Keyboard.dismiss}
                      />

                      <Text style={s.fieldLabel}>Icon</Text>
                      <View style={s.iconGrid}>
                        {PM_ICON_OPTIONS.map(opt => {
                          const active = icon === opt.key;
                          return (
                            <Pressable
                              key={opt.key}
                              style={[s.iconOption, active && { backgroundColor: color + '28', borderWidth: 2, borderColor: color }]}
                              onPress={() => setIcon(opt.key)}
                            >
                              <opt.Icon size={18} color={active ? color : C.onSurfaceVariant} />
                              <Text style={[s.iconLabel, active && { color, fontWeight: '700' }]}>{opt.label}</Text>
                            </Pressable>
                          );
                        })}
                      </View>

                      <Text style={s.fieldLabel}>Color</Text>
                      <View style={s.colorRow}>
                        {PM_COLORS.map(c => (
                          <Pressable
                            key={c}
                            onPress={() => setColor(c)}
                            style={[s.colorSwatch, { backgroundColor: c }, color === c && { borderWidth: 3, borderColor: C.onSurface }]}
                          >
                            {color === c && <Check size={14} color="#fff" style={{ margin: 'auto' as any }} />}
                          </Pressable>
                        ))}
                      </View>

                      {/* Preview */}
                      <Text style={s.fieldLabel}>Preview</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.surfaceLow, borderRadius: 14, padding: 14 }}>
                        <View style={[s.methodIcon, { backgroundColor: color + '22' }]}>
                          <PreviewIcon size={18} color={color} />
                        </View>
                        <Text style={[s.methodName, { color }]}>{name || 'Method Name'}</Text>
                      </View>

                      <Pressable style={({ pressed }) => [s.saveBtn, pressed && { opacity: 0.85 }]} onPress={save}>
                        <Text style={s.saveBtnText}>{editing ? 'Save Changes' : 'Add Method'}</Text>
                      </Pressable>
                    </ScrollView>
                  )}
                </View>
              </TouchableWithoutFeedback>
            </View>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
      </Modal>

      {/* Delete Confirm */}
      <Modal transparent visible={!!deleteTarget} animationType="fade" onRequestClose={() => setDeleteTarget(null)}>
        <View style={s.delOverlay}>
          <View style={s.delCard}>
            <Text style={s.delTitle}>Remove Method</Text>
            <Text style={s.delBody}>
              This won't affect existing transactions — they'll keep their payment method label.
            </Text>
            <View style={s.delBtnRow}>
              <Pressable style={({ pressed }) => [s.delCancel, pressed && { opacity: 0.7 }]} onPress={() => setDeleteTarget(null)}>
                <Text style={s.delCancelTxt}>Cancel</Text>
              </Pressable>
              <Pressable style={({ pressed }) => [s.delConfirm, pressed && { opacity: 0.8 }]} onPress={() => deleteTarget && confirmDelete(deleteTarget)}>
                <Text style={s.delConfirmTxt}>Remove</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
