#!/usr/bin/env python3
"""
Backend Test Suite for Invoice Buddy Profit Calculator Feature
Tests the API endpoints required for the Profit Calculator functionality
"""

import requests
import json
import sys
from datetime import datetime

# Test Configuration
BASE_URL = "https://invoice-profit-tool.preview.emergentagent.com/api"
TEST_SESSION_TOKEN = "test_session_a4e0f602f46d"
TEST_USER_ID = "user_test123"

# Test Headers
HEADERS = {
    "Authorization": f"Bearer {TEST_SESSION_TOKEN}",
    "Content-Type": "application/json"
}

class ProfitCalculatorBackendTest:
    def __init__(self):
        self.passed = 0
        self.failed = 0
        self.errors = []

    def log_result(self, test_name, passed, message=""):
        if passed:
            print(f"✅ {test_name}")
            self.passed += 1
        else:
            print(f"❌ {test_name}: {message}")
            self.failed += 1
            self.errors.append(f"{test_name}: {message}")

    def test_auth_me(self):
        """Test 1: GET /api/auth/me - Verify authentication works with test token"""
        try:
            response = requests.get(f"{BASE_URL}/auth/me", headers=HEADERS, timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                
                # Verify response structure
                required_fields = ["user_id", "email", "name"]
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    self.log_result("AUTH /auth/me", False, f"Missing required fields: {missing_fields}")
                else:
                    # Verify user_id matches test user
                    if data.get("user_id") == TEST_USER_ID:
                        self.log_result("AUTH /auth/me", True, f"Authenticated as {data.get('name', 'Unknown')} ({data.get('email', 'No email')})")
                    else:
                        self.log_result("AUTH /auth/me", False, f"Expected user_id {TEST_USER_ID}, got {data.get('user_id')}")
            else:
                self.log_result("AUTH /auth/me", False, f"HTTP {response.status_code}: {response.text}")
                
        except requests.exceptions.RequestException as e:
            self.log_result("AUTH /auth/me", False, f"Request failed: {str(e)}")

    def test_get_all_documents(self):
        """Test 2: GET /api/documents - Verify documents endpoint returns proper data structure"""
        try:
            response = requests.get(f"{BASE_URL}/documents", headers=HEADERS, timeout=10)
            
            if response.status_code == 200:
                documents = response.json()
                
                if not isinstance(documents, list):
                    self.log_result("GET /documents", False, "Response is not a list")
                    return
                
                if len(documents) == 0:
                    self.log_result("GET /documents", True, "No documents found (empty list returned)")
                    return
                
                # Check first document structure for required fields
                doc = documents[0]
                required_fields = ["document_id", "document_number", "client_name", "total", "document_type", "status"]
                missing_fields = [field for field in required_fields if field not in doc]
                
                if missing_fields:
                    self.log_result("GET /documents", False, f"Missing required fields in document: {missing_fields}")
                else:
                    self.log_result("GET /documents", True, f"Found {len(documents)} documents with correct structure")
                    
                    # Show test data for verification
                    print(f"   📋 Sample documents:")
                    for doc in documents[:3]:  # Show first 3 documents
                        print(f"      - {doc.get('document_number')} | {doc.get('client_name')} | ${doc.get('total', 0):.2f} | {doc.get('status')}")
                        
            else:
                self.log_result("GET /documents", False, f"HTTP {response.status_code}: {response.text}")
                
        except requests.exceptions.RequestException as e:
            self.log_result("GET /documents", False, f"Request failed: {str(e)}")

    def test_get_invoices_filtered(self):
        """Test 3: GET /api/documents?doc_type=invoice - Verify invoice filtering for Profit Calculator"""
        try:
            response = requests.get(f"{BASE_URL}/documents?doc_type=invoice", headers=HEADERS, timeout=10)
            
            if response.status_code == 200:
                invoices = response.json()
                
                if not isinstance(invoices, list):
                    self.log_result("GET /documents?doc_type=invoice", False, "Response is not a list")
                    return
                
                if len(invoices) == 0:
                    self.log_result("GET /documents?doc_type=invoice", True, "No invoices found (empty list returned)")
                    return
                
                # Verify all returned documents are invoices
                non_invoices = [doc for doc in invoices if doc.get('document_type') != 'invoice']
                if non_invoices:
                    self.log_result("GET /documents?doc_type=invoice", False, f"Filter failed: found {len(non_invoices)} non-invoice documents")
                    return
                
                # Check structure of invoice data for Profit Calculator requirements
                invoice = invoices[0]
                required_fields = ["document_id", "document_number", "client_name", "total", "status"]
                missing_fields = [field for field in required_fields if field not in invoice]
                
                if missing_fields:
                    self.log_result("GET /documents?doc_type=invoice", False, f"Missing required fields: {missing_fields}")
                else:
                    self.log_result("GET /documents?doc_type=invoice", True, f"Found {len(invoices)} invoices with correct structure")
                    
                    # Show test invoice data
                    print(f"   💰 Test invoices found:")
                    for inv in invoices:
                        status_emoji = {"draft": "📝", "sent": "📤", "paid": "✅", "overdue": "⏰"}.get(inv.get('status', ''), "❓")
                        print(f"      {status_emoji} {inv.get('document_number')} - {inv.get('client_name')} - ${inv.get('total', 0):.2f} ({inv.get('status')})")
                        
            else:
                self.log_result("GET /documents?doc_type=invoice", False, f"HTTP {response.status_code}: {response.text}")
                
        except requests.exceptions.RequestException as e:
            self.log_result("GET /documents?doc_type=invoice", False, f"Request failed: {str(e)}")

    def test_dashboard_stats(self):
        """Test 4: GET /api/dashboard/stats - Verify dashboard stats endpoint"""
        try:
            response = requests.get(f"{BASE_URL}/dashboard/stats", headers=HEADERS, timeout=10)
            
            if response.status_code == 200:
                stats = response.json()
                
                # Check required fields for dashboard
                required_fields = ["total_outstanding", "total_paid_this_month", "active_clients", "invoice_count", "is_pro"]
                missing_fields = [field for field in required_fields if field not in stats]
                
                if missing_fields:
                    self.log_result("GET /dashboard/stats", False, f"Missing required fields: {missing_fields}")
                else:
                    self.log_result("GET /dashboard/stats", True, "Dashboard stats structure is correct")
                    
                    # Show dashboard data
                    print(f"   📊 Dashboard stats:")
                    print(f"      - Outstanding: ${stats.get('total_outstanding', 0):.2f}")
                    print(f"      - Paid this month: ${stats.get('total_paid_this_month', 0):.2f}")
                    print(f"      - Active clients: {stats.get('active_clients', 0)}")
                    print(f"      - Invoice count: {stats.get('invoice_count', 0)}")
                    print(f"      - Is Pro: {stats.get('is_pro', False)}")
                    
            else:
                self.log_result("GET /dashboard/stats", False, f"HTTP {response.status_code}: {response.text}")
                
        except requests.exceptions.RequestException as e:
            self.log_result("GET /dashboard/stats", False, f"Request failed: {str(e)}")

    def test_api_root(self):
        """Test 5: GET /api/ - Verify API root endpoint is accessible"""
        try:
            response = requests.get(f"{BASE_URL}/", timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                if "message" in data and "version" in data:
                    self.log_result("API Root", True, f"API accessible - {data.get('message')} v{data.get('version')}")
                else:
                    self.log_result("API Root", False, "Missing message or version in response")
            else:
                self.log_result("API Root", False, f"HTTP {response.status_code}: {response.text}")
                
        except requests.exceptions.RequestException as e:
            self.log_result("API Root", False, f"Request failed: {str(e)}")

    def test_profit_calculator_data_flow(self):
        """Test 6: End-to-end data flow for Profit Calculator"""
        try:
            # Step 1: Get invoices for selection
            response = requests.get(f"{BASE_URL}/documents?doc_type=invoice", headers=HEADERS, timeout=10)
            
            if response.status_code != 200:
                self.log_result("Profit Calculator Data Flow", False, f"Failed to fetch invoices: HTTP {response.status_code}")
                return
            
            invoices = response.json()
            if not invoices:
                self.log_result("Profit Calculator Data Flow", True, "No invoices available for profit calculation")
                return
            
            # Step 2: Verify invoice has required fields for profit calculation
            test_invoice = invoices[0]
            required_fields = ["document_id", "document_number", "client_name", "total", "status", "line_items"]
            missing_fields = [field for field in required_fields if field not in test_invoice]
            
            if missing_fields:
                self.log_result("Profit Calculator Data Flow", False, f"Invoice missing fields for profit calc: {missing_fields}")
                return
            
            # Step 3: Simulate profit calculation
            revenue = test_invoice.get("total", 0)
            if not isinstance(revenue, (int, float)) or revenue <= 0:
                self.log_result("Profit Calculator Data Flow", False, f"Invalid revenue value: {revenue}")
                return
            
            # Step 4: Verify line items structure (for detailed cost analysis if needed)
            line_items = test_invoice.get("line_items", [])
            if not isinstance(line_items, list):
                self.log_result("Profit Calculator Data Flow", False, "Line items is not a list")
                return
            
            # All checks passed - profit calculator can work with this data
            self.log_result("Profit Calculator Data Flow", True, f"Invoice {test_invoice.get('document_number')} ready for profit calculation (Revenue: ${revenue:.2f})")
            
        except Exception as e:
            self.log_result("Profit Calculator Data Flow", False, f"Test failed: {str(e)}")

    def run_all_tests(self):
        """Run all backend tests for Profit Calculator feature"""
        print("🧪 PROFIT CALCULATOR BACKEND API TESTS")
        print("="*50)
        print(f"Testing against: {BASE_URL}")
        print(f"Session Token: {TEST_SESSION_TOKEN}")
        print(f"Expected User: {TEST_USER_ID}")
        print()
        
        # Run tests
        self.test_api_root()
        self.test_auth_me() 
        self.test_get_all_documents()
        self.test_get_invoices_filtered()
        self.test_dashboard_stats()
        self.test_profit_calculator_data_flow()
        
        # Summary
        print()
        print("="*50)
        print("📊 TEST SUMMARY")
        print(f"✅ Passed: {self.passed}")
        print(f"❌ Failed: {self.failed}")
        print(f"📈 Success Rate: {(self.passed/(self.passed + self.failed)*100) if (self.passed + self.failed) > 0 else 0:.1f}%")
        
        if self.errors:
            print("\n🚨 ERRORS FOUND:")
            for error in self.errors:
                print(f"  • {error}")
        
        if self.failed == 0:
            print("\n🎉 ALL TESTS PASSED! Profit Calculator backend is ready.")
            return True
        else:
            print(f"\n⚠️  {self.failed} test(s) failed. See errors above.")
            return False

if __name__ == "__main__":
    tester = ProfitCalculatorBackendTest()
    success = tester.run_all_tests()
    sys.exit(0 if success else 1)