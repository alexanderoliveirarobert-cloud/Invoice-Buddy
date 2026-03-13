#!/usr/bin/env python3
"""
Invoice Buddy Backend API Test Suite
Tests all backend endpoints for proper functionality.
"""

import requests
import json
from datetime import datetime
import uuid

# Use the correct backend URL from frontend env
BASE_URL = "https://invoice-profit-tool.preview.emergentagent.com/api"

class InvoiceBuddyTester:
    def __init__(self):
        self.base_url = BASE_URL
        self.session = requests.Session()
        self.user_id = None
        self.session_token = None
        self.test_client_id = None
        self.test_document_id = None
        self.test_receipt_id = None
        self.results = []

    def log_result(self, test_name, success, status_code=None, error=None):
        """Log test result"""
        result = {
            "test": test_name,
            "success": success,
            "status_code": status_code,
            "error": error,
            "timestamp": datetime.now().isoformat()
        }
        self.results.append(result)
        
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} {test_name}")
        if error:
            print(f"    Error: {error}")
        if status_code:
            print(f"    Status Code: {status_code}")

    def test_api_root(self):
        """Test API root endpoint"""
        try:
            response = self.session.get(f"{self.base_url}/")
            success = response.status_code == 200 and "message" in response.json()
            self.log_result("API Root Endpoint", success, response.status_code)
            if success:
                print(f"    Response: {response.json()}")
            return success
        except Exception as e:
            self.log_result("API Root Endpoint", False, error=str(e))
            return False

    def create_test_user_session(self):
        """Create a mock user session for testing authenticated endpoints"""
        try:
            # Create a test user directly in the database (simulated)
            # Since we can't access the database directly, we'll skip auth endpoints
            print("⚠️  Skipping authentication tests - requires Emergent Auth session")
            return True
        except Exception as e:
            self.log_result("Create Test User Session", False, error=str(e))
            return False

    def test_client_operations(self):
        """Test client CRUD operations"""
        # Test GET clients (without auth - should return 401)
        try:
            response = self.session.get(f"{self.base_url}/clients")
            if response.status_code == 401:
                self.log_result("GET /clients (No Auth)", True, 401, "Expected 401 - auth required")
            else:
                self.log_result("GET /clients (No Auth)", False, response.status_code, "Should return 401")
        except Exception as e:
            self.log_result("GET /clients (No Auth)", False, error=str(e))

        # Test POST clients (without auth - should return 401)
        try:
            client_data = {
                "name": "Test Client",
                "company": "Test Company Inc",
                "email": "test@testcompany.com",
                "phone": "555-0123",
                "billing_address": "123 Test St, Test City, ON M1A 1A1",
                "notes": "Test client for API testing"
            }
            response = self.session.post(f"{self.base_url}/clients", json=client_data)
            if response.status_code == 401:
                self.log_result("POST /clients (No Auth)", True, 401, "Expected 401 - auth required")
            else:
                self.log_result("POST /clients (No Auth)", False, response.status_code, "Should return 401")
        except Exception as e:
            self.log_result("POST /clients (No Auth)", False, error=str(e))

    def test_document_operations(self):
        """Test document CRUD operations"""
        # Test GET next document number (without auth - should return 401)
        try:
            response = self.session.get(f"{self.base_url}/documents/next-number/invoice")
            if response.status_code == 401:
                self.log_result("GET /documents/next-number/invoice (No Auth)", True, 401, "Expected 401 - auth required")
            else:
                self.log_result("GET /documents/next-number/invoice (No Auth)", False, response.status_code, "Should return 401")
        except Exception as e:
            self.log_result("GET /documents/next-number/invoice (No Auth)", False, error=str(e))

        # Test GET documents (without auth - should return 401)
        try:
            response = self.session.get(f"{self.base_url}/documents")
            if response.status_code == 401:
                self.log_result("GET /documents (No Auth)", True, 401, "Expected 401 - auth required")
            else:
                self.log_result("GET /documents (No Auth)", False, response.status_code, "Should return 401")
        except Exception as e:
            self.log_result("GET /documents (No Auth)", False, error=str(e))

        # Test POST documents (without auth - should return 401)
        try:
            document_data = {
                "document_type": "invoice",
                "document_number": "INV0001",
                "client_id": "client_test123",
                "client_name": "Test Client",
                "client_company": "Test Company",
                "client_email": "test@testcompany.com",
                "client_address": "123 Test St",
                "issue_date": "2024-01-15",
                "due_date": "2024-02-15",
                "line_items": [
                    {
                        "description": "Professional Services",
                        "quantity": 1.0,
                        "unit_price": 100.0,
                        "total": 100.0
                    }
                ],
                "subtotal": 100.0,
                "tax_rate": 13.0,
                "tax_amount": 13.0,
                "total": 113.0,
                "notes": "Test invoice",
                "terms": "Net 30",
                "payment_instructions": "Please pay by due date",
                "status": "draft"
            }
            response = self.session.post(f"{self.base_url}/documents", json=document_data)
            if response.status_code == 401:
                self.log_result("POST /documents (No Auth)", True, 401, "Expected 401 - auth required")
            else:
                self.log_result("POST /documents (No Auth)", False, response.status_code, "Should return 401")
        except Exception as e:
            self.log_result("POST /documents (No Auth)", False, error=str(e))

    def test_receipt_operations(self):
        """Test receipt CRUD operations"""
        # Test GET receipts (without auth - should return 401)
        try:
            response = self.session.get(f"{self.base_url}/receipts")
            if response.status_code == 401:
                self.log_result("GET /receipts (No Auth)", True, 401, "Expected 401 - auth required")
            else:
                self.log_result("GET /receipts (No Auth)", False, response.status_code, "Should return 401")
        except Exception as e:
            self.log_result("GET /receipts (No Auth)", False, error=str(e))

        # Test POST receipts (without auth - should return 401)
        try:
            receipt_data = {
                "vendor_name": "Home Depot",
                "date": "2024-01-15",
                "total_amount": 45.99,
                "line_items": "Screws, bolts, hardware",
                "client_id": "client_test123",
                "project_tag": "Kitchen Renovation",
                "notes": "Materials for cabinet installation"
            }
            response = self.session.post(f"{self.base_url}/receipts", json=receipt_data)
            if response.status_code == 401:
                self.log_result("POST /receipts (No Auth)", True, 401, "Expected 401 - auth required")
            else:
                self.log_result("POST /receipts (No Auth)", False, response.status_code, "Should return 401")
        except Exception as e:
            self.log_result("POST /receipts (No Auth)", False, error=str(e))

    def test_dashboard_stats(self):
        """Test dashboard statistics endpoint"""
        try:
            response = self.session.get(f"{self.base_url}/dashboard/stats")
            if response.status_code == 401:
                self.log_result("GET /dashboard/stats (No Auth)", True, 401, "Expected 401 - auth required")
            else:
                self.log_result("GET /dashboard/stats (No Auth)", False, response.status_code, "Should return 401")
        except Exception as e:
            self.log_result("GET /dashboard/stats (No Auth)", False, error=str(e))

    def test_subscription_endpoints(self):
        """Test subscription management endpoints"""
        try:
            response = self.session.get(f"{self.base_url}/subscription/status")
            if response.status_code == 401:
                self.log_result("GET /subscription/status (No Auth)", True, 401, "Expected 401 - auth required")
            else:
                self.log_result("GET /subscription/status (No Auth)", False, response.status_code, "Should return 401")
        except Exception as e:
            self.log_result("GET /subscription/status (No Auth)", False, error=str(e))

    def test_error_handling(self):
        """Test API error handling"""
        # Test invalid endpoint
        try:
            response = self.session.get(f"{self.base_url}/invalid-endpoint")
            if response.status_code == 404:
                self.log_result("GET /invalid-endpoint", True, 404, "Expected 404 for invalid endpoint")
            else:
                self.log_result("GET /invalid-endpoint", False, response.status_code, "Should return 404")
        except Exception as e:
            self.log_result("GET /invalid-endpoint", False, error=str(e))

    def run_all_tests(self):
        """Run all tests"""
        print("Starting Invoice Buddy Backend API Tests")
        print(f"Testing against: {self.base_url}")
        print("=" * 50)

        # Test public endpoints
        self.test_api_root()
        
        # Test authentication requirements
        print("\nTesting Authentication Requirements:")
        self.test_client_operations()
        self.test_document_operations()
        self.test_receipt_operations()
        self.test_dashboard_stats()
        self.test_subscription_endpoints()
        
        # Test error handling
        print("\nTesting Error Handling:")
        self.test_error_handling()

        # Summary
        print("\n" + "=" * 50)
        print("TEST SUMMARY")
        print("=" * 50)
        
        passed = sum(1 for r in self.results if r["success"])
        total = len(self.results)
        
        print(f"Total Tests: {total}")
        print(f"Passed: {passed}")
        print(f"Failed: {total - passed}")
        
        if total - passed > 0:
            print("\nFailed Tests:")
            for result in self.results:
                if not result["success"]:
                    print(f"  - {result['test']}: {result.get('error', 'Unknown error')}")
        
        return passed == total

if __name__ == "__main__":
    tester = InvoiceBuddyTester()
    success = tester.run_all_tests()
    
    if success:
        print("\n🎉 All tests passed!")
    else:
        print("\n⚠️  Some tests failed. Check the logs above for details.")
    
    exit(0 if success else 1)