import React, { useRef, useState } from 'react';
import {
  Animated, Dimensions, KeyboardAvoidingView, Platform,
  Pressable, StatusBar, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { CheckCircle2, TrendingUp, Wallet, PieChart } from 'lucide-react-native';
import { setSetting } from '@/services/db';
import { useTheme } from '@/theme';

const { width: SW } = Dimensions.get('window');

type Step = 0 | 1 | 2;

export default function OnboardingScreen() {
  const C = useTheme();
  const [step, setStep] = useState<Step>(0);
  const [name, setName] = useState('');
  const slideAnim = useRef(new Animated.Value(0)).current;

  function goNext(nextStep: Step) {
    Animated.timing(slideAnim, { toValue: -SW, duration: 260, useNativeDriver: true }).start(() => {
      setStep(nextStep);
      slideAnim.setValue(SW);
      Animated.spring(slideAnim, { toValue: 0, bounciness: 3, speed: 16, useNativeDriver: true }).start();
    });
  }

  function finish() {
    setSetting('onboarding_done', '1');
    if (name.trim()) setSetting('user_name', name.trim());
    router.replace('/pulse' as any);
  }

  const s = StyleSheet.create({
    root:      { flex: 1, backgroundColor: C.primaryCard },
    safe:      { flex: 1 },
    slide:     { flex: 1, paddingHorizontal: 32, justifyContent: 'center' },
    icon:      { width: 72, height: 72, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center', marginBottom: 32 },
    tag:       { fontSize: 10, fontWeight: '800', letterSpacing: 2.5, color: 'rgba(255,255,255,0.55)', textTransform: 'uppercase', marginBottom: 16 },
    title:     { fontSize: 38, fontWeight: '900', color: '#ffffff', letterSpacing: -1, lineHeight: 44, marginBottom: 16 },
    body:      { fontSize: 16, fontWeight: '400', color: 'rgba(255,255,255,0.75)', lineHeight: 24, marginBottom: 48 },
    featureRow:{ flexDirection: 'row', gap: 12, marginBottom: 8 },
    featureIcon:{ width: 36, height: 36, borderRadius: 11, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
    featureText:{ flex: 1, fontSize: 13, fontWeight: '600', color: 'rgba(255,255,255,0.85)', lineHeight: 20, paddingTop: 8 },
    inputLabel: { fontSize: 13, fontWeight: '700', color: 'rgba(255,255,255,0.7)', marginBottom: 12, letterSpacing: 0.5 },
    input:      { backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 16, paddingHorizontal: 18, paddingVertical: 16, fontSize: 20, fontWeight: '700', color: '#ffffff', marginBottom: 48 },
    btn:        { backgroundColor: '#ffffff', borderRadius: 16, paddingVertical: 17, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
    btnPressed: { opacity: 0.9 },
    btnText:    { fontSize: 15, fontWeight: '800', color: C.primaryCard, letterSpacing: 0.5 },
    btnSub:     { fontSize: 13, fontWeight: '500', color: 'rgba(255,255,255,0.55)', textAlign: 'center', marginTop: 16 },
    dots:       { flexDirection: 'row', gap: 8, justifyContent: 'center', paddingBottom: 32 },
    dot:        { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.25)' },
    dotActive:  { backgroundColor: '#ffffff', width: 24 },
  });

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" backgroundColor={C.primaryCard} />
      <SafeAreaView style={s.safe} edges={['top', 'bottom']}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Animated.View style={[s.slide, { transform: [{ translateX: slideAnim }] }]}>

            {step === 0 && (
              <>
                <View style={s.icon}><TrendingUp size={32} color="#ffffff" /></View>
                <Text style={s.tag}>Welcome to</Text>
                <Text style={s.title}>{'Nocturnal\nPulse'}</Text>
                <Text style={s.body}>
                  Your personal finance command center. Track every peso, set goals, and take control of your financial future.
                </Text>
                <View style={{ gap: 14, marginBottom: 48 }}>
                  <View style={s.featureRow}>
                    <View style={s.featureIcon}><Wallet size={16} color="#ffffff" /></View>
                    <Text style={s.featureText}>Track income & expenses across all categories</Text>
                  </View>
                  <View style={s.featureRow}>
                    <View style={s.featureIcon}><PieChart size={16} color="#ffffff" /></View>
                    <Text style={s.featureText}>Visualize spending with beautiful charts</Text>
                  </View>
                  <View style={s.featureRow}>
                    <View style={s.featureIcon}><CheckCircle2 size={16} color="#ffffff" /></View>
                    <Text style={s.featureText}>Set savings goals and watch them grow</Text>
                  </View>
                </View>
                <Pressable style={({ pressed }) => [s.btn, pressed && s.btnPressed]} onPress={() => goNext(1)}>
                  <Text style={s.btnText}>Get Started</Text>
                </Pressable>
              </>
            )}

            {step === 1 && (
              <>
                <View style={s.icon}><CheckCircle2 size={32} color="#ffffff" /></View>
                <Text style={s.tag}>Quick Setup</Text>
                <Text style={s.title}>{'What should\nwe call you?'}</Text>
                <Text style={s.body}>Your name personalizes your experience. You can change this any time.</Text>
                <Text style={s.inputLabel}>YOUR NAME</Text>
                <TextInput
                  style={s.input}
                  value={name}
                  onChangeText={setName}
                  placeholder="e.g. Alex"
                  placeholderTextColor="rgba(255,255,255,0.35)"
                  autoFocus
                  returnKeyType="next"
                  onSubmitEditing={() => goNext(2)}
                />
                <Pressable style={({ pressed }) => [s.btn, pressed && s.btnPressed]} onPress={() => goNext(2)}>
                  <Text style={s.btnText}>{name.trim() ? 'Continue' : 'Skip'}</Text>
                </Pressable>
              </>
            )}

            {step === 2 && (
              <>
                <View style={s.icon}><CheckCircle2 size={32} color="#ffffff" /></View>
                <Text style={s.tag}>All Set{name.trim() ? `, ${name.trim()}` : ''}!</Text>
                <Text style={s.title}>{'You\'re ready\nto go'}</Text>
                <Text style={s.body}>
                  Start by adding your first transaction. Explore the Pulse dashboard to see your financial health at a glance.
                </Text>
                <View style={{ gap: 14, marginBottom: 48 }}>
                  <View style={s.featureRow}>
                    <View style={s.featureIcon}><TrendingUp size={16} color="#ffffff" /></View>
                    <Text style={s.featureText}>Tap Ledger to log your first transaction</Text>
                  </View>
                  <View style={s.featureRow}>
                    <View style={s.featureIcon}><PieChart size={16} color="#ffffff" /></View>
                    <Text style={s.featureText}>Visit Charts to see your spending breakdown</Text>
                  </View>
                </View>
                <Pressable style={({ pressed }) => [s.btn, pressed && s.btnPressed]} onPress={finish}>
                  <Text style={s.btnText}>Enter Nocturnal Pulse</Text>
                </Pressable>
              </>
            )}

          </Animated.View>

          {/* Step dots */}
          <View style={s.dots}>
            {([0, 1, 2] as Step[]).map(i => (
              <View key={i} style={[s.dot, step === i && s.dotActive]} />
            ))}
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}
