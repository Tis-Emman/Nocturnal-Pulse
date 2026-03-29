import React, { useEffect, useRef, useState } from 'react';
import {
  Animated, Keyboard, KeyboardAvoidingView, Modal, Platform,
  Pressable, ScrollView, StyleSheet, Text, TextInput,
  TouchableWithoutFeedback, View,
} from 'react-native';
import {
  Car, Check, Gem, Globe, GraduationCap, Heart, Home, Laptop,
  Plane, Rocket, ShoppingBag, Star, Target, TreePine, X,
} from 'lucide-react-native';
import type { Goal, GoalInput } from '@/services/db';

const C = {
  primary: '#006a33',
  primaryContainerAlpha: '#3fff8b28',
  surfaceLowest: '#ffffff',
  surfaceLow: '#eff1f2',
  surfaceHigh: '#e0e3e4',
  onSurface: '#2c2f30',
  onSurfaceVariant: '#595c5d',
  outline: '#abadae',
  error: '#b31b25',
};

const ICONS: { id: string; Icon: React.ComponentType<{ size: number; color: string }> }[] = [
  { id: 'plane',       Icon: Plane },
  { id: 'car',         Icon: Car },
  { id: 'home',        Icon: Home },
  { id: 'laptop',      Icon: Laptop },
  { id: 'rocket',      Icon: Rocket },
  { id: 'heart',       Icon: Heart },
  { id: 'gem',         Icon: Gem },
  { id: 'star',        Icon: Star },
  { id: 'globe',       Icon: Globe },
  { id: 'tree',        Icon: TreePine },
  { id: 'graduation',  Icon: GraduationCap },
  { id: 'shopping',    Icon: ShoppingBag },
  { id: 'target',      Icon: Target },
];

export function getGoalIcon(iconName: string): React.ComponentType<{ size: number; color: string }> {
  return ICONS.find(i => i.id === iconName)?.Icon ?? Target;
}

interface GoalFormSheetProps {
  visible: boolean;
  onClose: () => void;
  editGoal?: Goal | null;
  onSave: (input: GoalInput) => void;
}

