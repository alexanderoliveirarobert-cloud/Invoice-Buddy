import React, { useEffect, useState } from 'react';
import { Stack, useRouter, useSegments, useRootNavigationState } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View, Platform, Text, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as Linking from 'expo-linking';
import { useAuthStore } from '../src/store/authStore';
import { LoadingSpinner } from '../src/components/LoadingSpinner';
import { COLORS } from '../src/utils/constants';

// Error Boundary to catch and display runtime crashes
class ErrorBoundary extends React.Component<{children: React.ReactNode}, {hasError: boolean, error: any}> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }
  componentDidCatch(error: any, info: any) {
    console.error('App crash:', error, info?.componentStack);
  }
  render() {
    if (this.state.hasError) {
      return (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#fff' }}>
          <Text style={{ fontSize: 20, fontWeight: 'bold', marginBottom: 12, color: '#DC2626' }}>App Error</Text>
          <ScrollView style={{ maxHeight: 300, width: '100%' }}>
            <Text style={{ fontSize: 13, color: '#333', fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' }}>
              {String(this.state.error?.message || this.state.error)}
            </Text>
          </ScrollView>
          <TouchableOpacity 
            onPress={() => this.setState({ hasError: false, error: null })}
            style={{ marginTop: 20, backgroundColor: '#1A3557', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8 }}
          >
            <Text style={{ color: '#fff', fontWeight: '600' }}>Try Again</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();
  const navigationState = useRootNavigationState();
  const { user, isLoading, isAuthenticated, checkAuth } = useAuthStore();
  const [hasCheckedAuth, setHasCheckedAuth] = useState(false);
  const [pendingSessionId, setPendingSessionId] = useState<string | null>(null);

  // Check for session_id in URL on initial load (Web)
  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const hash = window.location.hash;
      if (hash && hash.includes('session_id=')) {
        const sessionId = hash.split('session_id=')[1]?.split('&')[0];
        if (sessionId) {
          setPendingSessionId(sessionId);
        }
      }
    }
  }, []);

  // Navigate to auth-callback once navigation is ready
  useEffect(() => {
    if (pendingSessionId && navigationState?.key) {
      router.replace(`/auth-callback?session_id=${pendingSessionId}`);
      setPendingSessionId(null);
    }
  }, [pendingSessionId, navigationState?.key]);

  // Handle deep linking for OAuth callback on mobile
  useEffect(() => {
    if (!navigationState?.key) return;

    const handleDeepLink = (event: { url: string }) => {
      console.log('Deep link received:', event.url);
      const url = event.url;
      
      // Check for session_id in URL
      if (url.includes('session_id=')) {
        let sessionId = null;
        if (url.includes('#session_id=')) {
          sessionId = url.split('#session_id=')[1]?.split('&')[0];
        } else if (url.includes('session_id=')) {
          sessionId = url.split('session_id=')[1]?.split('&')[0];
        }
        
        if (sessionId) {
          router.replace(`/auth-callback?session_id=${sessionId}`);
        }
      }
    };

    // Listen for deep links
    const subscription = Linking.addEventListener('url', handleDeepLink);

    // Check initial URL (if app was opened via deep link)
    Linking.getInitialURL().then((url) => {
      if (url) {
        handleDeepLink({ url });
      }
    });

    return () => {
      subscription.remove();
    };
  }, [navigationState?.key]);

  // Check auth status
  useEffect(() => {
    // Don't check auth if we have a pending session to process
    if (pendingSessionId) return;

    const initAuth = async () => {
      await checkAuth();
      setHasCheckedAuth(true);
    };
    initAuth();
  }, [pendingSessionId]);

  useEffect(() => {
    if (!hasCheckedAuth || !navigationState?.key) return;

    const inAuthGroup = segments[0] === 'auth-callback' || segments[0] === 'login' || segments[0] === 'onboarding';
    const inTabsGroup = segments[0] === '(tabs)';
    const inAppScreens = ['document-builder', 'client-form', 'receipt-scanner', 'profit-calculator'].includes(segments[0] as string);

    if (isAuthenticated && user) {
      // User is authenticated
      if (!user.onboarding_completed) {
        // Need to complete onboarding
        if (segments[0] !== 'onboarding') {
          router.replace('/onboarding');
        }
      } else if (!inTabsGroup && !inAppScreens && !inAuthGroup) {
        // Go to main app only if not already in app screens
        router.replace('/(tabs)');
      }
    } else if (!isAuthenticated && !isLoading && !inAuthGroup && segments[0] !== 'login') {
      // Not authenticated, go to login
      router.replace('/login');
    }
  }, [isAuthenticated, user, segments, hasCheckedAuth, navigationState?.key]);

  if (isLoading || !hasCheckedAuth) {
    return (
      <SafeAreaProvider>
        <LoadingSpinner fullScreen message="Loading Invoice Buddy..." />
      </SafeAreaProvider>
    );
  }

  return (
    <ErrorBoundary>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <StatusBar style="dark" />
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="login" />
            <Stack.Screen name="auth-callback" />
            <Stack.Screen name="onboarding" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen 
              name="document-builder" 
              options={{ 
                presentation: 'card',
                headerShown: false,
                animation: 'slide_from_right'
              }} 
            />
            <Stack.Screen 
              name="client-form" 
              options={{ 
                presentation: 'card',
                headerShown: false,
                animation: 'slide_from_right'
              }} 
            />
            <Stack.Screen 
              name="receipt-scanner" 
              options={{ 
                presentation: 'card',
                headerShown: false,
                animation: 'slide_from_right'
              }} 
            />
            <Stack.Screen 
              name="profit-calculator" 
              options={{ 
                presentation: 'card',
                headerShown: false,
                animation: 'slide_from_right'
              }} 
            />
          </Stack>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}
