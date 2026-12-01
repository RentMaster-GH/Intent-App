import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, Dimensions, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import PhotoViewer from './PhotoViewer';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = SCREEN_WIDTH - 32;
const CARD_HEIGHT = 520;

export default function ProfileCard({ profile, onLike, onPass }) {
  const [photoIndex, setPhotoIndex] = useState(0);
  const [viewerVisible, setViewerVisible] = useState(false);
  const [playingVoiceIntro, setPlayingVoiceIntro] = useState(false);
  const [myTags, setMyTags] = useState([]);
  const audioObjRef = React.useRef(null);

  useEffect(() => {
    AsyncStorage.getItem('intent_profile_values_v1').then((raw) => {
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.selectedTags)) setMyTags(parsed.selectedTags);
      }
    }).catch(() => {});
  }, []);

  const toggleVoiceIntro = () => {
    if (playingVoiceIntro) {
      try { audioObjRef.current?.pause(); } catch {}
      setPlayingVoiceIntro(false);
      return;
    }
    setPlayingVoiceIntro(true);
    const realAudio = profile?.voiceAudioUrl || profile?.voice_audio_url;
    if (realAudio && Platform.OS === 'web' && typeof window !== 'undefined') {
      try {
        const a = new window.Audio(realAudio);
        audioObjRef.current = a;
        a.onended = () => setPlayingVoiceIntro(false);
        a.onerror = () => setPlayingVoiceIntro(false);
        a.play();
        return;
      } catch {}
    }
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          [440, 523.25, 659.25, 587.33].forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0.05, ctx.currentTime + idx * 0.25);
            gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + idx * 0.25 + 0.24);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(ctx.currentTime + idx * 0.25);
            osc.stop(ctx.currentTime + idx * 0.25 + 0.25);
          });
        }
      }
    } catch {}
    setTimeout(() => setPlayingVoiceIntro(false), 4500);
  };

  const commStyleLabel = useMemo(() => {
    if (!profile) return '🟢 Direct & Calm Communicator';
    return profile.commStyle || profile.comm_style || '🟢 Direct & Calm Communicator';
  }, [profile]);

  const timelineLabel = useMemo(() => {
    if (!profile) return 'Dating to Marry (1–2 yrs)';
    if (profile.timeline) return profile.timeline;
    if (profile.intent && /marriage/i.test(profile.intent)) return 'Marriage Within 1 Yr 💍';
    if (profile.intent && /long-term/i.test(profile.intent)) return 'Dating to Marry (1–2 yrs) 💛';
    return 'Intentional Courtship 🤝';
  }, [profile]);

  const vouchText = useMemo(() => {
    if (!profile) return null;
    if (profile.vouch) return profile.vouch;
    if (profile.verified) return 'Vouched by @kwame • Genuine, respectful & career-driven';
    return 'Community Member • Verified Intent Profile';
  }, [profile]);

  const coreValues = useMemo(() => {
    if (!profile) return [];
    if (Array.isArray(profile.values) && profile.values.length) return profile.values.slice(0, 3);
    const derived = [];
    if (profile.verified) derived.push('🛡️ ID Verified');
    if (profile.intent && /marriage/i.test(profile.intent)) derived.push('💍 Marriage Minded');
    else if (profile.intent && /long-term/i.test(profile.intent)) derived.push('💛 Serious Only');
    else derived.push('🤝 Intentional');
    if (profile.city) derived.push(`📍 ${profile.city} Local`);
    return derived.slice(0, 3);
  }, [profile]);

  const alignmentScore = useMemo(() => {
    if (!profile) return 85;
    let score = 82;
    if (profile.verified) score += 8;
    if (profile.intent && /marriage|long-term|serious/i.test(profile.intent)) score += 6;
    if (profile.bio && profile.bio.length > 18) score += 3;
    return Math.min(99, score);
  }, [profile]);

  // Up to 6 photos. Fallback: photos[] -> img -> avatar_url -> photo_url
  const photos = useMemo(() => {
    if (!profile) return [];
    const raw =
      (Array.isArray(profile.photos) && profile.photos.length > 0 && profile.photos) ||
      [profile.img, profile.avatar_url, profile.photo_url];
    return raw.filter(Boolean).slice(0, 6);
  }, [profile]);

  // Reset to 1/6 when a new person is shown
  useEffect(() => {
    setPhotoIndex(0);
    setViewerVisible(false);
  }, [profile?.id]);

  const nextPhoto = () => setPhotoIndex((i) => Math.min(i + 1, photos.length - 1));
  const prevPhoto = () => setPhotoIndex((i) => Math.max(i - 1, 0));
  const openZoom = () => setViewerVisible(true);

  if (!profile || photos.length === 0) {
    return (
      <View style={[styles.card, styles.emptyCard]}>
        <Text style={styles.emptyText}>No photos yet</Text>
        <Text style={styles.emptySub}>{profile?.name || 'This person'}</Text>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.photoArea}>
        <Image source={{ uri: photos[photoIndex] }} style={styles.photo} resizeMode="contain" />

        {/* Tap zones - BEHIND buttons, zIndex 1 */}
        <View style={styles.tapRow} pointerEvents="box-none">
          <TouchableOpacity style={styles.tapZone} onPress={prevPhoto} activeOpacity={1} />
          <TouchableOpacity style={styles.tapZone} onPress={openZoom} activeOpacity={1} />
          <TouchableOpacity style={styles.tapZone} onPress={nextPhoto} activeOpacity={1} />
        </View>

        {/* Progress bars - tappable, ON TOP */}
        <View style={styles.progressRow}>
          {photos.map((_, i) => (
            <TouchableOpacity key={i} style={styles.progressHit} onPress={() => setPhotoIndex(i)} activeOpacity={0.7}>
              <View style={[styles.progressBar, i === photoIndex && styles.progressBarActive, i < photoIndex && styles.progressBarSeen]} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Count badge */}
        <View style={styles.countBadge}>
          <Ionicons name="images-outline" size={14} color="#FFF" />
          <Text style={styles.countText}>{photoIndex + 1} / {photos.length}</Text>
        </View>

        {/* Prev / Next arrows */}
        {photoIndex > 0 && (
          <TouchableOpacity style={[styles.arrowBtn, styles.arrowLeft]} onPress={prevPhoto} hitSlop={10}>
            <Ionicons name="chevron-back" size={22} color="#FFF" />
          </TouchableOpacity>
        )}
        {photoIndex < photos.length - 1 && (
          <TouchableOpacity style={[styles.arrowBtn, styles.arrowRight]} onPress={nextPhoto} hitSlop={10}>
            <Ionicons name="chevron-forward" size={22} color="#FFF" />
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[styles.voiceBtn, playingVoiceIntro && styles.voiceBtnActive]}
          onPress={toggleVoiceIntro}
          activeOpacity={0.85}
          hitSlop={6}
        >
          <Ionicons name={playingVoiceIntro ? 'stop-circle' : 'volume-high'} size={16} color="#FFF" />
          <Text style={styles.voiceBtnText}>{playingVoiceIntro ? 'Playing Intro (0:15)...' : '🔊 15s Voice Intro'}</Text>
        </TouchableOpacity>

        {/* TAP TO ZOOM - solid orange, zIndex 10, cannot be blocked */}
        <TouchableOpacity style={styles.zoomBtn} onPress={openZoom} activeOpacity={0.8} hitSlop={6}>
          <Ionicons name="expand-outline" size={18} color="#FFF" />
          <Text style={styles.zoomText}>Tap to zoom</Text>
        </TouchableOpacity>

        {/* Info overlay */}
        <View style={styles.infoOverlay} pointerEvents="none">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Text style={styles.name}>{profile.name}{profile.age ? `, ${profile.age}` : ''}</Text>
            {profile.verified ? (
              <View style={styles.verifiedBadge}>
                <Ionicons name="checkmark-circle" size={14} color="#34D399" />
                <Text style={styles.verifiedBadgeText}>Verified</Text>
              </View>
            ) : null}
            <View style={styles.intentScoreBadge}>
              <Text style={styles.intentScoreText}>💛 {alignmentScore}% Intent</Text>
            </View>
          </View>
          {profile.intent ? <Text style={styles.intent}>{profile.intent}</Text> : null}
          {coreValues.length > 0 && (
            <View style={styles.valuePillsRow}>
              {coreValues.map((val) => (
                <View key={val} style={[styles.valuePill, myTags.some((t) => val.toLowerCase().includes(t.replace(/^[^\w]+/, '').toLowerCase())) && { borderColor: '#34D399', backgroundColor: 'rgba(6, 78, 59, 0.85)' }]}>
                  <Text style={styles.valuePillText}>{val}</Text>
                </View>
              ))}
            </View>
          )}
          <Text style={styles.timelineTag}>⏳ {timelineLabel} • {commStyleLabel}</Text>
          {profile.bio ? <Text style={styles.bio} numberOfLines={2}>{profile.bio}</Text> : null}
          {vouchText ? (
            <View style={styles.vouchBox}>
              <Text style={styles.vouchText}>🤝 {vouchText}</Text>
            </View>
          ) : null}
          <Text style={styles.location}>📍 {profile.location || 'Ghana'} • {photos.length} photo{photos.length === 1 ? '' : 's'}</Text>
          <Text style={styles.hint}>Tap left / right for photos • Tap middle to zoom</Text>
        </View>
      </View>

      <PhotoViewer
        visible={viewerVisible}
        photos={photos}
        index={photoIndex}
        onClose={() => setViewerVisible(false)}
        onChangeIndex={setPhotoIndex}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: CARD_WIDTH, height: CARD_HEIGHT, backgroundColor: '#000', borderRadius: 20, overflow: 'hidden', alignSelf: 'center' },
  photoArea: { width: CARD_WIDTH, height: CARD_HEIGHT, position: 'relative', backgroundColor: '#000' },
  photo: { width: '100%', height: '100%', backgroundColor: '#000' },
  tapRow: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, flexDirection: 'row', zIndex: 1 },
  tapZone: { flex: 1 },
  progressRow: { position: 'absolute', top: 10, left: 10, right: 10, flexDirection: 'row', gap: 5, zIndex: 10, elevation: 10 },
  progressHit: { flex: 1, justifyContent: 'center', paddingVertical: 4 },
  progressBar: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.4)' },
  progressBarActive: { backgroundColor: '#FFF' },
  progressBarSeen: { backgroundColor: 'rgba(255,255,255,0.8)' },
  countBadge: { position: 'absolute', top: 24, right: 12, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, zIndex: 10, elevation: 10 },
  countText: { color: '#FFF', fontSize: 11, fontWeight: '700' },
  arrowBtn: { position: 'absolute', top: '45%', width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center', zIndex: 10, elevation: 10 },
  arrowLeft: { left: 10 },
  arrowRight: { right: 10 },
  voiceBtn: { position: 'absolute', bottom: 158, left: 12, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(14, 116, 144, 0.92)', borderWidth: 1, borderColor: '#38BDF8', paddingHorizontal: 11, paddingVertical: 7, borderRadius: 20, zIndex: 10, elevation: 10 },
  voiceBtnActive: { backgroundColor: '#059669', borderColor: '#6EE7B7' },
  voiceBtnText: { color: '#FFF', fontSize: 11, fontWeight: '800' },
  timelineTag: { color: '#7DD3FC', fontSize: 12, fontWeight: '800', marginTop: 4 },
  vouchBox: { backgroundColor: 'rgba(6, 78, 59, 0.78)', borderWidth: 1, borderColor: 'rgba(52, 211, 153, 0.5)', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, marginTop: 6 },
  vouchText: { color: '#A7F3D0', fontSize: 11, fontWeight: '700' },
  zoomBtn: { position: 'absolute', bottom: 158, right: 12, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#F97316', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, zIndex: 10, elevation: 10 },
  zoomText: { color: '#FFF', fontSize: 12, fontWeight: '800' },
  infoOverlay: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 16, paddingTop: 48, backgroundColor: 'rgba(0,0,0,0.35)', zIndex: 5 },
  verifiedBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(16, 185, 129, 0.22)', borderWidth: 1, borderColor: 'rgba(52, 211, 153, 0.5)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  verifiedBadgeText: { color: '#6EE7B7', fontSize: 11, fontWeight: '800' },
  intentScoreBadge: { backgroundColor: 'rgba(245, 158, 11, 0.25)', borderWidth: 1, borderColor: 'rgba(251, 191, 36, 0.6)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  intentScoreText: { color: '#FDE68A', fontSize: 11, fontWeight: '800' },
  valuePillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  valuePill: { backgroundColor: 'rgba(15, 23, 42, 0.78)', borderWidth: 1, borderColor: 'rgba(148, 163, 184, 0.45)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  valuePillText: { color: '#E2E8F0', fontSize: 11, fontWeight: '700' },
  name: { color: '#FFF', fontSize: 24, fontWeight: '900', textShadowColor: 'rgba(0,0,0,0.6)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 },
  intent: { color: '#FBBF24', fontSize: 13, fontWeight: '700', marginTop: 4 },
  bio: { color: '#E2E8F0', fontSize: 14, marginTop: 4, lineHeight: 19 },
  location: { color: '#CBD5E1', fontSize: 12, marginTop: 4 },
  hint: { color: '#94A3B8', fontSize: 11, marginTop: 6 },
  emptyCard: { justifyContent: 'center', alignItems: 'center', backgroundColor: '#1E293B' },
  emptyText: { color: '#FFF', fontSize: 18, fontWeight: '700' },
  emptySub: { color: '#94A3B8', marginTop: 6 },
});