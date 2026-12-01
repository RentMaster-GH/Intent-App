import ManagerPortalScreen from './src/screens/ManagerPortalScreen';
import 'react-native-gesture-handler';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, StyleSheet, ActivityIndicator, Text, TouchableOpacity, Platform, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import AuthPortalScreen from './src/screens/AuthPortalScreen';
import SignupOnboardingScreen from './src/screens/SignupOnboardingScreen';
import DiscoveryScreen from './src/screens/DiscoveryScreen';
import ActiveChatsScreen from './src/screens/ActiveChatsScreen';
import ChatDetailScreen from './src/screens/ChatDetailScreen';
import DatesScreen from './src/screens/DatesScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import SettingsPortalScreen from './src/screens/SettingsPortalScreen';
import CustomerSupportScreen from './src/screens/CustomerSupportScreen';
import { supabase, isSupabaseConfigured, checkProfileExists } from './src/lib/supabase';
import ErrorBoundary from './src/components/ErrorBoundary';

// UpdateChecker is optional - never let it crash the app.
import UpdateCheckerRaw from './src/components/UpdateChecker';
const UpdateChecker = typeof UpdateCheckerRaw === 'function'
  ? UpdateCheckerRaw
  : (UpdateCheckerRaw && typeof UpdateCheckerRaw.default === 'function'
      ? UpdateCheckerRaw.default
      : () => null);

const FRESH_SIGNUP_KEY = 'intent_fresh_signup';

const ROUTE_ALIASES = {
  Support: 'CustomerSupport',
  CustomerSupportPortal: 'CustomerSupport',
  Chats: 'ActiveChats',
  ActiveChatsScreen: 'ActiveChats',
  Deck: 'Discovery',
  Explore: 'Discovery',
  Settings: 'SettingsPortal',
  SettingsPortalScreen: 'SettingsPortal',
  ProfileScreen: 'Profile',
  Chat: 'ChatDetail',
  ChatDetailScreen: 'ChatDetail',
  DatesScreen: 'Dates',
  DiscoveryScreen: 'Discovery',
  Auth: 'AuthPortal',
  Onboarding: 'SignupOnboarding',
  ProfileSetup: 'SignupOnboarding',
  ProfileSetupScreen: 'SignupOnboarding',
};

const resolveRouteName = (name) => ROUTE_ALIASES[name] || name;

const ROUTE_TO_PATH = {
  AuthPortal: '/auth',
  SignupOnboarding: '/onboarding',
  Discovery: '/discovery',
  ActiveChats: '/chats',
  ChatDetail: '/chat',
  Dates: '/dates',
  Profile: '/profile',
  SettingsPortal: '/settings',
  CustomerSupport: '/support',
  ManagerPortal: '/manager',
};

const PROTECTED_ROUTES = ['Discovery', 'ActiveChats', 'ChatDetail', 'Dates', 'Profile', 'SettingsPortal', 'CustomerSupport', 'ManagerPortal'];
const AUTH_REQUIRED_ROUTES = [...PROTECTED_ROUTES, 'SignupOnboarding'];

const pathToRoute = (pathname) => {
  const raw = (pathname || '/').split('?')[0].split('#')[0];
  const p = raw.replace(/\/$/, '') || '/';
  if (p === '/' || p === '/auth') return { name: 'AuthPortal', params: {} };
  if (p === '/onboarding') return { name: 'SignupOnboarding', params: {} };
  if (p === '/discovery') return { name: 'Discovery', params: {} };
  if (p === '/chats') return { name: 'ActiveChats', params: {} };
  if (p.startsWith('/chat/')) return { name: 'ChatDetail', params: { id: p.replace('/chat/', '') } };
  if (p === '/dates') return { name: 'Dates', params: {} };
  if (p === '/profile') return { name: 'Profile', params: {} };
  if (p === '/settings') return { name: 'SettingsPortal', params: {} };
  if (p === '/support') return { name: 'CustomerSupport', params: {} };
  if (p === '/manager') return { name: 'ManagerPortal', params: {} };
  return null;
};

