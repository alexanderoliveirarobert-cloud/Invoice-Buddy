import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useAuthStore } from '../src/store/authStore';
import { COLORS } from '../src/utils/constants';
import { setSessionToken } from '../src/utils/api';

export default function AuthCallback() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { login } = useAuthStore();
  const hasProcessed = React.useRef(false);

  useEffect(() => {
    // Prevent double processing (StrictMode)
    if (hasProcessed.current) return;
    hasProcessed.current = true;

    const processAuth = async () => {
      try {
        let sessionId = params.session_id as string;
        
        // Also check hash if not in params
        if (!sessionId && typeof window !== 'undefined') {
          const hash = window.location.hash;
          if (hash && hash.includes('session_id=')) {
            sessionId = hash.split('session_id=')[1]?.split('&')[0];
          }
        }
        
        if (!sessionId) {
          console.error('No session_id found');
          router.replace('/login');
          return;
        }
        
        const user = await login(sessionId);
        
        // Store a simple token for AsyncStorage
        await setSessionToken(`session_${Date.now()}`);
        
        // Clear the hash from URL
        if (typeof window !== 'undefined') {
          window.history.replaceState(null, '', window.location.pathname);
        }
        
        // Navigate based on onboarding status
        if (user.onboarding_completed) {
          router.replace('/(tabs)');
        } else {
          router.replace('/onboarding');
        }
      } catch (error) {
        console.error('Auth callback error:', error);
        router.replace('/login');
      }
    };

    processAuth();
  }, []);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={COLORS.primary} />
      <Text style={styles.text}>Signing you in...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  text: {
    marginTop: 16,
    fontSize: 18,
    color: COLORS.text,
  },
});