export function GoalFormSheet({ visible, onClose, editGoal, onSave }: GoalFormSheetProps) {
  const slideAnim = useRef(new Animated.Value(600)).current;
  const fadeAnim  = useRef(new Animated.Value(0)).current;

  const [title, setTitle]     = useState('');
  const [target, setTarget]   = useState('');
  const [current, setCurrent] = useState('');
  const [iconId, setIconId]   = useState('target');
  const [error, setError]     = useState('');

  const isEdit = !!editGoal;

  useEffect(() => {
    if (visible) {
      if (editGoal) {
        setTitle(editGoal.title);
        setTarget(String(editGoal.target));
        setCurrent(String(editGoal.current));
        setIconId(editGoal.icon_name);
      } else {
        setTitle(''); setTarget(''); setCurrent(''); setIconId('target');
      }
      setError('');
      Animated.parallel([
        Animated.spring(slideAnim, { toValue: 0, useNativeDriver: true, bounciness: 4 }),
        Animated.timing(fadeAnim,  { toValue: 1, duration: 200, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, { toValue: 600, duration: 250, useNativeDriver: true }),
        Animated.timing(fadeAnim,  { toValue: 0,   duration: 200, useNativeDriver: true }),
      ]).start();
    }
  }, [visible]);

  function handleSave() {
    if (!title.trim()) { setError('Please enter a goal name.'); return; }
    const t = parseFloat(target.replace(/,/g, ''));
    if (isNaN(t) || t <= 0) { setError('Please enter a valid target amount.'); return; }
    const c = parseFloat((current || '0').replace(/,/g, ''));
    setError('');
    onSave({ title: title.trim(), icon_name: iconId, target: t, current: isNaN(c) ? 0 : Math.min(c, t) });
    onClose();
  }

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={onClose}>
      <KeyboardAvoidingView style={s.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Animated.View style={[s.backdrop, { opacity: fadeAnim }]}>
          <TouchableWithoutFeedback onPress={onClose}>
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>
        </Animated.View>

        <Animated.View style={[s.sheet, { transform: [{ translateY: slideAnim }] }]}>
          <View style={s.handle} />
          <View style={s.header}>
            <Text style={s.title}>{isEdit ? 'Edit Goal' : 'New Goal'}</Text>
            <Pressable onPress={onClose} style={s.closeBtn} hitSlop={8}>
              <X size={20} color={C.onSurfaceVariant} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>

            {/* Icon selector */}
            <Text style={s.fieldLabel}>Icon</Text>
            <View style={s.iconGrid}>
              {ICONS.map(({ id, Icon }) => {
                const active = iconId === id;
                return (
                  <Pressable
                    key={id}
                    style={[s.iconOption, active && s.iconOptionActive]}
                    onPress={() => setIconId(id)}
                  >
                    <Icon size={20} color={active ? '#fff' : C.onSurfaceVariant} />
                  </Pressable>
                );
              })}
            </View>

            {/* Goal name */}
            <Text style={s.fieldLabel}>Goal Name</Text>
            <TextInput
              style={s.input}
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Japan Trip, New MacBook..."
              placeholderTextColor={C.outline}
              returnKeyType="next"
            />

            {/* Target amount */}
            <Text style={s.fieldLabel}>Target Amount</Text>
            <View style={s.amountRow}>
              <Text style={s.peso}>₱</Text>
              <TextInput
                style={s.amountInput}
                value={target}
                onChangeText={t => setTarget(t.replace(/[^0-9.]/g, ''))}
                placeholder="0.00"
                placeholderTextColor={C.outline}
                keyboardType="decimal-pad"
                returnKeyType="next"
              />
            </View>

            {/* Current saved */}
            <Text style={s.fieldLabel}>
              Already Saved <Text style={s.optional}>(optional)</Text>
            </Text>
            <View style={s.amountRow}>
              <Text style={s.peso}>₱</Text>
              <TextInput
                style={s.amountInput}
                value={current}
                onChangeText={t => setCurrent(t.replace(/[^0-9.]/g, ''))}
                placeholder="0.00"
                placeholderTextColor={C.outline}
                keyboardType="decimal-pad"
                returnKeyType="done"
                onSubmitEditing={Keyboard.dismiss}
              />
            </View>

            {!!error && <Text style={s.error}>{error}</Text>}

            <Pressable
              style={({ pressed }) => [s.saveBtn, pressed && { opacity: 0.85 }]}
              onPress={handleSave}
            >
              <Check size={16} color="#fff" />
              <Text style={s.saveBtnText}>{isEdit ? 'Save Changes' : 'Create Goal'}</Text>
            </Pressable>

            <View style={{ height: 16 }} />
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay:  { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    backgroundColor: C.surfaceLowest, borderTopLeftRadius: 28, borderTopRightRadius: 28,
    paddingTop: 12, maxHeight: '88%',
    shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 24, shadowOffset: { width: 0, height: -8 }, elevation: 20,
  },
  handle: { width: 40, height: 4, borderRadius: 999, backgroundColor: C.surfaceHigh, alignSelf: 'center', marginBottom: 12 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 16 },
  title:  { fontSize: 18, fontWeight: '800', color: C.onSurface },
  closeBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: C.surfaceLow, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 20 },
  fieldLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 0.5, color: C.onSurfaceVariant, marginBottom: 10, textTransform: 'uppercase' },
  optional:   { fontWeight: '400', textTransform: 'none', color: C.outline },
  iconGrid:   { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  iconOption: { width: 44, height: 44, borderRadius: 12, backgroundColor: C.surfaceLow, alignItems: 'center', justifyContent: 'center' },
  iconOptionActive: { backgroundColor: C.primary },
  input: { backgroundColor: C.surfaceLow, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, fontSize: 14, fontWeight: '500', color: C.onSurface, marginBottom: 20 },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.surfaceLow, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 20 },
  peso:       { fontSize: 16, fontWeight: '700', color: C.onSurfaceVariant },
  amountInput:{ flex: 1, fontSize: 18, fontWeight: '700', color: C.onSurface, padding: 0 },
  error:      { fontSize: 13, color: C.error, fontWeight: '600', marginBottom: 12 },
  saveBtn:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: C.primary, borderRadius: 16, paddingVertical: 16, shadowColor: C.primary, shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
  saveBtnText:{ fontSize: 16, fontWeight: '800', color: '#fff', letterSpacing: 0.5 },
});