const routeToPath = (name, params = {}) => {
  const canonical = resolveRouteName(name);
  let path = ROUTE_TO_PATH[canonical] || '/';
  if (canonical === 'ChatDetail' && params?.id) path = `/chat/${params.id}`;
  return path;
};

const readFreshSignupFlag = () => {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      return window.sessionStorage?.getItem(FRESH_SIGNUP_KEY) === '1';
    }
  } catch {}
  return false;
};
const consumeFreshSignupFlag = () => {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.sessionStorage?.removeItem(FRESH_SIGNUP_KEY);
  } catch {}
};
const clearFreshSignupFlag = () => {
  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.sessionStorage?.removeItem(FRESH_SIGNUP_KEY);
  } catch {}
};

export default function App() {
  const { width: winWidth } = useWindowDimensions();
  const [isLoading, setIsLoading] = useState(true);
  const [bootError, setBootError] = useState('');
  const [session, setSession] = useState(null);
  const [stack, setStack] = useState([{ name: 'AuthPortal', params: {} }]);
  const [errorBoundaryKey, setErrorBoundaryKey] = useState(0);
  const isPoppingRef = useRef(false);
  const sessionRef = useRef(null);
  const stackRef = useRef([{ name: 'AuthPortal', params: {} }]);
  const profileCacheRef = useRef({});
  const mountedRef = useRef(true);

  useEffect(() => { mountedRef.current = true; return () => { mountedRef.current = false; }; }, []);
  useEffect(() => { sessionRef.current = session; }, [session]);
  useEffect(() => { stackRef.current = stack; }, [stack]);

  const current = stack[stack.length - 1];
  const currentRoute = resolveRouteName(current?.name || 'AuthPortal');

  useEffect(() => {
    const setupAudio = async () => {
      if (Platform.OS === 'web') return;
      try {
        const { AudioModule } = await import('expo-audio');
        await AudioModule.setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
          staysActiveInBackground: true,
          shouldDuckAndroid: true,
          playThroughEarpieceAndroid: false,
        });
      } catch (e) {
        console.log('[App] Audio setup skipped:', e?.message);
      }
    };
    setupAudio();
  }, []);

  const markProfileComplete = useCallback((userId) => {
    if (userId) profileCacheRef.current[userId] = true;
    clearFreshSignupFlag();
  }, []);

  const getProfileExists = useCallback(async (user) => {
    if (!user?.id) return false;
    if (profileCacheRef.current[user.id] !== undefined) return profileCacheRef.current[user.id];
    const { exists, error } = await checkProfileExists(user.id);
    if (error) throw new Error(error);
    profileCacheRef.current[user.id] = exists;
    return exists;
  }, []);

  const boot = useCallback(async () => {
    if (!mountedRef.current) return;
    setIsLoading(true);
    setBootError('');
    try {
      if (!isSupabaseConfigured || typeof supabase?.auth?.getSession !== 'function') {
        console.warn('[App] Supabase not configured, showing AuthPortal');
        setSession(null);
        sessionRef.current = null;
        setStack([{ name: 'AuthPortal', params: {} }]);
        setIsLoading(false);
        return;
      }
      const { data, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      const sess = data?.session || null;
      if (!mountedRef.current) return;
      setSession(sess);
      sessionRef.current = sess;
      let initial = null;
      try {
        if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.pathname) {
          initial = pathToRoute(window.location.pathname);
        }
      } catch {}
      if (!sess) {
        if (initial && AUTH_REQUIRED_ROUTES.includes(initial.name)) {
          initial = { name: 'AuthPortal', params: {} };
        }
        if (!initial) initial = { name: 'AuthPortal', params: {} };
      } else {
        const { exists, error: profileError } = await checkProfileExists(sess.user.id);
        if (profileError) throw new Error(`Could not load your profile: ${profileError}`);
        profileCacheRef.current[sess.user.id] = exists;
        if (!exists) {
          initial = { name: 'SignupOnboarding', params: {} };
        } else {
          if (!initial) initial = { name: 'Discovery', params: {} };
          if (initial.name === 'AuthPortal') initial = { name: 'Discovery', params: {} };
          if (initial.name === 'SignupOnboarding') initial = { name: 'Discovery', params: {} };
        }
      }
      try {
        if (Platform.OS === 'web' && typeof window !== 'undefined') {
          window.history.replaceState(null, '', routeToPath(initial.name, initial.params));
        }
      } catch {}
      if (!mountedRef.current) return;
      setStack([{ name: resolveRouteName(initial.name), params: initial.params || {} }]);
      setIsLoading(false);
    } catch (e) {
      if (!mountedRef.current) return;
      console.warn('[App] boot failed:', e?.message);
      setBootError(e?.message || 'Could not load Intent. Check your connection and try again.');
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { boot(); }, [boot]);

  useEffect(() => {
    let subscription = null;
    try {
      if (typeof supabase?.auth?.onAuthStateChange !== 'function') {
        console.warn('[App] supabase.auth.onAuthStateChange not available');
        return undefined;
      }
      const result = supabase.auth.onAuthStateChange(async (event, sess) => {
        try {
          if (event === 'SIGNED_UP') {
            try {
              if (Platform.OS === 'web' && typeof window !== 'undefined') window.sessionStorage?.setItem(FRESH_SIGNUP_KEY, '1');
            } catch {}
            return;
          }
          if (event === 'SIGNED_IN' && sess) {
            setSession(sess);
            sessionRef.current = sess;
            const topNow = stackRef.current[stackRef.current.length - 1];
            if (topNow?.params?.isDemo) return;
            if (readFreshSignupFlag()) {
              consumeFreshSignupFlag();
              profileCacheRef.current[sess.user.id] = false;
              setStack((prev) => {
                const topName = resolveRouteName(prev[prev.length - 1]?.name);
                if (topName === 'SignupOnboarding') return prev;
                return [{ name: 'SignupOnboarding', params: {} }];
              });
              return;
            }
            try {
              const exists = await getProfileExists(sess.user);
              setStack((prev) => {
                const top = prev[prev.length - 1];
                const topName = resolveRouteName(top?.name);
                if (top?.params?.isDemo) return prev;
                if (!exists) {
                  if (topName === 'SignupOnboarding') return prev;
                  return [{ name: 'SignupOnboarding', params: {} }];
                }
                if (topName === 'AuthPortal' || topName === 'SignupOnboarding') {
                  return [{ name: 'Discovery', params: {} }];
                }
                return prev;
              });
            } catch (e) {
              setBootError(`Could not load your profile: ${e?.message}`);
            }
            return;
          }
          if (event === 'SIGNED_OUT') {
            setSession(null);
            sessionRef.current = null;
            profileCacheRef.current = {};
            clearFreshSignupFlag();
            setStack([{ name: 'AuthPortal', params: {} }]);
          }
          if (event === 'TOKEN_REFRESHED' && sess) {
            setSession(sess);
            sessionRef.current = sess;
          }
        } catch (e) {
          console.warn('[App] auth event failed:', e?.message);
        }
      });
      subscription = result?.data?.subscription || result?.subscription || null;
    } catch (e) {
      console.warn('[App] auth listener failed:', e?.message);
    }
    return () => {
      try {
        if (typeof subscription?.unsubscribe === 'function') subscription.unsubscribe();
      } catch {}
    };
  }, [getProfileExists]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onPop = async () => {
      try {
        const parsed = pathToRoute(window.location.pathname);
        if (!parsed) return;
        if (!sessionRef.current && AUTH_REQUIRED_ROUTES.includes(parsed.name)) {
          isPoppingRef.current = true;
          setStack([{ name: 'AuthPortal', params: {} }]);
          setTimeout(() => { isPoppingRef.current = false; }, 50);
          return;
        }
        if (sessionRef.current && PROTECTED_ROUTES.includes(parsed.name)) {
          try {
            const exists = await getProfileExists(sessionRef.current.user);
            if (!exists) {
              isPoppingRef.current = true;
              setStack([{ name: 'SignupOnboarding', params: {} }]);
              try { window.history.pushState(null, '', '/onboarding'); } catch {}
              setTimeout(() => { isPoppingRef.current = false; }, 50);
              return;
            }
          } catch { return; }
        }
        isPoppingRef.current = true;
        setStack((prev) => {
          if (prev.length > 1) {
            const prevEntry = prev[prev.length - 2];
            if (resolveRouteName(prevEntry.name) === parsed.name) return prev.slice(0, -1);
          }
          return [parsed];
        });
        setTimeout(() => { isPoppingRef.current = false; }, 50);
      } catch {}
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [getProfileExists]);

  useEffect(() => {
    if (isLoading) return;
    try {
      if (Platform.OS !== 'web' || typeof window === 'undefined') return;
      if (isPoppingRef.current) return;
      const path = routeToPath(currentRoute, current?.params);
      if (window.location.pathname !== path) {
        window.history.pushState(null, '', path);
      }
    } catch {}
  }, [currentRoute, current?.params, isLoading]);

  const guardProtected = useCallback((name, params = {}) => {
    const canonical = resolveRouteName(name);
    if (!PROTECTED_ROUTES.includes(canonical)) return false;
    if (params?.isDemo) return false;
    if (!sessionRef.current) return true;
    const cached = profileCacheRef.current[sessionRef.current.user.id];
    if (cached === false) return true;
    return false;
  }, []);

  const navigate = useCallback((name, params = {}) => {
    const canonical = resolveRouteName(name);
    const known = Object.keys(ROUTE_TO_PATH).includes(canonical);
    const target = known ? canonical : 'Discovery';
    const targetParams = known ? params : {};
    if (guardProtected(target, targetParams)) {
      if (!sessionRef.current) setStack([{ name: 'AuthPortal', params: {} }]);
      else setStack([{ name: 'SignupOnboarding', params: {} }]);
      return;
    }
    setStack((prev) => {
      const top = prev[prev.length - 1];
      if (resolveRouteName(top?.name) === target && JSON.stringify(top?.params || {}) === JSON.stringify(targetParams)) return prev;
      return [...prev, { name: target, params: targetParams }];
    });
  }, [guardProtected]);

  const replace = useCallback((name, params = {}) => {
    const canonical = resolveRouteName(name);
    const known = Object.keys(ROUTE_TO_PATH).includes(canonical);
    const target = known ? canonical : 'Discovery';
    const targetParams = known ? params : {};
    if (guardProtected(target, targetParams)) {
      if (!sessionRef.current) setStack([{ name: 'AuthPortal', params: {} }]);
      else setStack([{ name: 'SignupOnboarding', params: {} }]);
      return;
    }
    setStack((prev) => {
      const newRoute = { name: target, params: targetParams };
      if (prev.length === 0) return [newRoute];
      return [...prev.slice(0, -1), newRoute];
    });
  }, [guardProtected]);

  const reset = useCallback((opts) => {
    let first = null;
    if (typeof opts === 'string') first = { name: opts, params: {} };
    else if (Array.isArray(opts)) first = opts[0];
    else if (Array.isArray(opts?.routes)) first = opts.routes[0];
    else if (opts?.name) first = opts;
    if (!first) return;
    const canonical = resolveRouteName(first.name);
    const known = Object.keys(ROUTE_TO_PATH).includes(canonical);
    const target = known ? canonical : 'Discovery';
    if ((target === 'Profile' || target === 'Discovery') && sessionRef.current?.user?.id) {
      profileCacheRef.current[sessionRef.current.user.id] = true;
    }
    if (guardProtected(target, first.params || {})) {
      if (!sessionRef.current) setStack([{ name: 'AuthPortal', params: {} }]);
      else setStack([{ name: 'SignupOnboarding', params: {} }]);
      return;
    }
    setStack([{ name: target, params: first.params || {} }]);
  }, [guardProtected]);

  const goBack = useCallback(() => {
    const top = stackRef.current[stackRef.current.length - 1];
    if (resolveRouteName(top?.name) === 'SignupOnboarding') {
      const cached = sessionRef.current ? profileCacheRef.current[sessionRef.current.user.id] : undefined;
      if (cached === false) return;
    }
    setStack((prev) => (prev.length <= 1 ? [{ name: 'Discovery', params: {} }] : prev.slice(0, -1)));
  }, []);

  const canGoBack = useCallback(() => stackRef.current.length > 1, []);

  const navigation = {
    navigate, replace, reset, goBack, canGoBack,
    setParams: (params) => setStack((prev) => {
      const copy = [...prev];
      copy[copy.length - 1] = { ...copy[copy.length - 1], params: { ...copy[copy.length - 1].params, ...params } };
      return copy;
    }),
    getState: () => ({ routes: stackRef.current, index: stackRef.current.length - 1 }),
    markProfileComplete,
  };

  if (isLoading) {
    return (
      <GestureHandlerRootView style={styles.flex}>
        <SafeAreaProvider>
          <View style={styles.loading}>
            <Text style={styles.loadingLogo}>I</Text>
            <Text style={styles.loadingText}>INTENT</Text>
            <ActivityIndicator color="#F97316" style={{ marginTop: 16 }} />
          </View>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    );
  }

  if (bootError) {
    return (
      <GestureHandlerRootView style={styles.flex}>
        <SafeAreaProvider>
          <View style={styles.errorWrap}>
            <Text style={styles.loadingLogo}>I</Text>
            <Text style={styles.errorTitle}>Couldn’t load Intent</Text>
            <Text style={styles.errorText}>{bootError}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={boot}>
              <Text style={styles.retryText}>Try Again</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.secondaryBtn} onPress={() => { setBootError(''); setStack([{ name: 'AuthPortal', params: {} }]); }}>
              <Text style={styles.secondaryText}>Go to Sign In</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    );
  }
  const isDesktop = winWidth >= 768;
  const showShellNav = PROTECTED_ROUTES.includes(currentRoute);
  const SHELL_NAV_ITEMS = [
    { key: 'Discovery', label: 'Explore', icon: 'compass-outline', activeIcon: 'compass' },
    { key: 'ActiveChats', label: 'Chats', icon: 'chatbubbles-outline', activeIcon: 'chatbubbles' },
    { key: 'Dates', label: 'Dates', icon: 'calendar-outline', activeIcon: 'calendar' },
    { key: 'Profile', label: 'Profile', icon: 'person-outline', activeIcon: 'person' },
    { key: 'SettingsPortal', label: 'Settings', icon: 'settings-outline', activeIcon: 'settings' },
  ];
  const route = { name: currentRoute, params: current?.params || {}, key: currentRoute };
  const screenProps = { navigation, route, currentRoute };

  return (
    <GestureHandlerRootView style={styles.flex}>
      <SafeAreaProvider>
        <ErrorBoundary key={errorBoundaryKey} onReset={() => { setErrorBoundaryKey((k) => k + 1); setStack([{ name: 'Discovery', params: {} }]); }}>
          <View style={[styles.outer, isDesktop && showShellNav && styles.outerDesktop]}>
            <StatusBar style="light" />
            <UpdateChecker />
            {isDesktop && showShellNav && (
              <View style={styles.sideNav}>
                <View style={styles.sideBrand}>
                  <Text style={styles.sideLogo}>I</Text>
                  <Text style={styles.sideBrandText}>INTENT</Text>
                </View>
                {SHELL_NAV_ITEMS.map((item) => {
                  const active = currentRoute === item.key || (item.key === 'ActiveChats' && currentRoute === 'ChatDetail');
                  return (
                    <TouchableOpacity
                      key={item.key}
                      style={[styles.sideNavBtn, active && styles.sideNavBtnActive]}
                      onPress={() => reset({ index: 0, routes: [{ name: item.key }] })}
                    >
                      <Ionicons name={active ? item.activeIcon : item.icon} size={20} color={active ? '#F97316' : '#94A3B8'} />
                      <Text style={[styles.sideNavLabel, active && styles.sideNavLabelActive]}>{item.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
            <View key={`${currentRoute}-${JSON.stringify(current?.params || {})}`} style={[styles.inner, isDesktop && showShellNav && styles.innerDesktop]}>
              {currentRoute === 'AuthPortal' && <AuthPortalScreen {...screenProps} session={session} />}
              {currentRoute === 'SignupOnboarding' && <SignupOnboardingScreen {...screenProps} session={session} />}
              {currentRoute === 'Discovery' && <DiscoveryScreen {...screenProps} session={session} />}
              {currentRoute === 'ActiveChats' && <ActiveChatsScreen {...screenProps} session={session} />}
              {currentRoute === 'ChatDetail' && <ChatDetailScreen {...screenProps} session={session} />}
              {currentRoute === 'Dates' && <DatesScreen {...screenProps} session={session} />}
              {currentRoute === 'Profile' && <ProfileScreen {...screenProps} session={session} />}
              {currentRoute === 'SettingsPortal' && <SettingsPortalScreen {...screenProps} session={session} />}
              {currentRoute === 'ManagerPortal' && <ManagerPortalScreen {...screenProps} session={session} />}
        {currentRoute === 'CustomerSupport' && <CustomerSupportScreen {...screenProps} session={session} />}
            </View>
          </View>
        </ErrorBoundary>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  loading: { flex: 1, backgroundColor: '#0F172A', justifyContent: 'center', alignItems: 'center' },
  loadingLogo: { fontSize: 32, fontWeight: '900', color: '#F97316' },
  loadingText: { color: '#F8FAFC', fontWeight: '900', letterSpacing: 4, marginTop: 8 },
  outer: { flex: 1, backgroundColor: '#020617', minHeight: 0, height: Platform.OS === 'web' ? '100vh' : '100%' },
  outerDesktop: { flexDirection: 'row', justifyContent: 'center', minHeight: 0 },
  sideNav: { width: 210, backgroundColor: '#0B1120', borderRightWidth: 1, borderRightColor: '#1E293B', paddingVertical: 24, paddingHorizontal: 14, gap: 6 },
  sideBrand: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, marginBottom: 22 },
  sideLogo: { width: 32, height: 32, borderRadius: 10, backgroundColor: '#F97316', color: '#FFF', fontWeight: '900', fontSize: 18, textAlign: 'center', lineHeight: 32, overflow: 'hidden' },
  sideBrandText: { color: '#F8FAFC', fontWeight: '900', fontSize: 16, letterSpacing: 2 },
  sideNavBtn: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 12, borderRadius: 12 },
  sideNavBtnActive: { backgroundColor: 'rgba(249, 115, 22, 0.14)', borderWidth: 1, borderColor: 'rgba(249, 115, 22, 0.4)' },
  sideNavLabel: { color: '#94A3B8', fontSize: 14, fontWeight: '700' },
  sideNavLabelActive: { color: '#F97316', fontWeight: '800' },
  inner: { flex: 1, minHeight: 0, width: '100%', maxWidth: 480, backgroundColor: '#0F172A', alignSelf: 'center', overflow: Platform.OS === 'web' ? 'auto' : 'hidden' },
  innerDesktop: { maxWidth: 680, height: Platform.OS === 'web' ? '100vh' : '100%', overflowY: 'auto' },
  errorWrap: { flex: 1, backgroundColor: '#0F172A', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 },
  errorTitle: { color: '#F8FAFC', fontSize: 18, fontWeight: '800', marginTop: 12 },
  errorText: { color: '#94A3B8', fontSize: 14, textAlign: 'center', marginTop: 8, lineHeight: 20 },
  retryBtn: { backgroundColor: '#F97316', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12, marginTop: 20 },
  retryText: { color: '#fff', fontWeight: '800' },
  secondaryBtn: { paddingHorizontal: 24, paddingVertical: 12, marginTop: 8 },
  secondaryText: { color: '#FBBF24', fontWeight: '700' },
});