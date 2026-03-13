#!/usr/bin/env python3
"""
Comprehensive security and performance testing for Invoice Buddy API
Testing production-hardened features after major security update
"""

import requests
import json
import time
import uuid
from datetime import datetime

# Configuration
BASE_URL = "https://invoice-profit-tool.preview.emergentagent.com/api"
AUTH_TOKEN = "test_session_a4e0f602f46d"

# Headers for authenticated requests
AUTH_HEADERS = {
    "Authorization": f"Bearer {AUTH_TOKEN}",
    "Content-Type": "application/json"
}

# Headers for unauthenticated requests
NO_AUTH_HEADERS = {
    "Content-Type": "application/json"
}

class SecurityTestSuite:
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

    def test_auth_security(self):
        """Test authentication security"""
        print("\n=== AUTHENTICATION SECURITY TESTS ===")
        
        # Test 1: Unauthenticated request should return 401
        try:
            response = requests.get(f"{BASE_URL}/auth/me", headers=NO_AUTH_HEADERS, timeout=10)
            self.log_result(
                "Unauthenticated /auth/me returns 401",
                response.status_code == 401,
                f"Status: {response.status_code}"
            )
        except Exception as e:
            self.log_result("Unauthenticated /auth/me returns 401", False, f"Error: {e}")

        # Test 2: Invalid token should return 401
        try:
            invalid_headers = {"Authorization": "Bearer invalid_token", "Content-Type": "application/json"}
            response = requests.get(f"{BASE_URL}/auth/me", headers=invalid_headers, timeout=10)
            self.log_result(
                "Invalid token returns 401",
                response.status_code == 401,
                f"Status: {response.status_code}"
            )
        except Exception as e:
            self.log_result("Invalid token returns 401", False, f"Error: {e}")

        # Test 3: Valid token should work
        try:
            response = requests.get(f"{BASE_URL}/auth/me", headers=AUTH_HEADERS, timeout=10)
            if response.status_code == 200:
                user_data = response.json()
                self.log_result(
                    "Valid token returns user data",
                    "user_id" in user_data and user_data.get("user_id") == "user_test123",
                    f"User ID: {user_data.get('user_id', 'None')}"
                )
            else:
                self.log_result("Valid token returns user data", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("Valid token returns user data", False, f"Error: {e}")

    def test_crud_endpoints(self):
        """Test all CRUD endpoints work properly"""
        print("\n=== CRUD ENDPOINTS TESTS ===")
        
        # Test 4: GET /documents
        try:
            response = requests.get(f"{BASE_URL}/documents", headers=AUTH_HEADERS, timeout=10)
            if response.status_code == 200:
                docs = response.json()
                has_test_data = any(doc.get("document_id") in ["doc_test001", "doc_test002"] for doc in docs)
                self.log_result(
                    "GET /documents returns test data",
                    has_test_data,
                    f"Found {len(docs)} documents, test data present: {has_test_data}"
                )
            else:
                self.log_result("GET /documents returns test data", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("GET /documents returns test data", False, f"Error: {e}")

        # Test 5: GET /documents/{id} with valid ID
        try:
            response = requests.get(f"{BASE_URL}/documents/doc_test001", headers=AUTH_HEADERS, timeout=10)
            if response.status_code == 200:
                doc = response.json()
                self.log_result(
                    "GET /documents/{id} returns specific document",
                    doc.get("document_number") == "INV0001" and doc.get("total") == 6215.0,
                    f"Doc number: {doc.get('document_number')}, Total: {doc.get('total')}"
                )
            else:
                self.log_result("GET /documents/{id} returns specific document", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("GET /documents/{id} returns specific document", False, f"Error: {e}")

        # Test 6: GET /clients
        try:
            response = requests.get(f"{BASE_URL}/clients", headers=AUTH_HEADERS, timeout=10)
            if response.status_code == 200:
                clients = response.json()
                self.log_result(
                    "GET /clients works",
                    isinstance(clients, list),
                    f"Found {len(clients)} clients"
                )
            else:
                self.log_result("GET /clients works", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("GET /clients works", False, f"Error: {e}")

        # Test 7: GET /receipts
        try:
            response = requests.get(f"{BASE_URL}/receipts", headers=AUTH_HEADERS, timeout=10)
            self.log_result(
                "GET /receipts works",
                response.status_code == 200,
                f"Status: {response.status_code}"
            )
        except Exception as e:
            self.log_result("GET /receipts works", False, f"Error: {e}")

        # Test 8: GET /dashboard/stats
        try:
            response = requests.get(f"{BASE_URL}/dashboard/stats", headers=AUTH_HEADERS, timeout=10)
            if response.status_code == 200:
                stats = response.json()
                expected_fields = ["total_outstanding", "total_paid_this_month", "active_clients"]
                has_fields = all(field in stats for field in expected_fields)
                self.log_result(
                    "GET /dashboard/stats returns proper structure",
                    has_fields,
                    f"Fields present: {list(stats.keys())}"
                )
            else:
                self.log_result("GET /dashboard/stats returns proper structure", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("GET /dashboard/stats returns proper structure", False, f"Error: {e}")

        # Test 9: GET /profit-calculations
        try:
            response = requests.get(f"{BASE_URL}/profit-calculations", headers=AUTH_HEADERS, timeout=10)
            self.log_result(
                "GET /profit-calculations works",
                response.status_code == 200,
                f"Status: {response.status_code}"
            )
        except Exception as e:
            self.log_result("GET /profit-calculations works", False, f"Error: {e}")

    def test_input_validation(self):
        """Test input validation rejects bad data"""
        print("\n=== INPUT VALIDATION TESTS ===")

        # Test 10: Invalid document type
        try:
            invalid_doc = {
                "document_type": "HACK",
                "document_number": "TEST001",
                "client_id": "test_client",
                "client_name": "Test Client",
                "issue_date": "2024-01-01",
                "line_items": [],
                "subtotal": 0,
                "tax_rate": 13,
                "tax_amount": 0,
                "total": 0,
                "status": "draft"
            }
            response = requests.post(f"{BASE_URL}/documents", 
                                   headers=AUTH_HEADERS, 
                                   json=invalid_doc, 
                                   timeout=10)
            self.log_result(
                "Invalid document_type rejected",
                response.status_code == 422,  # Validation error
                f"Status: {response.status_code}, Response: {response.text[:200]}"
            )
        except Exception as e:
            self.log_result("Invalid document_type rejected", False, f"Error: {e}")

        # Test 11: Invalid status
        try:
            invalid_doc = {
                "document_type": "invoice",
                "document_number": "TEST002",
                "client_id": "test_client",
                "client_name": "Test Client", 
                "issue_date": "2024-01-01",
                "line_items": [],
                "subtotal": 0,
                "tax_rate": 13,
                "tax_amount": 0,
                "total": 0,
                "status": "INVALID"
            }
            response = requests.post(f"{BASE_URL}/documents",
                                   headers=AUTH_HEADERS,
                                   json=invalid_doc,
                                   timeout=10)
            self.log_result(
                "Invalid status rejected",
                response.status_code == 422,
                f"Status: {response.status_code}, Response: {response.text[:200]}"
            )
        except Exception as e:
            self.log_result("Invalid status rejected", False, f"Error: {e}")

        # Test 12: Invalid tax rate (over 100)
        try:
            invalid_doc = {
                "document_type": "invoice",
                "document_number": "TEST003",
                "client_id": "test_client",
                "client_name": "Test Client",
                "issue_date": "2024-01-01",
                "line_items": [],
                "subtotal": 0,
                "tax_rate": 999,  # Invalid: over 100
                "tax_amount": 0,
                "total": 0,
                "status": "draft"
            }
            response = requests.post(f"{BASE_URL}/documents",
                                   headers=AUTH_HEADERS,
                                   json=invalid_doc,
                                   timeout=10)
            self.log_result(
                "Invalid tax_rate (999) rejected",
                response.status_code == 422,
                f"Status: {response.status_code}, Response: {response.text[:200]}"
            )
        except Exception as e:
            self.log_result("Invalid tax_rate (999) rejected", False, f"Error: {e}")

        # Test 13: Empty client name
        try:
            empty_client = {
                "name": "",  # Invalid: empty string
                "company": "Test Company"
            }
            response = requests.post(f"{BASE_URL}/clients",
                                   headers=AUTH_HEADERS,
                                   json=empty_client,
                                   timeout=10)
            self.log_result(
                "Empty client name rejected",
                response.status_code == 422,
                f"Status: {response.status_code}, Response: {response.text[:200]}"
            )
        except Exception as e:
            self.log_result("Empty client name rejected", False, f"Error: {e}")

    def test_pagination(self):
        """Test pagination functionality"""
        print("\n=== PAGINATION TESTS ===")

        # Test 14: Limit parameter
        try:
            response = requests.get(f"{BASE_URL}/documents?limit=1", headers=AUTH_HEADERS, timeout=10)
            if response.status_code == 200:
                docs = response.json()
                self.log_result(
                    "Pagination limit=1 works",
                    len(docs) <= 1,
                    f"Returned {len(docs)} documents (expected ≤1)"
                )
            else:
                self.log_result("Pagination limit=1 works", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("Pagination limit=1 works", False, f"Error: {e}")

        # Test 15: Skip parameter
        try:
            # Get first document
            response1 = requests.get(f"{BASE_URL}/documents?limit=1&skip=0", headers=AUTH_HEADERS, timeout=10)
            # Get second document 
            response2 = requests.get(f"{BASE_URL}/documents?limit=1&skip=1", headers=AUTH_HEADERS, timeout=10)
            
            if response1.status_code == 200 and response2.status_code == 200:
                docs1 = response1.json()
                docs2 = response2.json()
                
                # They should be different documents (if there are at least 2)
                different = len(docs1) == 0 or len(docs2) == 0 or docs1[0].get("document_id") != docs2[0].get("document_id")
                self.log_result(
                    "Pagination skip parameter works",
                    different,
                    f"Skip=0: {len(docs1)} docs, Skip=1: {len(docs2)} docs, Different: {different}"
                )
            else:
                self.log_result("Pagination skip parameter works", False, 
                              f"Status1: {response1.status_code}, Status2: {response2.status_code}")
        except Exception as e:
            self.log_result("Pagination skip parameter works", False, f"Error: {e}")

    def test_regex_injection_protection(self):
        """Test regex injection protection"""
        print("\n=== REGEX INJECTION PROTECTION TESTS ===")

        # Test 16: Malicious regex in client search
        try:
            response = requests.get(f"{BASE_URL}/clients?search=.*malicious.*", headers=AUTH_HEADERS, timeout=10)
            if response.status_code == 200:
                clients = response.json()
                # Should not return all clients (regex should be escaped)
                self.log_result(
                    "Regex injection in client search blocked",
                    len(clients) == 0 or not any("malicious" not in str(client).lower() for client in clients),
                    f"Returned {len(clients)} clients with search '.*malicious.*'"
                )
            else:
                self.log_result("Regex injection in client search blocked", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("Regex injection in client search blocked", False, f"Error: {e}")

        # Test 17: MongoDB injection attempt in document search
        try:
            response = requests.get(f"{BASE_URL}/documents?search=($gt)", headers=AUTH_HEADERS, timeout=10)
            if response.status_code == 200:
                docs = response.json()
                # Should safely handle the search without breaking
                self.log_result(
                    "MongoDB injection attempt safely handled",
                    True,  # If we get here, it didn't crash
                    f"Search '($gt)' returned {len(docs)} documents safely"
                )
            else:
                self.log_result("MongoDB injection attempt safely handled", False, f"Status: {response.status_code}")
        except Exception as e:
            self.log_result("MongoDB injection attempt safely handled", False, f"Error: {e}")

    def test_404_error_handling(self):
        """Test 404 error handling"""
        print("\n=== 404 ERROR HANDLING TESTS ===")

        # Test 18: Nonexistent document
        try:
            response = requests.get(f"{BASE_URL}/documents/nonexistent", headers=AUTH_HEADERS, timeout=10)
            self.log_result(
                "GET nonexistent document returns 404",
                response.status_code == 404,
                f"Status: {response.status_code}"
            )
        except Exception as e:
            self.log_result("GET nonexistent document returns 404", False, f"Error: {e}")

        # Test 19: Delete nonexistent client
        try:
            response = requests.delete(f"{BASE_URL}/clients/nonexistent", headers=AUTH_HEADERS, timeout=10)
            self.log_result(
                "DELETE nonexistent client returns 404",
                response.status_code == 404,
                f"Status: {response.status_code}"
            )
        except Exception as e:
            self.log_result("DELETE nonexistent client returns 404", False, f"Error: {e}")

        # Test 20: Nonexistent profit calculation
        try:
            response = requests.get(f"{BASE_URL}/profit-calculations/nonexistent", headers=AUTH_HEADERS, timeout=10)
            self.log_result(
                "GET nonexistent profit calculation returns 404",
                response.status_code == 404,
                f"Status: {response.status_code}"
            )
        except Exception as e:
            self.log_result("GET nonexistent profit calculation returns 404", False, f"Error: {e}")

    def test_create_operations(self):
        """Test CREATE operations with valid data"""
        print("\n=== CREATE OPERATIONS TESTS ===")

        # Test 21: Create valid document
        try:
            valid_doc = {
                "document_type": "invoice",
                "document_number": f"TEST{int(time.time())}",
                "client_id": "test_client_001",
                "client_name": "Acme Corporation",
                "client_company": "Acme Corp",
                "issue_date": "2024-01-15",
                "line_items": [
                    {
                        "description": "Professional Services",
                        "quantity": 1.0,
                        "unit_price": 1500.0,
                        "total": 1500.0
                    }
                ],
                "subtotal": 1500.0,
                "tax_rate": 13.0,
                "tax_amount": 195.0,
                "total": 1695.0,
                "status": "draft",
                "notes": "Test invoice creation"
            }
            response = requests.post(f"{BASE_URL}/documents",
                                   headers=AUTH_HEADERS,
                                   json=valid_doc,
                                   timeout=10)
            if response.status_code == 200:
                doc = response.json()
                self.log_result(
                    "CREATE valid document succeeds",
                    "document_id" in doc and doc.get("total") == 1695.0,
                    f"Created document ID: {doc.get('document_id')}, Total: {doc.get('total')}"
                )
                # Store for later tests
                self.created_doc_id = doc.get("document_id")
            else:
                self.log_result("CREATE valid document succeeds", False, 
                              f"Status: {response.status_code}, Response: {response.text[:200]}")
        except Exception as e:
            self.log_result("CREATE valid document succeeds", False, f"Error: {e}")

        # Test 22: Create valid client
        try:
            valid_client = {
                "name": "Jane Smith",
                "company": "Smith Consulting",
                "email": "jane@smithconsulting.com",
                "phone": "+1-416-555-0123",
                "billing_address": "456 Queen St W, Toronto, ON M5V 2A8"
            }
            response = requests.post(f"{BASE_URL}/clients",
                                   headers=AUTH_HEADERS,
                                   json=valid_client,
                                   timeout=10)
            if response.status_code == 200:
                client = response.json()
                self.log_result(
                    "CREATE valid client succeeds",
                    "client_id" in client and client.get("name") == "Jane Smith",
                    f"Created client ID: {client.get('client_id')}, Name: {client.get('name')}"
                )
                self.created_client_id = client.get("client_id")
            else:
                self.log_result("CREATE valid client succeeds", False,
                              f"Status: {response.status_code}, Response: {response.text[:200]}")
        except Exception as e:
            self.log_result("CREATE valid client succeeds", False, f"Error: {e}")

    def test_update_delete_operations(self):
        """Test UPDATE and DELETE operations"""
        print("\n=== UPDATE & DELETE OPERATIONS TESTS ===")

        # Test 23: Update document (if we created one)
        if hasattr(self, 'created_doc_id') and self.created_doc_id:
            try:
                update_data = {
                    "document_type": "invoice",
                    "document_number": f"UPDATED{int(time.time())}",
                    "client_id": "test_client_001",
                    "client_name": "Acme Corporation UPDATED",
                    "client_company": "Acme Corp",
                    "issue_date": "2024-01-15",
                    "line_items": [
                        {
                            "description": "Updated Professional Services",
                            "quantity": 2.0,
                            "unit_price": 1500.0,
                            "total": 3000.0
                        }
                    ],
                    "subtotal": 3000.0,
                    "tax_rate": 13.0,
                    "tax_amount": 390.0,
                    "total": 3390.0,
                    "status": "draft"
                }
                response = requests.put(f"{BASE_URL}/documents/{self.created_doc_id}",
                                      headers=AUTH_HEADERS,
                                      json=update_data,
                                      timeout=10)
                if response.status_code == 200:
                    doc = response.json()
                    self.log_result(
                        "UPDATE document succeeds",
                        doc.get("total") == 3390.0 and "UPDATED" in doc.get("client_name", ""),
                        f"Updated total: {doc.get('total')}, Client: {doc.get('client_name')}"
                    )
                else:
                    self.log_result("UPDATE document succeeds", False,
                                  f"Status: {response.status_code}, Response: {response.text[:200]}")
            except Exception as e:
                self.log_result("UPDATE document succeeds", False, f"Error: {e}")

        # Test 24: Delete document (if we created one)
        if hasattr(self, 'created_doc_id') and self.created_doc_id:
            try:
                response = requests.delete(f"{BASE_URL}/documents/{self.created_doc_id}",
                                         headers=AUTH_HEADERS,
                                         timeout=10)
                self.log_result(
                    "DELETE document succeeds",
                    response.status_code == 200,
                    f"Status: {response.status_code}"
                )
            except Exception as e:
                self.log_result("DELETE document succeeds", False, f"Error: {e}")

        # Test 25: Delete client (if we created one) 
        if hasattr(self, 'created_client_id') and self.created_client_id:
            try:
                response = requests.delete(f"{BASE_URL}/clients/{self.created_client_id}",
                                         headers=AUTH_HEADERS,
                                         timeout=10)
                self.log_result(
                    "DELETE client succeeds",
                    response.status_code == 200,
                    f"Status: {response.status_code}"
                )
            except Exception as e:
                self.log_result("DELETE client succeeds", False, f"Error: {e}")

    def test_profit_calculations_crud(self):
        """Test profit calculations CRUD operations"""
        print("\n=== PROFIT CALCULATIONS CRUD TESTS ===")

        # Test 26: Create profit calculation
        try:
            profit_data = {
                "invoice_id": "doc_test001",
                "invoice_number": "INV0001",
                "client_name": "Acme Corp",
                "revenue": 6215.0,
                "expenses": [
                    {"name": "Materials", "amount": 2000.0},
                    {"name": "Labor", "amount": 1500.0}
                ],
                "total_expenses": 3500.0,
                "net_profit": 2715.0,
                "profit_percentage": 43.7
            }
            response = requests.post(f"{BASE_URL}/profit-calculations",
                                   headers=AUTH_HEADERS,
                                   json=profit_data,
                                   timeout=10)
            if response.status_code == 200:
                calc = response.json()
                self.log_result(
                    "CREATE profit calculation succeeds",
                    "calculation_id" in calc and calc.get("net_profit") == 2715.0,
                    f"Created calc ID: {calc.get('calculation_id')}, Profit: ${calc.get('net_profit')}"
                )
                self.created_calc_id = calc.get("calculation_id")
            else:
                self.log_result("CREATE profit calculation succeeds", False,
                              f"Status: {response.status_code}, Response: {response.text[:200]}")
        except Exception as e:
            self.log_result("CREATE profit calculation succeeds", False, f"Error: {e}")

        # Test 27: Update profit calculation (if created)
        if hasattr(self, 'created_calc_id') and self.created_calc_id:
            try:
                update_data = {
                    "invoice_id": "doc_test001",
                    "invoice_number": "INV0001",
                    "client_name": "Acme Corp",
                    "revenue": 6215.0,
                    "expenses": [
                        {"name": "Materials", "amount": 2200.0},  # Updated
                        {"name": "Labor", "amount": 1500.0},
                        {"name": "Equipment Rental", "amount": 300.0}  # Added
                    ],
                    "total_expenses": 4000.0,
                    "net_profit": 2215.0,
                    "profit_percentage": 35.6
                }
                response = requests.put(f"{BASE_URL}/profit-calculations/{self.created_calc_id}",
                                      headers=AUTH_HEADERS,
                                      json=update_data,
                                      timeout=10)
                if response.status_code == 200:
                    calc = response.json()
                    self.log_result(
                        "UPDATE profit calculation succeeds",
                        calc.get("total_expenses") == 4000.0 and len(calc.get("expenses", [])) == 3,
                        f"Updated expenses: ${calc.get('total_expenses')}, Items: {len(calc.get('expenses', []))}"
                    )
                else:
                    self.log_result("UPDATE profit calculation succeeds", False,
                                  f"Status: {response.status_code}, Response: {response.text[:200]}")
            except Exception as e:
                self.log_result("UPDATE profit calculation succeeds", False, f"Error: {e}")

        # Test 28: Delete profit calculation (if created)
        if hasattr(self, 'created_calc_id') and self.created_calc_id:
            try:
                response = requests.delete(f"{BASE_URL}/profit-calculations/{self.created_calc_id}",
                                         headers=AUTH_HEADERS,
                                         timeout=10)
                self.log_result(
                    "DELETE profit calculation succeeds",
                    response.status_code == 200,
                    f"Status: {response.status_code}"
                )
            except Exception as e:
                self.log_result("DELETE profit calculation succeeds", False, f"Error: {e}")

    def run_all_tests(self):
        """Run all test suites"""
        print("🧪 STARTING INVOICE BUDDY API SECURITY & PERFORMANCE TESTING")
        print(f"🎯 Testing URL: {BASE_URL}")
        print(f"🔐 Auth Token: {AUTH_TOKEN[:20]}...")
        print("=" * 80)
        
        self.test_auth_security()
        self.test_crud_endpoints()
        self.test_input_validation()
        self.test_pagination()
        self.test_regex_injection_protection()
        self.test_404_error_handling()
        self.test_create_operations()
        self.test_update_delete_operations()
        self.test_profit_calculations_crud()
        
        print("\n" + "=" * 80)
        print("📊 FINAL TEST RESULTS:")
        print(f"✅ PASSED: {self.passed}")
        print(f"❌ FAILED: {self.failed}")
        print(f"📈 SUCCESS RATE: {(self.passed / (self.passed + self.failed) * 100):.1f}%")
        
        if self.failed > 0:
            print("\n🚨 FAILED TESTS:")
            for result in self.results:
                if "❌ FAILED" in result:
                    print(result)
        
        print("=" * 80)
        return self.passed, self.failed

if __name__ == "__main__":
    suite = SecurityTestSuite()
    suite.run_all_tests()