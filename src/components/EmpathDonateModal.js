import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Modal,
  ScrollView,
  SafeAreaView,
  TextInput,
  Alert,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PRISM_CURRENCIES, formatPrismAmount } from '../data/prismCurrencies';

const DONATION_PRESETS = [
  { id: 'p1', usd: 5, label: '🌱 Supporter', desc: "Sponsors 1 survivor's monthly community access" },
  { id: 'p2', usd: 15, label: '🛡️ Guardian', desc: 'Funds a trauma-informed recovery workshop' },
  { id: 'p3', usd: 50, label: '👑 Champion', desc: 'Subsidizes 1-on-1 counseling for survivors in need' },
];

export default function EmpathDonateModal({ visible, onClose }) {
  const [selectedPreset, setSelectedPreset] = useState(DONATION_PRESETS[0]);
  const [customUsd, setCustomUsd] = useState('');
  const [currency, setCurrency] = useState('GHS');
  const [showCurrencyList, setShowCurrencyList] = useState(false);

  const getFinalUsdAmount = () => {
    const parsed = parseFloat(customUsd);
    return !isNaN(parsed) && parsed > 0 ? parsed : selectedPreset.usd;
  };

  const handleEcosystemDonation = () => {
    const usdAmount = getFinalUsdAmount();
    const displayAmt = formatPrismAmount(usdAmount, currency);
    const soulAmount = Math.round(usdAmount * 37.5);
    const giveUrl = `https://credibleartisans.com{soulAmount}&currency=${encodeURIComponent(currency)}`;

    Alert.alert(
      '🪙 Sovereign Ecosystem Donation (0% Fees)',
      `Sending ${displayAmt} (${soulAmount} SOUL) via SoulPay & give.soul with 0% platform fees. Every cedi & SOUL goes directly to survivor support.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Open give.soul / SoulPay ↗',
          onPress: () => {
            Linking.openURL(giveUrl);
            onClose();
          },
        },
      ]
    );
  };

  const activeCurrencyObj = PRISM_CURRENCIES.find((c) => c.code === currency) || PRISM_CURRENCIES[0];

  return (
    <Modal visible={visible} animationType="fade" transparent={true}>
      <View style={styles.overlay}>
        <SafeAreaView style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>💛 SUPPORT EMPATH &amp; SURVIVOR FUND</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color="#94A3B8" />
            </TouchableOpacity>
          </View>

          <View style={styles.pegBadge}>
            <Text style={styles.pegText}>🪙 Powered by SoulPay &amp; give.soul • ₵1.00 GHS = 2.5 SOUL • 0% Fees</Text>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            <Text style={styles.label}>1. Select Currency (Prism App Store — 29 Currencies)</Text>
            <TouchableOpacity onPress={() => setShowCurrencyList((v) => !v)} style={styles.currencySelector}>
              <Text style={styles.currencySelectorText}>{activeCurrencyObj.label}</Text>
              <Text style={{ color: '#FBBF24', fontWeight: '800', fontSize: 12 }}>{showCurrencyList ? 'Hide ▲' : 'Change ▼'}</Text>
            </TouchableOpacity>

            {showCurrencyList && (
              <View style={styles.currencyGrid}>
                {PRISM_CURRENCIES.map((c) => (
                  <TouchableOpacity
                    key={c.code}
                    onPress={() => { setCurrency(c.code); setShowCurrencyList(false); }}
                    style={[styles.currencyChip, currency === c.code && styles.currencyChipActive]}
                  >
                    <Text style={[styles.currencyChipText, currency === c.code && { color: '#022C22' }]}>{c.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <Text style={[styles.label, { marginTop: 14 }]}>2. Choose Impact Tier</Text>
            {DONATION_PRESETS.map((p) => {
              const active = !customUsd && selectedPreset.id === p.id;
              return (
                <TouchableOpacity
                  key={p.id}
                  onPress={() => { setSelectedPreset(p); setCustomUsd(''); }}
                  style={[styles.presetCard, active && styles.presetCardActive]}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={styles.presetTitle}>{p.label}</Text>
                    <Text style={styles.presetPrice}>{formatPrismAmount(p.usd, currency)}</Text>
                  </View>
                  <Text style={styles.presetDesc}>{p.desc}</Text>
                </TouchableOpacity>
              );
            })}

            <Text style={[styles.label, { marginTop: 12 }]}>Or Enter Custom Amount (USD Base Equivalent)</Text>
            <TextInput
              value={customUsd}
              onChangeText={setCustomUsd}
              keyboardType="numeric"
              placeholder="e.g. 10"
              placeholderTextColor="#64748B"
              style={styles.input}
            />

            <TouchableOpacity style={styles.donateBtn} onPress={handleEcosystemDonation}>
              <Text style={styles.donateBtnText}>
                🪙 Donate {formatPrismAmount(getFinalUsdAmount(), currency)} via SoulPay / give.soul
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(2, 6, 23, 0.88)', justifyContent: 'center', padding: 16 },
  card: { backgroundColor: '#0F172A', borderRadius: 20, borderWidth: 1, borderColor: '#334155', maxHeight: '90%', overflow: 'hidden' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#1E293B' },
  title: { color: '#FBBF24', fontWeight: '900', fontSize: 14 },
  closeBtn: { padding: 4 },
  pegBadge: { backgroundColor: '#064E3B', paddingVertical: 8, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: '#10B981' },
  pegText: { color: '#6EE7B7', fontSize: 11.5, fontWeight: '800', textAlign: 'center' },
  body: { padding: 16 },
  label: { color: '#CBD5E1', fontSize: 12, fontWeight: '800', marginBottom: 6 },
  currencySelector: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#1E293B', borderWidth: 1, borderColor: '#38BDF8', borderRadius: 12, padding: 12 },
  currencySelectorText: { color: '#F8FAFC', fontWeight: '800', fontSize: 13 },
  currencyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8, backgroundColor: '#020617', padding: 10, borderRadius: 12, borderWidth: 1, borderColor: '#334155' },
  currencyChip: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 8, backgroundColor: '#1E293B', borderWidth: 1, borderColor: '#334155' },
  currencyChipActive: { backgroundColor: '#34D399', borderColor: '#6EE7B7' },
  currencyChipText: { color: '#E2E8F0', fontSize: 11, fontWeight: '700' },
  presetCard: { backgroundColor: '#1E293B', borderRadius: 14, padding: 12, borderWidth: 1, borderColor: '#334155', marginBottom: 8 },
  presetCardActive: { borderColor: '#FBBF24', backgroundColor: '#1E1B4B' },
  presetTitle: { color: '#FFF', fontWeight: '800', fontSize: 14 },
  presetPrice: { color: '#34D399', fontWeight: '900', fontSize: 14 },
  presetDesc: { color: '#94A3B8', fontSize: 12, marginTop: 4 },
  input: { backgroundColor: '#1E293B', color: '#FFF', borderRadius: 12, borderWidth: 1, borderColor: '#334155', padding: 12, fontSize: 14 },
  donateBtn: { backgroundColor: '#10B981', borderRadius: 14, padding: 15, alignItems: 'center', marginTop: 16 },
  donateBtnText: { color: '#022C22', fontWeight: '900', fontSize: 14 },
});
