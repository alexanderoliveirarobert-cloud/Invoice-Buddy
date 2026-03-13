import { Platform, Alert } from 'react-native';
import { subscriptionApi } from '../utils/api';

// Google Play product ID — must match what you create in Play Console
export const MONTHLY_SUB_PRODUCT_ID = 'invoice_buddy_pro_monthly';

/**
 * Purchase subscription.
 * - On native production builds: uses react-native-iap (loaded at runtime)
 * - On web/Expo Go: uses the backend mock upgrade endpoint
 */
export async function purchaseSubscription(): Promise<boolean> {
  // In Expo Go and web, react-native-iap is not available.
  // Use the backend upgrade endpoint directly.
  // When you build with EAS for production, replace this with
  // the react-native-iap flow (see PLAY_STORE_GUIDE.md).
  try {
    await subscriptionApi.upgrade();
    return true;
  } catch (e) {
    console.error('Subscription upgrade failed:', e);
    return false;
  }
}

/**
 * Verify a Google Play purchase with the backend.
 * Called after a successful native IAP purchase.
 */
export async function verifyPurchase(purchaseToken: string): Promise<boolean> {
  try {
    const result = await subscriptionApi.verifyPurchase(purchaseToken, MONTHLY_SUB_PRODUCT_ID);
    return result.is_pro === true;
  } catch (e) {
    console.error('Purchase verification failed:', e);
    return false;
  }
}
