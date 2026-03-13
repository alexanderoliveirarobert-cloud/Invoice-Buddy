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
- **Save/Load profit calculations** - Persist, edit, and manage saved calculations

## Tech Stack
- **Frontend**: Expo (React Native), TypeScript, Expo Router, Zustand
- **Backend**: FastAPI, Python, Pydantic
- **Database**: MongoDB (with production indexes)
- **Auth**: Emergent Google Auth (OAuth)

## What's Been Implemented
- [x] Project setup and migration from GitHub repo
- [x] Custom logo branding (SVG on login, home, loading)
- [x] Invoice color customization (primary + text colors)
- [x] 10 invoice templates
- [x] Export functionality (PDF, Image, Email)
- [x] Preview modal with template/color selection
- [x] Line item bullet details
- [x] Enlarged preview height
- [x] **Profit Calculator page** with save/load/edit/delete
- [x] **Production hardening** (2026-03-13):
  - Database indexes on all query fields (users, sessions, clients, documents, receipts, profit_calculations)
  - TTL index for automatic expired session cleanup
  - MongoDB connection pooling (min: 5, max: 50)
  - Input validation (max lengths, value bounds, enum validation)
  - Regex injection protection on all search fields
  - Rate limiting (120 req/min per IP)
  - Global error handler (hides stack traces)
  - Pagination on all list endpoints (limit/skip)
  - Session token format validation
  - Base64 upload size limits (5MB)
  - Line item count limits (100 items, 20 details per item)

## Key API Endpoints
- `POST /api/auth/session` - Exchange OAuth session for app session
- `GET /api/auth/me` - Get current user
- `GET/POST/PUT/DELETE /api/clients` - Client CRUD
- `GET/POST/PUT/DELETE /api/documents` - Invoice/Estimate CRUD
- `GET/POST/PUT/DELETE /api/receipts` - Receipt CRUD
- `GET/POST/PUT/DELETE /api/profit-calculations` - Profit Calculation CRUD
- `GET /api/dashboard/stats` - Dashboard statistics

## Prioritized Backlog

### P1 - Important
- Refactor `document-builder.tsx` (1500+ lines) into smaller components
- Extract `generatePdfHtml` templates into separate files

### P2 - Nice to Have
- Multi-invoice profit calculation
- Expense categories and reporting
- Profit trends dashboard
- Export profit reports as PDF
