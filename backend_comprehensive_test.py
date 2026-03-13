#!/usr/bin/env python3
"""
Invoice Buddy Backend API Test Suite - Comprehensive Testing
Tests backend endpoints with mock authentication and real data.
"""

import requests
import json
from datetime import datetime, timezone, timedelta
import uuid
import subprocess
import os

# Use the correct backend URL from frontend env
BASE_URL = "https://invoice-profit-tool.preview.emergentagent.com/api"

class InvoiceBuddyComprehensiveTester:
    def __init__(self):
        self.base_url = BASE_URL
        self.session = requests.Session()
        self.test_user_id = f"user_{uuid.uuid4().hex[:12]}"
        self.test_session_token = f"session_{uuid.uuid4().hex}"
        self.test_client_id = None
        self.test_document_id = None
        self.test_receipt_id = None
        self.results = []

    def log_result(self, test_name, success, status_code=None, error=None, details=None):
        """Log test result"""
        result = {
            "test": test_name,
            "success": success,
            "status_code": status_code,
            "error": error,
            "details": details,
            "timestamp": datetime.now().isoformat()
        }
        self.results.append(result)
        
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} {test_name}")
        if status_code:
            print(f"    Status Code: {status_code}")
        if error:
            print(f"    Error: {error}")
        if details:
            print(f"    Details: {details}")

    def create_test_user_in_db(self):
        """Create a test user directly in MongoDB"""
        try:
            # Create test user
            user_doc = {
                "user_id": self.test_user_id,
                "email": "test@invoicebuddy.com",
                "name": "Test User",
                "picture": None,
                "business_name": "Test Construction Co",
                "business_address": "123 Test St, Toronto, ON M1A 1A1",
                "business_phone": "416-555-0123",
                "business_email": "business@testco.com",
                "business_website": "https://testco.com",
                "business_logo": None,
                "default_tax_rate": 13.0,
                "province": "ON",
                "default_terms": "Net 30",
                "default_payment_instructions": "E-transfer to business@testco.com",
                "stripe_connected": False,
                "paypal_email": None,
                "interac_email": "business@testco.com",
                "interac_question": "What is the invoice number?",
                "interac_answer": "answer",
                "invoice_count": 0,
                "is_pro": False,
                "work_type": "Contractor",
                "current_invoicing_method": "Paper/Excel",
                "invoices_per_month": "5-10",
                "onboarding_completed": True,
                "created_at": datetime.now(timezone.utc)
            }

            # Create session
            session_doc = {
                "user_id": self.test_user_id,
                "session_token": self.test_session_token,
                "expires_at": datetime.now(timezone.utc) + timedelta(days=1),
                "created_at": datetime.now(timezone.utc)
            }

            # Insert into MongoDB
            mongo_commands = [
                f'use invoice_buddy',
                f'db.users.deleteMany({{"email": "test@invoicebuddy.com"}})',
                f'db.user_sessions.deleteMany({{"user_id": "{self.test_user_id}"}})',
                f'db.users.insertOne({json.dumps(user_doc, default=str)})',
                f'db.user_sessions.insertOne({json.dumps(session_doc, default=str)})'
            ]

            for cmd in mongo_commands:
                result = subprocess.run(
                    ['mongosh', '--quiet', '--eval', cmd],
                    capture_output=True,
                    text=True
                )
                if result.returncode != 0:
                    print(f"MongoDB command failed: {cmd}")
                    print(f"Error: {result.stderr}")

            # Set session token in headers for authenticated requests
            self.session.headers.update({"Authorization": f"Bearer {self.test_session_token}"})
            
            self.log_result("Create Test User in Database", True, details=f"User ID: {self.test_user_id}")
            return True

        except Exception as e:
            self.log_result("Create Test User in Database", False, error=str(e))
            return False

    def test_authenticated_endpoints(self):
        """Test authenticated endpoints with real session"""
        
        # Test GET /auth/me
        try:
            response = self.session.get(f"{self.base_url}/auth/me")
            success = response.status_code == 200 and "user_id" in response.json()
            if success:
                user_data = response.json()
                self.log_result("GET /auth/me", True, response.status_code, 
                              details=f"User: {user_data.get('name', 'N/A')}")
            else:
                self.log_result("GET /auth/me", False, response.status_code, 
                              response.text)
        except Exception as e:
            self.log_result("GET /auth/me", False, error=str(e))

        # Test Client CRUD Operations
        self.test_client_crud()
        
        # Test Document Operations  
        self.test_document_crud()
        
        # Test Receipt Operations
        self.test_receipt_crud()
        
        # Test Dashboard Stats
        self.test_dashboard_stats_authenticated()

    def test_client_crud(self):
        """Test complete client CRUD operations"""
        
        # 1. Create client
        try:
            client_data = {
                "name": "ABC Construction Ltd",
                "company": "ABC Construction Ltd",
                "email": "contact@abcconstruction.com", 
                "phone": "416-555-9999",
                "billing_address": "456 Builder Ave, Toronto, ON M2B 2B2",
                "notes": "Residential renovation specialist"
            }
            
            response = self.session.post(f"{self.base_url}/clients", json=client_data)
            success = response.status_code == 200 and "client_id" in response.json()
            
            if success:
                client = response.json()
                self.test_client_id = client["client_id"]
                self.log_result("POST /clients (Create)", True, response.status_code,
                              details=f"Created client: {client['name']} ({self.test_client_id})")
            else:
                self.log_result("POST /clients (Create)", False, response.status_code, response.text)
                return
                
        except Exception as e:
            self.log_result("POST /clients (Create)", False, error=str(e))
            return

        # 2. Get all clients
        try:
            response = self.session.get(f"{self.base_url}/clients")
            success = response.status_code == 200 and isinstance(response.json(), list)
            
            if success:
                clients = response.json()
                self.log_result("GET /clients", True, response.status_code,
                              details=f"Retrieved {len(clients)} client(s)")
            else:
                self.log_result("GET /clients", False, response.status_code, response.text)
                
        except Exception as e:
            self.log_result("GET /clients", False, error=str(e))

        # 3. Get specific client
        if self.test_client_id:
            try:
                response = self.session.get(f"{self.base_url}/clients/{self.test_client_id}")
                success = response.status_code == 200 and response.json().get("client_id") == self.test_client_id
                
                if success:
                    client = response.json()
                    self.log_result("GET /clients/{id}", True, response.status_code,
                                  details=f"Retrieved: {client['name']}")
                else:
                    self.log_result("GET /clients/{id}", False, response.status_code, response.text)
                    
            except Exception as e:
                self.log_result("GET /clients/{id}", False, error=str(e))

        # 4. Update client
        if self.test_client_id:
            try:
                update_data = {
                    "name": "ABC Construction Ltd (Updated)",
                    "company": "ABC Construction Ltd", 
                    "email": "contact@abcconstruction.com",
                    "phone": "416-555-9999",
                    "billing_address": "456 Builder Ave, Toronto, ON M2B 2B2",
                    "notes": "Residential and commercial renovation specialist"
                }
                
                response = self.session.put(f"{self.base_url}/clients/{self.test_client_id}", json=update_data)
                success = response.status_code == 200 and "Updated" in response.json().get("name", "")
                
                if success:
                    self.log_result("PUT /clients/{id} (Update)", True, response.status_code,
                                  details="Client updated successfully")
                else:
                    self.log_result("PUT /clients/{id} (Update)", False, response.status_code, response.text)
                    
            except Exception as e:
                self.log_result("PUT /clients/{id} (Update)", False, error=str(e))

    def test_document_crud(self):
        """Test document CRUD operations"""
        
        # 1. Get next document number
        try:
            response = self.session.get(f"{self.base_url}/documents/next-number/invoice")
            success = response.status_code == 200 and "next_number" in response.json()
            
            if success:
                next_num = response.json()["next_number"]
                self.log_result("GET /documents/next-number/invoice", True, response.status_code,
                              details=f"Next number: {next_num}")
                document_number = next_num
            else:
                self.log_result("GET /documents/next-number/invoice", False, response.status_code, response.text)
                document_number = "INV0001"
                
        except Exception as e:
            self.log_result("GET /documents/next-number/invoice", False, error=str(e))
            document_number = "INV0001"

        # 2. Create document
        try:
            document_data = {
                "document_type": "invoice",
                "document_number": document_number,
                "client_id": self.test_client_id or "client_test123",
                "client_name": "ABC Construction Ltd",
                "client_company": "ABC Construction Ltd",
                "client_email": "contact@abcconstruction.com",
                "client_address": "456 Builder Ave, Toronto, ON M2B 2B2",
                "issue_date": "2024-01-15",
                "due_date": "2024-02-15", 
                "line_items": [
                    {
                        "description": "Kitchen Cabinet Installation",
                        "quantity": 1.0,
                        "unit_price": 2500.0,
                        "total": 2500.0
                    },
                    {
                        "description": "Electrical Work",
                        "quantity": 8.0,
                        "unit_price": 125.0,
                        "total": 1000.0
                    }
                ],
                "subtotal": 3500.0,
                "tax_rate": 13.0,
                "tax_amount": 455.0,
                "total": 3955.0,
                "notes": "Kitchen renovation project - Phase 1",
                "terms": "Net 30 days",
                "payment_instructions": "E-transfer to business@testco.com", 
                "status": "draft"
            }
            
            response = self.session.post(f"{self.base_url}/documents", json=document_data)
            success = response.status_code == 200 and "document_id" in response.json()
            
            if success:
                document = response.json()
                self.test_document_id = document["document_id"]
                self.log_result("POST /documents (Create Invoice)", True, response.status_code,
                              details=f"Created invoice: {document['document_number']} - ${document['total']}")
            else:
                self.log_result("POST /documents (Create Invoice)", False, response.status_code, response.text)
                
        except Exception as e:
            self.log_result("POST /documents (Create Invoice)", False, error=str(e))

        # 3. Get all documents
        try:
            response = self.session.get(f"{self.base_url}/documents")
            success = response.status_code == 200 and isinstance(response.json(), list)
            
            if success:
                documents = response.json()
                self.log_result("GET /documents", True, response.status_code,
                              details=f"Retrieved {len(documents)} document(s)")
            else:
                self.log_result("GET /documents", False, response.status_code, response.text)
                
        except Exception as e:
            self.log_result("GET /documents", False, error=str(e))

    def test_receipt_crud(self):
        """Test receipt CRUD operations"""
        
        # 1. Create receipt
        try:
            receipt_data = {
                "vendor_name": "Home Depot",
                "date": "2024-01-15",
                "total_amount": 345.67,
                "line_items": "Screws, bolts, wood glue, sandpaper",
                "client_id": self.test_client_id,
                "project_tag": "Kitchen Renovation - ABC Construction",
                "notes": "Materials for cabinet installation project"
            }
            
            response = self.session.post(f"{self.base_url}/receipts", json=receipt_data)
            success = response.status_code == 200 and "receipt_id" in response.json()
            
            if success:
                receipt = response.json()
                self.test_receipt_id = receipt["receipt_id"]
                self.log_result("POST /receipts (Create)", True, response.status_code,
                              details=f"Created receipt: {receipt['vendor_name']} - ${receipt['total_amount']}")
            else:
                self.log_result("POST /receipts (Create)", False, response.status_code, response.text)
                
        except Exception as e:
            self.log_result("POST /receipts (Create)", False, error=str(e))

        # 2. Get all receipts
        try:
            response = self.session.get(f"{self.base_url}/receipts")
            success = response.status_code == 200 and isinstance(response.json(), list)
            
            if success:
                receipts = response.json()
                self.log_result("GET /receipts", True, response.status_code,
                              details=f"Retrieved {len(receipts)} receipt(s)")
            else:
                self.log_result("GET /receipts", False, response.status_code, response.text)
                
        except Exception as e:
            self.log_result("GET /receipts", False, error=str(e))

    def test_dashboard_stats_authenticated(self):
        """Test dashboard statistics with authenticated user"""
        try:
            response = self.session.get(f"{self.base_url}/dashboard/stats")
            success = response.status_code == 200 and "total_outstanding" in response.json()
            
            if success:
                stats = response.json()
                self.log_result("GET /dashboard/stats (Authenticated)", True, response.status_code,
                              details=f"Outstanding: ${stats.get('total_outstanding', 0)}, Active Clients: {stats.get('active_clients', 0)}")
            else:
                self.log_result("GET /dashboard/stats (Authenticated)", False, response.status_code, response.text)
                
        except Exception as e:
            self.log_result("GET /dashboard/stats (Authenticated)", False, error=str(e))

    def cleanup_test_data(self):
        """Clean up test data from database"""
        try:
            mongo_commands = [
                'use invoice_buddy',
                f'db.users.deleteMany({{"email": "test@invoicebuddy.com"}})',
                f'db.user_sessions.deleteMany({{"user_id": "{self.test_user_id}"}})',
                f'db.clients.deleteMany({{"user_id": "{self.test_user_id}"}})',
                f'db.documents.deleteMany({{"user_id": "{self.test_user_id}"}})',
                f'db.receipts.deleteMany({{"user_id": "{self.test_user_id}"}})' 
            ]

            for cmd in mongo_commands:
                subprocess.run(['mongosh', '--quiet', '--eval', cmd], capture_output=True)

            self.log_result("Cleanup Test Data", True, details="Removed test user and all related data")
            
        except Exception as e:
            self.log_result("Cleanup Test Data", False, error=str(e))

    def run_all_tests(self):
        """Run comprehensive tests"""
        print("Starting Invoice Buddy Comprehensive Backend API Tests")
        print(f"Testing against: {self.base_url}")
        print("=" * 60)

        # Setup test environment
        if not self.create_test_user_in_db():
            print("Failed to create test user. Aborting tests.")
            return False

        # Run authenticated endpoint tests
        print("\nTesting Authenticated Endpoints:")
        self.test_authenticated_endpoints()

        # Cleanup 
        print("\nCleaning up test data:")
        self.cleanup_test_data()

        # Summary
        print("\n" + "=" * 60)
        print("COMPREHENSIVE TEST SUMMARY")
        print("=" * 60)
        
        passed = sum(1 for r in self.results if r["success"])
        total = len(self.results)
        
        print(f"Total Tests: {total}")
        print(f"Passed: {passed}")
        print(f"Failed: {total - passed}")
        
        # Show failed tests
        failed_tests = [r for r in self.results if not r["success"]]
        if failed_tests:
            print(f"\n❌ FAILED TESTS ({len(failed_tests)}):")
            for result in failed_tests:
                print(f"  - {result['test']}: {result.get('error', 'Unknown error')}")
        
        # Show critical functionality status
        critical_tests = [
            "Create Test User in Database",
            "GET /auth/me", 
            "POST /clients (Create)",
            "GET /clients",
            "POST /documents (Create Invoice)",
            "GET /documents",
            "POST /receipts (Create)",
            "GET /receipts", 
            "GET /dashboard/stats (Authenticated)"
        ]
        
        print(f"\n🔍 CRITICAL FUNCTIONALITY STATUS:")
        for test_name in critical_tests:
            result = next((r for r in self.results if r["test"] == test_name), None)
            if result:
                status = "✅" if result["success"] else "❌"
                print(f"  {status} {test_name}")
        
        return len(failed_tests) == 0

if __name__ == "__main__":
    tester = InvoiceBuddyComprehensiveTester()
    success = tester.run_all_tests()
    
    if success:
        print("\n🎉 All comprehensive tests passed!")
    else:
        print("\n⚠️  Some tests failed. Check the details above.")
    
    exit(0 if success else 1)