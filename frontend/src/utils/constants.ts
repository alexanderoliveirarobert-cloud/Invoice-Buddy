// Colors
export const COLORS = {
  primary: '#1A3557',      // Navy Blue
  accent: '#F4841E',       // Orange
  background: '#FFFFFF',   // White
  text: '#1C1C1E',         // Dark charcoal
  textSecondary: '#6B7280', // Secondary text
  success: '#22C55E',      // Green
  error: '#EF4444',        // Red
  warning: '#F59E0B',      // Amber
  border: '#E5E7EB',       // Light gray
  cardBg: '#F9FAFB',       // Light background
} as const;

// Tax Rates by Province
export const PROVINCE_TAX_RATES: { [key: string]: { name: string; rate: number } } = {
  ON: { name: 'Ontario', rate: 13 },
  BC: { name: 'British Columbia', rate: 12 },
  AB: { name: 'Alberta', rate: 5 },
  SK: { name: 'Saskatchewan', rate: 11 },
  MB: { name: 'Manitoba', rate: 12 },
  QC: { name: 'Quebec', rate: 14.975 },
  NB: { name: 'New Brunswick', rate: 15 },
  NS: { name: 'Nova Scotia', rate: 15 },
  PE: { name: 'Prince Edward Island', rate: 15 },
  NL: { name: 'Newfoundland and Labrador', rate: 15 },
  YT: { name: 'Yukon', rate: 5 },
  NT: { name: 'Northwest Territories', rate: 5 },
  NU: { name: 'Nunavut', rate: 5 },
};

// Work Types
export const WORK_TYPES = [
  { id: 'general_contractor', label: 'General Contractor' },
  { id: 'landscaping', label: 'Landscaping / Lawn Care' },
  { id: 'cleaning', label: 'Cleaning Services' },
  { id: 'electrician_plumber_hvac', label: 'Electrician / Plumber / HVAC' },
  { id: 'other', label: 'Other' },
];

// Invoice Methods
export const INVOICING_METHODS = [
  { id: 'paper', label: 'Paper / handwritten' },
  { id: 'spreadsheets', label: 'Spreadsheets' },
  { id: 'another_app', label: 'Another app' },
  { id: 'none', label: "I don't send invoices yet" },
];

// Invoices Per Month
export const INVOICES_PER_MONTH = [
  { id: '1-5', label: '1-5' },
  { id: '6-15', label: '6-15' },
  { id: '16-30', label: '16-30' },
  { id: '30+', label: '30+' },
];

// Document Status
export const DOCUMENT_STATUS = {
  draft: { label: 'Draft', color: '#6B7280' },
  sent: { label: 'Sent', color: '#3B82F6' },
  paid: { label: 'Paid', color: '#22C55E' },
  overdue: { label: 'Overdue', color: '#EF4444' },
};

// Free Tier Limits
export const FREE_INVOICE_LIMIT = 5;
export const PRO_PRICE = 7.99; // CAD per month
