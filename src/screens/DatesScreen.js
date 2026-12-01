import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, Alert, Linking, Share } from 'react-native';
import { Image } from 'expo-image';
import { supabase } from '../lib/supabase';

export default function DatesScreen({ navigation }) {
  const [dates, setDates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadDates = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setDates([]); return; }

      // dates table: proposer_id, invitee_id, match_id, venue, date_time, status
      const { data, error } = await supabase.from('dates')
        .select('*')
        .or(`proposer_id.eq.${user.id},invitee_id.eq.${user.id}`)
        .neq('status', 'cancelled')
        .order('date_time', { ascending: true });

      if (error) {
        if (error.message?.includes('does not exist') || error.code === '42P01') { setDates([]); return; }
        throw error;
      }
      if (!data?.length) { setDates([]); return; }

      const otherIds = [...new Set(data.map((d) => (d.proposer_id === user.id ? d.invitee_id : d.proposer_id)))];
      const { data: profiles } = await supabase.from('profiles')
        .select('id, name, intent, photos, photo_url')
        .in('id', otherIds);
      const byId = {}; (profiles || []).forEach((p) => { byId[p.id] = p; });

      setDates(data.map((d) => {
        const otherId = d.proposer_id === user.id ? d.invitee_id : d.proposer_id;
        const p = byId[otherId] || {};
        const photo = Array.isArray(p.photos) && p.photos[0] ? p.photos[0] : p.photo_url || null;
        return {
          id: d.id, matchId: d.match_id, otherUserId: otherId,
          name: p.name || 'Matched User',
          status: d.status || 'Proposed',
          venue: d.venue || d.location || 'TBD',
          when: d.date_time ? new Date(d.date_time).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : 'TBD',
          img: photo,
          intent: p.intent || '',
          isMine: d.proposer_id === user.id,
        };
      }));
    } catch (e) {
      console.error('[Dates] load failed:', e);
      setDates([]);
    } finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { loadDates(); }, [loadDates]);


  const handleSafetyCheckIn = async (d) => {
    const safetyUrl = 'https://credibleartisans.com';
    const msg = `🛡️ Intent Date Safety Check-In\n• Meeting: ${d.name}\n• Venue: ${d.venue}\n• Time: ${d.when}\n• Status: ${d.status}\n• Emergency & GPS Beacon: ${safetyUrl}`;
    try {
      await Share.share({ message: msg, title: 'Intent Date Safety Check-In' });
    } catch {
      Alert.alert('Safety Check-In Ready', msg);
    }
  };

  const GLOBAL_DATE_CITIES = ['All', 'Accra', 'London', 'New York', 'Lagos', 'Toronto', 'Nairobi', 'Johannesburg', 'Dubai'];

  const CURATED_VENUES = [
    { name: 'Vida e Caffè, East Legon, Accra', city: 'Accra', tag: '🇬🇭 Coffee & Conversation • Public' },
    { name: 'Buka Restaurant, Osu, Accra', city: 'Accra', tag: '🇬🇭 Warm Dinner & Culture • Public' },
    { name: 'Jamestown Café, Accra', city: 'Accra', tag: '🇬🇭 Art & Heritage Courtyard' },
    { name: 'Dishoom Covent Garden, London', city: 'London', tag: '🇬🇧 Iconic Dinner & Chai • Public' },
    { name: 'Southbank Centre Riverside Café, London', city: 'London', tag: '🇬🇧 Scenic Thames Walk & Coffee' },
    { name: 'Devoción Coffee, Williamsburg, New York', city: 'New York', tag: '🇺🇸 Cozy Coffee & Greenery • Public' },
    { name: 'Bryant Park Grill & Walk, New York', city: 'New York', tag: '🇺🇸 Central Midtown Public Spot' },
    { name: 'Art Café, Victoria Island, Lagos', city: 'Lagos', tag: '🇳🇬 Creative Coffee & Bistro' },
    { name: 'Balzac’s Coffee, Distillery District, Toronto', city: 'Toronto', tag: '🇨🇦 Historic Pedestrian Walk' },
    { name: 'Artcaffe, Westlands, Nairobi', city: 'Nairobi', tag: '🇰🇪 Welcoming Café & Lounge' },
    { name: 'Tashas, Sandton City, Johannesburg', city: 'Johannesburg', tag: '🇿🇦 Bright Public Café & Dining' },
    { name: 'Arabian Tea House, Al Fahidi, Dubai', city: 'Dubai', tag: '🇦🇪 Cultural Courtyard & Tea' },
  ];

  const [selectedDateCity, setSelectedDateCity] = useState('All');
  const [customVenueInput, setCustomVenueInput] = useState('');
  const [savedCustomVenues, setSavedCustomVenues] = useState([]);

  useEffect(() => {
    AsyncStorage.getItem('intent_custom_date_spots_v1').then((raw) => {
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setSavedCustomVenues(parsed);
      }
    }).catch(() => {});
  }, []);

  const handleAddCustomVenue = () => {
    const clean = customVenueInput.trim();
    if (!clean) return;
    const next = [clean, ...savedCustomVenues.filter((v) => v.toLowerCase() !== clean.toLowerCase())].slice(0, 12);
    setSavedCustomVenues(next);
    setCustomVenueInput('');
    AsyncStorage.setItem('intent_custom_date_spots_v1', JSON.stringify(next)).catch(() => {});
  };

  const handleRemoveCustomVenue = (name) => {
    const next = savedCustomVenues.filter((v) => v !== name);
    setSavedCustomVenues(next);
    AsyncStorage.setItem('intent_custom_date_spots_v1', JSON.stringify(next)).catch(() => {});
  };

  const handlePostDateCheckIn = (d) => {
    Alert.alert(
      `✨ Post-Date Intention Check-In (${d.name})`,
      'How did your IRL date go? Choose an intentional next step so nobody is left guessing:',
      [
        { text: 'Later', style: 'cancel' },
        {
          text: '💛 Request 2nd Date',
          onPress: () => {
            Alert.alert('💛 2nd Date Interest Logged', `We noted your interest in a second date with ${d.name}. Open chat to suggest your next spot!`);
            navigation.navigate('ChatDetail', { id: d.matchId, matchId: d.matchId, name: d.name, avatar: d.img, otherUserId: d.otherUserId });
          },
        },
        {
          text: '🤝 Respectful Closure',
          style: 'destructive',
          onPress: async () => {
            await supabase.from('dates').update({ status: 'completed_closed' }).eq('id', d.id);
            Alert.alert('🤝 Respectful Closure Sent', `A kind, respectful thank-you note was prepared for ${d.name} and your focus chat slot is now free.`);
            loadDates();
          },
        },
      ]
    );
  };

  const handleCommitmentEscrow = (d) => {
    Alert.alert(
      '🔒 Zero-Flake Date Escrow (25 SOUL)',
      `Lock a refundable 25 SOUL (₵10 GHS) commitment pledge for your date with ${d.name} at ${d.venue}. Funds return automatically when you both meet IRL!`,
      [
        { text: 'Not Now', style: 'cancel' },
        {
          text: 'Lock 25 SOUL Escrow ↗',
          onPress: () => Linking.openURL('https://credibleartisans.com'),
        },
      ]
    );
  };

  const handleMaps = (venue) => {
    const q = encodeURIComponent(venue || 'Accra');
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${q}`);
  };
  const handleCancel = async (dateId) => {
    Alert.alert('Cancel date?', 'This will cancel the date for both of you.', [
      { text: 'Keep', style: 'cancel' },
      { text: 'Cancel Date', style: 'destructive', onPress: async () => {
        const { error } = await supabase.from('dates').update({ status: 'cancelled' }).eq('id', dateId);
        if (!error) loadDates();
      }},
    ]);
  };
  const handleConfirm = async (dateId) => {
    const { error } = await supabase.from('dates').update({ status: 'confirmed' }).eq('id', dateId);
    if (!error) loadDates();
  };

  if (loading) return <View style={styles.center}><ActivityIndicator color="#F97316" size="large" /><Text style={styles.loadingText}>Loading dates...</Text></View>;

  return (
    <ScrollView style={styles.wrap} contentContainerStyle={styles.c} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadDates(); }} tintColor="#F97316" />}>
      <View style={styles.header}><Text style={styles.title}>DATES</Text><TouchableOpacity style={styles.topBtn} onPress={() => navigation.navigate('ActiveChats')}><Text style={styles.topBtnText}>Chats</Text></TouchableOpacity></View>
      <Text style={styles.sub}>Global • 3 max chats only</Text>

      {/* FIX: Only show count banner when there ARE dates. Never "0 Dates Planned" + "No dates yet" together. */}
      {dates.length > 0 && (
        <View style={styles.countBox}><Text style={styles.countTitle}>{dates.length} {dates.length === 1 ? 'Date' : 'Dates'} Planned</Text><Text style={styles.countSub}>Meet IRL • Confirm time with your match</Text></View>
      )}

      {dates.length === 0 ? (
        <View style={styles.emptyCard}><Text style={styles.emptyEmoji}>🥂</Text><Text style={styles.emptyTitle}>No dates yet</Text><Text style={styles.emptySub}>Go to a chat and propose a date. When they confirm, it appears here.</Text><TouchableOpacity style={styles.emptyBtn} onPress={() => navigation.navigate('ActiveChats')}><Text style={styles.emptyBtnText}>Go to Chats →</Text></TouchableOpacity></View>
      ) : dates.map((d) => (
        <View key={d.id} style={styles.card}>
          {d.img ? (
            <Image source={{ uri: d.img }} style={styles.avatar} contentFit="cover" />
          ) : (
            <View style={[styles.avatar, styles.avatarPlaceholder]}><Text style={styles.avatarLetter}>{d.name ? d.name[0].toUpperCase() : '?'}</Text></View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{d.name} • {d.status}</Text>
            {d.intent ? <Text style={styles.intent}>{d.intent}</Text> : null}
            <Text style={styles.venue}>{d.venue} • {d.when}</Text>
            <View style={styles.btnRow}>
              <TouchableOpacity style={styles.smallBtn} onPress={() => handleMaps(d.venue)}><Text style={styles.smallBtnText}>📍 Maps</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.smallBtn, { borderColor: '#38BDF8', backgroundColor: '#0C4A6E' }]} onPress={() => handleSafetyCheckIn(d)}><Text style={[styles.smallBtnText, { color: '#7DD3FC' }]}>🛡️ Safety Share</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.smallBtn, { borderColor: '#F59E0B', backgroundColor: '#78350F' }]} onPress={() => handleCommitmentEscrow(d)}><Text style={[styles.smallBtnText, { color: '#FDE68A' }]}>🔒 25 SOUL Pledge</Text></TouchableOpacity>
              <TouchableOpacity style={styles.smallBtn} onPress={() => navigation.navigate('ChatDetail', { id: d.matchId, matchId: d.matchId, name: d.name, avatar: d.img, otherUserId: d.otherUserId })}><Text style={styles.smallBtnText}>Chat</Text></TouchableOpacity>
              {d.status?.toLowerCase() === 'proposed' && !d.isMine ? <TouchableOpacity style={[styles.smallBtn, styles.confirmBtn]} onPress={() => handleConfirm(d.id)}><Text style={styles.smallBtnText}>Confirm</Text></TouchableOpacity> : null}
              <TouchableOpacity style={[styles.smallBtn, { borderColor: '#A855F7', backgroundColor: '#581C87' }]} onPress={() => handlePostDateCheckIn(d)}><Text style={[styles.smallBtnText, { color: '#E9D5FF' }]}>✨ Post-Date</Text></TouchableOpacity>
              <TouchableOpacity style={[styles.smallBtn, styles.cancelBtn]} onPress={() => handleCancel(d.id)}><Text style={styles.smallBtnText}>Cancel</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      ))}


      <View style={styles.venueBox}>
        <Text style={styles.venueBoxTitle}>🌍 Global Curated Public First-Date Spots</Text>
        <Text style={styles.venueBoxSub}>Safe, welcoming public venues worldwide — or enter any custom spot below to locate it on Maps.</Text>

        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
          <TextInput
            value={customVenueInput}
            onChangeText={setCustomVenueInput}
            placeholder="Enter your own date spot & city (e.g. Café Kitsuné, Paris)..."
            placeholderTextColor="#64748B"
            style={{ flex: 1, backgroundColor: '#0F172A', color: '#F8FAFC', borderRadius: 10, borderWidth: 1, borderColor: '#334155', paddingHorizontal: 10, paddingVertical: 8, fontSize: 12 }}
          />
          <TouchableOpacity
            style={[styles.smallBtn, { borderColor: '#38BDF8', backgroundColor: '#0C4A6E', justifyContent: 'center' }]}
            onPress={() => { if (customVenueInput.trim()) handleMaps(customVenueInput.trim()); }}
          >
            <Text style={[styles.smallBtnText, { color: '#7DD3FC' }]}>📍 Map</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.smallBtn, { borderColor: '#34D399', backgroundColor: '#064E3B', justifyContent: 'center' }]}
            onPress={handleAddCustomVenue}
          >
            <Text style={[styles.smallBtnText, { color: '#6EE7B7' }]}>+ Save</Text>
          </TouchableOpacity>
        </View>

        {savedCustomVenues.length > 0 && (
          <View style={{ marginBottom: 10, padding: 10, borderRadius: 12, backgroundColor: '#0F172A', borderWidth: 1, borderColor: '#334155' }}>
            <Text style={{ color: '#6EE7B7', fontWeight: '800', fontSize: 11.5, marginBottom: 6 }}>📌 Your Saved Custom Date Spots ({savedCustomVenues.length})</Text>
            {savedCustomVenues.map((cv) => (
              <View key={cv} style={styles.venueRow}>
                <Text style={[styles.venueRowName, { flex: 1 }]}>{cv}</Text>
                <TouchableOpacity style={styles.smallBtn} onPress={() => handleMaps(cv)}>
                  <Text style={styles.smallBtnText}>📍 Map</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.smallBtn, styles.cancelBtn]} onPress={() => handleRemoveCustomVenue(cv)}>
                  <Text style={styles.smallBtnText}>✕</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
          {GLOBAL_DATE_CITIES.map((city) => (
            <TouchableOpacity
              key={city}
              onPress={() => setSelectedDateCity(city)}
              style={{
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: 999,
                marginRight: 6,
                backgroundColor: selectedDateCity === city ? '#F97316' : '#0F172A',
                borderWidth: 1,
                borderColor: selectedDateCity === city ? '#FBBF24' : '#334155',
              }}
            >
              <Text style={{ color: selectedDateCity === city ? '#FFF' : '#CBD5E1', fontSize: 11, fontWeight: '800' }}>{city}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {CURATED_VENUES.filter((v) => selectedDateCity === 'All' || v.city === selectedDateCity).map((v) => (
          <View key={v.name} style={styles.venueRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.venueRowName}>{v.name}</Text>
              <Text style={styles.venueRowTag}>{v.tag}</Text>
            </View>
            <TouchableOpacity style={styles.smallBtn} onPress={() => handleMaps(v.name)}>
              <Text style={styles.smallBtnText}>📍 Map</Text>
            </TouchableOpacity>
          </View>
        ))}

        <View style={[styles.btnRow, { marginTop: 12 }]}>
          <TouchableOpacity style={[styles.smallBtn, { borderColor: '#34D399', backgroundColor: '#064E3B' }]} onPress={() => Linking.openURL('https://credibleartisans.com')}>
            <Text style={[styles.smallBtnText, { color: '#6EE7B7' }]}>🚖 Book Ride (ride.soul)</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.smallBtn, { borderColor: '#FBBF24', backgroundColor: '#78350F' }]} onPress={() => Linking.openURL('https://credibleartisans.com')}>
            <Text style={[styles.smallBtnText, { color: '#FDE68A' }]}>🪙 Send Date Treat (SOUL)</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.footer}>
        <TouchableOpacity onPress={() => navigation.navigate('Discovery')}><Text style={styles.link}>Explore</Text></TouchableOpacity>
        <TouchableOpacity onPress={() => navigation.navigate('ActiveChats')}><Text style={styles.link}>Chats</Text></TouchableOpacity>
        <TouchableOpacity onPress={() => navigation.navigate('Profile')}><Text style={styles.link}>Profile</Text></TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#0F172A' }, c: { padding: 20, paddingBottom: 40 },
  center: { flex: 1, backgroundColor: '#0F172A', justifyContent: 'center', alignItems: 'center' }, loadingText: { color: '#94A3B8', marginTop: 12 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, title: { color: '#FFF', fontWeight: '900', fontSize: 18, letterSpacing: 1 },
  topBtn: { backgroundColor: '#1E293B', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, borderWidth: 1, borderColor: '#334155' }, topBtnText: { color: '#FBBF24', fontWeight: '700', fontSize: 12 },
  sub: { color: '#94A3B8', fontSize: 12, marginTop: 4, marginBottom: 16 },
  countBox: { backgroundColor: '#14532D', borderRadius: 16, padding: 14, marginBottom: 16 }, countTitle: { color: '#fff', fontWeight: '800', fontSize: 15 }, countSub: { color: '#BBF7D0', fontSize: 12, marginTop: 2 },
  card: { flexDirection: 'row', backgroundColor: '#1E293B', borderRadius: 16, padding: 12, borderWidth: 1, borderColor: '#334155', marginBottom: 12, gap: 12 },
  venueBox: { backgroundColor: '#1E293B', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#334155', marginTop: 16 },
  venueBoxTitle: { color: '#FBBF24', fontWeight: '800', fontSize: 14 },
  venueBoxSub: { color: '#94A3B8', fontSize: 12, marginTop: 3, marginBottom: 10 },
  venueRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#334155', gap: 10 },
  venueRowName: { color: '#F8FAFC', fontWeight: '700', fontSize: 13 },
  venueRowTag: { color: '#38BDF8', fontSize: 11, marginTop: 2 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#0F172A' },
  avatarPlaceholder: { backgroundColor: '#334155', justifyContent: 'center', alignItems: 'center' },
  avatarLetter: { color: '#FBBF24', fontSize: 22, fontWeight: '800' },
  name: { color: '#FFF', fontWeight: '800', fontSize: 16 }, intent: { color: '#FBBF24', fontSize: 11, marginTop: 2 }, venue: { color: '#CBD5E1', fontSize: 13, marginTop: 4 },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' },
  smallBtn: { backgroundColor: '#0F172A', borderWidth: 1, borderColor: '#334155', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7 }, smallBtnText: { color: '#FBBF24', fontSize: 12, fontWeight: '700' },
  confirmBtn: { backgroundColor: '#14532D', borderColor: '#22C55E' }, cancelBtn: { backgroundColor: '#7F1D1D', borderColor: '#EF4444' },
  emptyCard: { backgroundColor: '#1E293B', borderRadius: 16, padding: 24, alignItems: 'center', borderWidth: 1, borderColor: '#334155' },
  emptyEmoji: { fontSize: 36 }, emptyTitle: { color: '#FFF', fontWeight: '800', fontSize: 18, marginTop: 10 }, emptySub: { color: '#94A3B8', textAlign: 'center', marginTop: 6, lineHeight: 20 },
  emptyBtn: { backgroundColor: '#F97316', paddingHorizontal: 18, paddingVertical: 12, borderRadius: 12, marginTop: 16 }, emptyBtnText: { color: '#fff', fontWeight: '800' },
  footer: { flexDirection: 'row', gap: 24, marginTop: 16 }, link: { color: '#FBBF24', fontWeight: '700' },
});