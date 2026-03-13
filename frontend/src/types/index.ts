// User Types
export interface User {
  user_id: string;
  email: string;
  name: string;
  picture?: string;
  business_name?: string;
  business_address?: string;
  business_phone?: string;
  business_email?: string;
  business_website?: string;
  business_logo?: string;
  default_tax_rate: number;
  province: string;
  default_terms?: string;
  default_payment_instructions?: string;
  stripe_connected: boolean;
  paypal_email?: string;
  interac_email?: string;
  interac_question?: string;
  interac_answer?: string;
  invoice_count: number;
  is_pro: boolean;
  work_type?: string;
  current_invoicing_method?: string;
  invoices_per_month?: string;
  onboarding_completed: boolean;
  created_at: string;
}

// Client Types
export interface Client {
  client_id: string;
  user_id: string;
  name: string;
  company?: string;
  email?: string;
  phone?: string;
  billing_address?: string;
  notes?: string;
  is_archived: boolean;
  total_billed: number;
  invoice_count: number;
  created_at: string;
  updated_at: string;
}

export interface ClientCreate {
  name: string;
  company?: string;
  email?: string;
  phone?: string;
  billing_address?: string;
  notes?: string;
}

// Line Item Types
export interface LineItem {
  description: string;
  details?: string[]; // Bullet list details for the item
  quantity: number;
  unit_price: number;
  total: number;
}

// Document Types
export type DocumentType = 'invoice' | 'estimate' | 'quote';
export type DocumentStatus = 'draft' | 'sent' | 'paid' | 'overdue';

export interface Document {
  document_id: string;
  user_id: string;
  document_type: DocumentType;
  document_number: string;
  client_id: string;
  client_name: string;
  client_company?: string;
  client_email?: string;
  client_address?: string;
  issue_date: string;
  due_date?: string;
  line_items: LineItem[];
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  total: number;
  notes?: string;
  terms?: string;
  payment_instructions?: string;
  status: DocumentStatus;
  created_at: string;
  updated_at: string;
}

export interface DocumentCreate {
  document_type: DocumentType;
  document_number: string;
  client_id: string;
  client_name: string;
  client_company?: string;
  client_email?: string;
  client_address?: string;
  issue_date: string;
  due_date?: string;
  line_items: LineItem[];
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  total: number;
  notes?: string;
  terms?: string;
  payment_instructions?: string;
  status: DocumentStatus;
}

// Receipt Types
export interface Receipt {
  receipt_id: string;
  user_id: string;
  vendor_name?: string;
  date?: string;
  total_amount?: number;
  line_items?: string;
  client_id?: string;
  project_tag?: string;
  notes?: string;
  image_base64?: string;
  created_at: string;
}

export interface ReceiptCreate {
  vendor_name?: string;
  date?: string;
  total_amount?: number;
  line_items?: string;
  client_id?: string;
  project_tag?: string;
  notes?: string;
  image_base64?: string;
}

// Dashboard Stats
export interface DashboardStats {
  total_outstanding: number;
  total_paid_this_month: number;
  active_clients: number;
  recent_activity: Document[];
  invoice_count: number;
  is_pro: boolean;
  invoices_remaining: number | null;
}

// Onboarding Data
export interface OnboardingData {
  work_type: string;
  current_invoicing_method: string;
  invoices_per_month: string;
  business_name?: string;
}
