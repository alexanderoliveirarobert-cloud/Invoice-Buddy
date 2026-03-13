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
- **Profit Calculator** - Select invoice, add expenses, visualize profit vs expenses with pie chart

## User Personas
- Canadian tradespeople (contractors, plumbers, electricians, cleaners)
- Small business owners needing quick invoice generation

## Tech Stack
- **Frontend**: Expo (React Native), TypeScript, Expo Router, Zustand
- **Backend**: FastAPI, Python, Pydantic
- **Database**: MongoDB
- **Auth**: Emergent Google Auth (OAuth)

## What's Been Implemented
- [x] Project setup and migration from GitHub repo
- [x] Custom logo branding (SVG on login, home, loading)
- [x] Invoice color customization (primary + text colors)
- [x] 10 invoice templates (classic, modern, minimal, professional, elegant, corporate, bold, contractor, executive, creative)
- [x] Export functionality (PDF, Image, Email)
- [x] Preview modal with template/color selection
- [x] Line item bullet details
- [x] Enlarged preview height
- [x] **Profit Calculator page** (2026-03-13)
  - Invoice selector dropdown (fetches from API)
  - Add/remove expenses
  - Revenue, Expenses, Net Profit summary cards
  - Donut pie chart (react-native-gifted-charts)
  - Navigation from home screen Quick Actions
  - Route registered in _layout.tsx
  - **Save/Load/Edit profit calculations** (persisted to backend)
  - Save button in header (creates new or updates existing)
  - Toggle menu (folder icon) opens list of all saved calculations
  - Each saved item shows date, revenue, expenses, net profit
  - Click to load and edit, then save to update
  - Delete saved calculations
  - "Editing" banner with "+ New" shortcut
  - Full CRUD backend: POST/GET/PUT/DELETE /api/profit-calculations

## Key Files
- `frontend/app/profit-calculator.tsx` - Profit Calculator screen
- `frontend/app/(tabs)/index.tsx` - Home screen (has Profit Calculator button)
- `frontend/app/_layout.tsx` - Root layout with routing
- `frontend/app/document-builder.tsx` - Invoice creation/editing
- `backend/server.py` - FastAPI backend

## Prioritized Backlog

### P1 - Important
- Refactor `document-builder.tsx` (1500+ lines) into smaller components
- Extract `generatePdfHtml` templates into separate files
- Address navigation with large data payloads (consider Zustand for cross-screen state)

### P2 - Nice to Have
- Persist expenses to backend (currently client-side only)
- Multi-invoice profit calculation
- Expense categories and reporting
