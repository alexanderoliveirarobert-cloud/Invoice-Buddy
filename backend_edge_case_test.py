#!/usr/bin/env python3
"""
Additional edge case testing for Invoice Buddy API
Testing rate limiting, edge cases, and error boundaries
"""

import requests
import json
import time
import uuid
from concurrent.futures import ThreadPoolExecutor, as_completed

# Configuration
BASE_URL = "https://invoice-profit-tool.preview.emergentagent.com/api"
AUTH_TOKEN = "test_session_a4e0f602f46d"

AUTH_HEADERS = {
    "Authorization": f"Bearer {AUTH_TOKEN}",
    "Content-Type": "application/json"
}

class EdgeCaseTestSuite:
    def __init__(self):
        self.passed = 0
        self.failed = 0
        self.results = []

    def log_result(self, test_name, passed, details=""):
        status = "✅ PASSED" if passed else "❌ FAILED"
        self.results.append(f"{status}: {test_name}")
        if details:
            self.results.append(f"   Details: {details}")
        
        if passed:
            self.passed += 1
        else:
            self.failed += 1
        
        print(f"{status}: {test_name}")
        if details:
            print(f"   Details: {details}")

    def test_rate_limiting(self):
        """Test rate limiting protection"""
        print("\n=== RATE LIMITING TESTS ===")
        
        # Test with multiple rapid requests
        try:
            def make_request(i):
                try:
                    response = requests.get(f"{BASE_URL}/", timeout=5)
                    return response.status_code
                except:
                    return None
            
            # Make 10 concurrent requests
            with ThreadPoolExecutor(max_workers=10) as executor:
                futures = [executor.submit(make_request, i) for i in range(10)]
                results = [future.result() for future in as_completed(futures)]
            
            # Check if we got mostly 200s (rate limit should allow reasonable traffic)
            success_count = sum(1 for r in results if r == 200)
            rate_limited = sum(1 for r in results if r == 429)
            
            self.log_result(
                "Rate limiting allows reasonable traffic",
                success_count >= 8,  # Allow most requests through
                f"Success: {success_count}/10, Rate limited: {rate_limited}/10"
            )
        except Exception as e:
            self.log_result("Rate limiting allows reasonable traffic", False, f"Error: {e}")

    def test_boundary_values(self):
        """Test boundary values and edge cases"""
        print("\n=== BOUNDARY VALUE TESTS ===")

        # Test maximum tax rate (100%)
        try:
            max_tax_doc = {
                "document_type": "invoice",
                "document_number": f"MAX{int(time.time())}",
                "client_id": "boundary_client",
                "client_name": "Boundary Test Client",
                "issue_date": "2024-01-15",
                "line_items": [{"description": "Test", "quantity": 1.0, "unit_price": 100.0, "total": 100.0}],
                "subtotal": 100.0,
                "tax_rate": 100.0,  # Maximum allowed
                "tax_amount": 100.0,
                "total": 200.0,
                "status": "draft"
            }
            response = requests.post(f"{BASE_URL}/documents", headers=AUTH_HEADERS, json=max_tax_doc, timeout=10)
            self.log_result(
                "Maximum tax_rate (100%) accepted",
                response.status_code == 200,
                f"Status: {response.status_code}"
            )
            if response.status_code == 200:
                # Clean up
                doc = response.json()
                requests.delete(f"{BASE_URL}/documents/{doc.get('document_id')}", headers=AUTH_HEADERS)
        except Exception as e:
            self.log_result("Maximum tax_rate (100%) accepted", False, f"Error: {e}")

        # Test zero values
        try:
            zero_doc = {
                "document_type": "estimate",
                "document_number": f"ZERO{int(time.time())}",
                "client_id": "zero_client",
                "client_name": "Zero Test Client",
                "issue_date": "2024-01-15",
                "line_items": [{"description": "Free Service", "quantity": 0.0, "unit_price": 0.0, "total": 0.0}],
                "subtotal": 0.0,
                "tax_rate": 0.0,
                "tax_amount": 0.0,
                "total": 0.0,
                "status": "draft"
            }
            response = requests.post(f"{BASE_URL}/documents", headers=AUTH_HEADERS, json=zero_doc, timeout=10)
            self.log_result(
                "Zero values accepted for estimates",
                response.status_code == 200,
                f"Status: {response.status_code}"
            )
            if response.status_code == 200:
                # Clean up
                doc = response.json()
                requests.delete(f"{BASE_URL}/documents/{doc.get('document_id')}", headers=AUTH_HEADERS)
        except Exception as e:
            self.log_result("Zero values accepted for estimates", False, f"Error: {e}")

    def test_large_data_handling(self):
        """Test handling of large data payloads"""
        print("\n=== LARGE DATA HANDLING TESTS ===")

        # Test maximum line items (100 per spec)
        try:
            line_items = []
            for i in range(50):  # Test with 50 items (within limit)
                line_items.append({
                    "description": f"Service Item {i+1}",
                    "quantity": 1.0,
                    "unit_price": 10.0,
                    "total": 10.0
                })
            
            large_doc = {
                "document_type": "invoice",
                "document_number": f"LARGE{int(time.time())}",
                "client_id": "large_client",
                "client_name": "Large Document Client",
                "issue_date": "2024-01-15",
                "line_items": line_items,
                "subtotal": 500.0,
                "tax_rate": 13.0,
                "tax_amount": 65.0,
                "total": 565.0,
                "status": "draft"
            }
            response = requests.post(f"{BASE_URL}/documents", headers=AUTH_HEADERS, json=large_doc, timeout=15)
            self.log_result(
                "Large document with 50 line items accepted",
                response.status_code == 200,
                f"Status: {response.status_code}, Items: {len(line_items)}"
            )
            if response.status_code == 200:
                # Clean up
                doc = response.json()
                requests.delete(f"{BASE_URL}/documents/{doc.get('document_id')}", headers=AUTH_HEADERS)
        except Exception as e:
            self.log_result("Large document with 50 line items accepted", False, f"Error: {e}")

    def test_unicode_and_special_chars(self):
        """Test Unicode and special character handling"""
        print("\n=== UNICODE & SPECIAL CHARACTER TESTS ===")

        # Test Unicode client name
        try:
            unicode_client = {
                "name": "José María García-López 中文测试 🏗️",
                "company": "Café & Construction™ Ltd.",
                "email": "josé@café-construction.com",
                "phone": "+1-555-CAFÉ (2233)",
                "billing_address": "123 Main St, Montréal, QC H3A 0G4"
            }
            response = requests.post(f"{BASE_URL}/clients", headers=AUTH_HEADERS, json=unicode_client, timeout=10)
            self.log_result(
                "Unicode and special characters in client data accepted",
                response.status_code == 200,
                f"Status: {response.status_code}"
            )
            if response.status_code == 200:
                # Clean up
                client = response.json()
                requests.delete(f"{BASE_URL}/clients/{client.get('client_id')}", headers=AUTH_HEADERS)
        except Exception as e:
            self.log_result("Unicode and special characters in client data accepted", False, f"Error: {e}")

    def test_document_type_variations(self):
        """Test all valid document types"""
        print("\n=== DOCUMENT TYPE VARIATION TESTS ===")

        doc_types = ["invoice", "estimate", "quote"]
        
        for doc_type in doc_types:
            try:
                test_doc = {
                    "document_type": doc_type,
                    "document_number": f"{doc_type.upper()}{int(time.time())}",
                    "client_id": f"test_{doc_type}_client",
                    "client_name": f"Test {doc_type.title()} Client",
                    "issue_date": "2024-01-15",
                    "line_items": [{"description": f"Test {doc_type}", "quantity": 1.0, "unit_price": 100.0, "total": 100.0}],
                    "subtotal": 100.0,
                    "tax_rate": 13.0,
                    "tax_amount": 13.0,
                    "total": 113.0,
                    "status": "draft"
                }
                response = requests.post(f"{BASE_URL}/documents", headers=AUTH_HEADERS, json=test_doc, timeout=10)
                self.log_result(
                    f"Document type '{doc_type}' accepted",
                    response.status_code == 200,
                    f"Status: {response.status_code}"
                )
                if response.status_code == 200:
                    # Clean up
                    doc = response.json()
                    requests.delete(f"{BASE_URL}/documents/{doc.get('document_id')}", headers=AUTH_HEADERS)
            except Exception as e:
                self.log_result(f"Document type '{doc_type}' accepted", False, f"Error: {e}")

    def test_search_functionality(self):
        """Test search functionality thoroughly"""
        print("\n=== SEARCH FUNCTIONALITY TESTS ===")

        # Test document search with existing data
        try:
            # Search for INV0001
            response = requests.get(f"{BASE_URL}/documents?search=INV0001", headers=AUTH_HEADERS, timeout=10)
            if response.status_code == 200:
                docs = response.json()
                found_inv0001 = any(doc.get("document_number") == "INV0001" for doc in docs)
                self.log_result(
                    "Document search finds exact match",
                    found_inv0001,
                    f"Found INV0001: {found_inv0001}, Total results: {len(docs)}"
                )
            else:
                self.log_result("Document search finds exact match", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("Document search finds exact match", False, f"Error: {e}")

        # Test partial search
        try:
            response = requests.get(f"{BASE_URL}/documents?search=Acme", headers=AUTH_HEADERS, timeout=10)
            if response.status_code == 200:
                docs = response.json()
                found_acme = any("Acme" in (doc.get("client_name", "") + doc.get("client_company", "")) for doc in docs)
                self.log_result(
                    "Document search finds partial client name match",
                    found_acme,
                    f"Found Acme client: {found_acme}, Total results: {len(docs)}"
                )
            else:
                self.log_result("Document search finds partial client name match", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("Document search finds partial client name match", False, f"Error: {e}")

    def test_error_response_format(self):
        """Test that error responses follow expected format and don't leak internal info"""
        print("\n=== ERROR RESPONSE FORMAT TESTS ===")

        # Test validation error format
        try:
            invalid_doc = {
                "document_type": "INVALID_TYPE",
                "document_number": "TEST",
                "client_id": "test",
                "client_name": "",  # Also invalid (empty)
                "issue_date": "invalid-date",
                "tax_rate": 999  # Also invalid
            }
            response = requests.post(f"{BASE_URL}/documents", headers=AUTH_HEADERS, json=invalid_doc, timeout=10)
            if response.status_code == 422:
                error_data = response.json()
                # Check that we get structured validation errors
                has_detail = "detail" in error_data
                # Ensure no stack traces or internal paths are leaked
                response_text = response.text.lower()
                no_stack_trace = "traceback" not in response_text and "file \"" not in response_text
                
                self.log_result(
                    "Validation errors properly formatted without internal info leakage",
                    has_detail and no_stack_trace,
                    f"Has detail: {has_detail}, No stack trace: {no_stack_trace}"
                )
            else:
                self.log_result("Validation errors properly formatted without internal info leakage", False, 
                              f"Expected 422, got {response.status_code}")
        except Exception as e:
            self.log_result("Validation errors properly formatted without internal info leakage", False, f"Error: {e}")

    def run_all_tests(self):
        """Run all edge case test suites"""
        print("🧪 STARTING INVOICE BUDDY API EDGE CASE TESTING")
        print(f"🎯 Testing URL: {BASE_URL}")
        print("=" * 80)
        
        self.test_rate_limiting()
        self.test_boundary_values()
        self.test_large_data_handling()
        self.test_unicode_and_special_chars()
        self.test_document_type_variations()
        self.test_search_functionality()
        self.test_error_response_format()
        
        print("\n" + "=" * 80)
        print("📊 EDGE CASE TEST RESULTS:")
        print(f"✅ PASSED: {self.passed}")
        print(f"❌ FAILED: {self.failed}")
        if self.passed + self.failed > 0:
            print(f"📈 SUCCESS RATE: {(self.passed / (self.passed + self.failed) * 100):.1f}%")
        
        if self.failed > 0:
            print("\n🚨 FAILED TESTS:")
            for result in self.results:
                if "❌ FAILED" in result:
                    print(result)
        
        print("=" * 80)
        return self.passed, self.failed

if __name__ == "__main__":
    suite = EdgeCaseTestSuite()
    suite.run_all_tests()