# Invoice Buddy - Product Requirements Document

## Original Problem Statement
Mobile app for Canadian tradespeople to create professional invoices, estimates, manage clients, and track receipts. Cloned from user's GitHub repo and enhanced with additional features.

## Core Requirements
- Invoice/Estimate creation with 10 customizable templates
- Color customization (primary, text colors) via color pickers
- Export as PDF, Image, or Email attachment
- Client management (CRUD)
- Receipt scanning and tracking
- Line item bullet details
- Preview modal with template/color selection
- Profit Calculator with save/load/edit
- **Freemium model**: 5 free documents, then $7.99 CAD/month Pro subscription
- **Play Store ready**: EAS Build config, Android package, privacy policy

## Tech Stack
- **Frontend**: Expo (React Native), TypeScript, Expo Router, Zustand
- **Backend**: FastAPI, Python, Pydantic
- **Database**: MongoDB (production indexed)
- **Auth**: Emergent Google Auth (OAuth)
- **Payments**: Google Play Billing via react-native-iap (native), backend verification
- **Build**: EAS Build (eas.json configured)

## What's Been Implemented
- [x] Project setup and migration from GitHub repo
- [x] Custom logo branding
- [x] Invoice color customization + 10 templates
- [x] Export (PDF, Image, Email)
- [x] Preview modal with template/color selection
- [x] Line item bullet details
- [x] Profit Calculator with save/load/edit/delete (full CRUD)
- [x] **Production hardening** (2026-03-13): DB indexes, connection pooling, input validation, regex injection protection, rate limiting, global error handler, pagination, session TTL
- [x] **Subscription/Paywall system** (2026-03-13):
  - 5-document limit for free users (invoices + estimates combined)
  - 402 error triggers SubscriptionPaywall modal (50% screen height)
  - Pro features list, $7.99 CAD/month pricing
  - Backend: upgrade, verify-purchase, subscription status endpoints
  - Subscription data persisted in `subscriptions` collection
- [x] **Play Store preparation** (2026-03-13):
  - `eas.json` with dev/preview/production build profiles
  - `app.json` updated: package name `com.invoicebuddy.app`, Android permissions (BILLING, CAMERA, STORAGE), deep link scheme `invoicebuddy://`
  - Privacy policy HTML served at `/api/privacy-policy`
  - `PLAY_STORE_GUIDE.md` with step-by-step publishing instructions
  - `react-native-iap` installed for native builds
  - Subscription service with web fallback

## Key API Endpoints
- `POST /api/auth/session` - Exchange OAuth session for app session
- `GET /api/auth/me` - Get current user
- `GET/POST/PUT/DELETE /api/clients` - Client CRUD
- `GET/POST/PUT/DELETE /api/documents` - Invoice/Estimate CRUD (402 on free limit)
- `GET/POST/PUT/DELETE /api/receipts` - Receipt CRUD
- `GET/POST/PUT/DELETE /api/profit-calculations` - Profit Calculation CRUD
- `GET /api/dashboard/stats` - Dashboard statistics
- `POST /api/subscription/upgrade` - Activate Pro
- `POST /api/subscription/verify-purchase` - Verify Google Play purchase
- `GET /api/subscription/status` - Get subscription status
- `GET /api/privacy-policy` - Privacy policy HTML page

## Prioritized Backlog

### P1 - Important
- Refactor `document-builder.tsx` (1500+ lines) into smaller components
- Server-side Google Play receipt validation (requires service account key)
- RTDN webhook for subscription renewal/cancellation

### P2 - Nice to Have
- Multi-invoice profit calculation
- Expense categories and reporting
- Profit trends dashboard
- Export profit reports as PDF
- OTA updates via EAS Update
