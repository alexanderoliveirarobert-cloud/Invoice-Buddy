# Invoice Buddy — Google Play Store Publishing Guide

## Prerequisites
1. **Expo Account** — Create at https://expo.dev (free)
2. **Google Play Console** — Create at https://play.google.com/console ($25 one-time fee)
3. **EAS CLI** — Install with `npm install -g eas-cli`

---

## Step 1: Link Expo Account
```bash
cd frontend
eas login   # Log in with your Expo account
eas init    # Links this project to your Expo account (updates app.json with projectId)
```

## Step 2: Build the APK for Testing
```bash
# Build a test APK (installs directly on your phone)
eas build --platform android --profile preview
```
This generates a `.apk` file. Download it and install on your Android phone to test.

## Step 3: Build the Production AAB
```bash
# Build the production App Bundle for Google Play
eas build --platform android --profile production
```
This generates a signed `.aab` file ready for Google Play upload.

## Step 4: Set Up Google Play Console

### Create App Listing
1. Go to https://play.google.com/console
2. Click "Create App"
3. Fill in: **App name**: Invoice Buddy, **Language**: English, **App type**: App, **Category**: Business
4. Fill in the content questionnaire (content rating, target audience, etc.)

### Store Listing Assets Needed
- **App icon**: 512x512 PNG (already in `assets/images/icon.png`)
- **Feature graphic**: 1024x500 PNG
- **Screenshots**: At least 2 phone screenshots (1080x1920 recommended)
- **Short description**: "Create professional invoices and estimates in seconds"
- **Full description**: Write a detailed description of all features
- **Privacy policy URL**: `https://YOUR_BACKEND_URL/api/privacy-policy`

## Step 5: Set Up Monthly Subscription in Google Play Console

1. In Play Console → **Monetize** → **Products** → **Subscriptions**
2. Click **Create subscription**
3. Set:
   - **Product ID**: `invoice_buddy_pro_monthly` (MUST match the code)
   - **Name**: Invoice Buddy Pro
   - **Description**: Unlimited invoices, all templates, profit reports
4. Add a **Base Plan**:
   - **Billing period**: Monthly
   - **Price**: $7.99 CAD
   - **Auto-renew**: Yes
5. **Activate** the subscription

## Step 6: Integrate Google Play Billing for Production

When building the native app with EAS, `react-native-iap` will be available.
Update `src/services/subscription.ts` to use the native IAP flow:

```typescript
import { Platform } from 'react-native';
import {
  initConnection,
  requestSubscription,
  getSubscriptions,
  purchaseUpdatedListener,
  finishTransaction,
} from 'react-native-iap';
import { subscriptionApi } from '../utils/api';

export const MONTHLY_SUB_PRODUCT_ID = 'invoice_buddy_pro_monthly';

export async function initIAP() {
  if (Platform.OS === 'web') return false;
  try {
    await initConnection();
    // Listen for purchases
    purchaseUpdatedListener(async (purchase) => {
      if (purchase.transactionReceipt) {
        // Verify with backend
        await subscriptionApi.verifyPurchase(
          purchase.purchaseToken || purchase.transactionReceipt,
          MONTHLY_SUB_PRODUCT_ID
        );
        // Acknowledge the purchase
        await finishTransaction({ purchase, isConsumable: false });
      }
    });
    return true;
  } catch (e) {
    console.warn('IAP init failed:', e);
    return false;
  }
}

export async function purchaseSubscription(): Promise<boolean> {
  if (Platform.OS === 'web') {
    await subscriptionApi.upgrade();
    return true;
  }
  try {
    const subs = await getSubscriptions({ skus: [MONTHLY_SUB_PRODUCT_ID] });
    if (subs.length === 0) throw new Error('No subscription found');
    await requestSubscription({ sku: MONTHLY_SUB_PRODUCT_ID });
    return true;
  } catch (e: any) {
    if (e.code === 'E_USER_CANCELLED') return false;
    throw e;
  }
}
```

## Step 7: Set Up Google Play RTDN (Server Notifications)

For subscription renewals, cancellations, and expirations, set up Real-Time Developer Notifications:

1. In Play Console → **Monetize** → **Monetization setup**
2. Add your backend webhook URL: `https://YOUR_BACKEND_URL/api/subscription/google-webhook`
3. Implement the webhook handler (see backend server.py for the endpoint structure)

## Step 8: Upload and Submit

```bash
# Submit to Google Play directly via EAS
eas submit --platform android --profile production
```

Or manually:
1. Download the `.aab` from the EAS build dashboard
2. Go to Play Console → **Release** → **Production** → **Create new release**
3. Upload the `.aab` file
4. Add release notes
5. Click **Review release** → **Start rollout to Production**

## Step 9: Post-Launch Checklist

- [ ] Test subscription purchase on a real device with a test account
- [ ] Verify subscription renewal works
- [ ] Set up Google Cloud Console service account for server-side receipt validation
- [ ] Monitor crash reports in Play Console
- [ ] Set up app updates via EAS Update for OTA patches

---

## Important Notes

- **Testing subscriptions**: Use Google Play license testing accounts to test purchases without being charged
- **Review time**: First submission typically takes 3-7 days for Google's review
- **Backend URL**: Update `EXPO_PUBLIC_BACKEND_URL` in your production `.env` to your deployed backend URL
- **Auth callback**: Update the Google OAuth redirect URI in your Emergent Auth settings to match your production app scheme (`invoicebuddy://auth-callback`)
