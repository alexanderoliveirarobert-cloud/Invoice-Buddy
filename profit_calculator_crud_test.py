#!/usr/bin/env python3
"""
Profit Calculator CRUD API Test Suite
Tests the specific endpoints requested in the review:
- POST /api/profit-calculations (create)
- GET /api/profit-calculations (list)
- GET /api/profit-calculations/{id} (get single)
- PUT /api/profit-calculations/{id} (update)
- DELETE /api/profit-calculations/{id} (delete)
- Error cases for non-existent IDs
"""

import requests
import json
import sys
from datetime import datetime

# Test Configuration
BASE_URL = "https://invoice-profit-tool.preview.emergentagent.com/api"
TEST_SESSION_TOKEN = "test_session_a4e0f602f46d"

# Test Headers
HEADERS = {
    "Authorization": f"Bearer {TEST_SESSION_TOKEN}",
    "Content-Type": "application/json"
}

class ProfitCalculatorCRUDTest:
    def __init__(self):
        self.passed = 0
        self.failed = 0
        self.errors = []
        self.test_calculation_id = None

    def log_result(self, test_name, passed, message=""):
        if passed:
            print(f"✅ {test_name}")
            self.passed += 1
        else:
            print(f"❌ {test_name}: {message}")
            self.failed += 1
            self.errors.append(f"{test_name}: {message}")

    def test_create_profit_calculation(self):
        """Test 1: POST /api/profit-calculations - Create a new profit calculation"""
        test_data = {
            "invoice_id": "doc_test001",
            "invoice_number": "INV0001",
            "client_name": "Acme Corp",
            "revenue": 6215.0,
            "expenses": [{"name": "Materials", "amount": 1500}],
            "total_expenses": 1500.0,
            "net_profit": 4715.0,
            "profit_percentage": 75.9
        }
        
        try:
            response = requests.post(
                f"{BASE_URL}/profit-calculations",
                headers=HEADERS,
                json=test_data,
                timeout=10
            )
            
            if response.status_code == 200:
                data = response.json()
                
                # Check required fields in response
                required_fields = ["calculation_id", "user_id", "created_at", "updated_at"]
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    self.log_result("POST /profit-calculations", False, f"Missing fields in response: {missing_fields}")
                    return
                
                # Verify data integrity
                if (data.get("invoice_id") == test_data["invoice_id"] and
                    data.get("revenue") == test_data["revenue"] and
                    data.get("net_profit") == test_data["net_profit"]):
                    
                    self.test_calculation_id = data["calculation_id"]
                    self.log_result("POST /profit-calculations", True, f"Created calculation {self.test_calculation_id}")
                    print(f"   📊 Created: {data.get('invoice_number')} | {data.get('client_name')} | Revenue: ${data.get('revenue'):,.2f} | Profit: ${data.get('net_profit'):,.2f}")
                else:
                    self.log_result("POST /profit-calculations", False, "Data mismatch in response")
            else:
                self.log_result("POST /profit-calculations", False, f"HTTP {response.status_code}: {response.text}")
                
        except requests.exceptions.RequestException as e:
            self.log_result("POST /profit-calculations", False, f"Request failed: {str(e)}")

    def test_list_profit_calculations(self):
        """Test 2: GET /api/profit-calculations - List all saved calculations"""
        try:
            response = requests.get(
                f"{BASE_URL}/profit-calculations",
                headers=HEADERS,
                timeout=10
            )
            
            if response.status_code == 200:
                data = response.json()
                
                if not isinstance(data, list):
                    self.log_result("GET /profit-calculations", False, "Response is not a list")
                    return
                
                if len(data) == 0:
                    self.log_result("GET /profit-calculations", True, "No calculations found (empty list)")
                    return
                
                # Check first calculation structure
                calc = data[0]
                required_fields = ["calculation_id", "invoice_id", "invoice_number", "client_name", 
                                 "revenue", "expenses", "total_expenses", "net_profit", "profit_percentage",
                                 "created_at", "updated_at"]
                missing_fields = [field for field in required_fields if field not in calc]
                
                if missing_fields:
                    self.log_result("GET /profit-calculations", False, f"Missing fields: {missing_fields}")
                    return
                
                # Verify ordering (should be by updated_at descending)
                timestamps = [datetime.fromisoformat(c.get('updated_at', '').replace('Z', '+00:00')) for c in data[:3]]
                is_ordered = all(timestamps[i] >= timestamps[i+1] for i in range(len(timestamps)-1))
                
                if not is_ordered:
                    self.log_result("GET /profit-calculations", False, "Results not ordered by updated_at descending")
                    return
                
                self.log_result("GET /profit-calculations", True, f"Found {len(data)} calculations, properly ordered")
                
                # Show sample data
                print(f"   📊 Recent calculations:")
                for calc in data[:3]:
                    print(f"      - {calc.get('invoice_number')} | {calc.get('client_name')} | ${calc.get('revenue'):,.2f} → ${calc.get('net_profit'):,.2f} ({calc.get('profit_percentage'):.1f}%)")
                
            else:
                self.log_result("GET /profit-calculations", False, f"HTTP {response.status_code}: {response.text}")
                
        except requests.exceptions.RequestException as e:
            self.log_result("GET /profit-calculations", False, f"Request failed: {str(e)}")

    def test_get_single_profit_calculation(self):
        """Test 3: GET /api/profit-calculations/{id} - Get a single calculation"""
        if not self.test_calculation_id:
            self.log_result("GET /profit-calculations/{id}", False, "No calculation_id available (create test failed)")
            return
        
        try:
            response = requests.get(
                f"{BASE_URL}/profit-calculations/{self.test_calculation_id}",
                headers=HEADERS,
                timeout=10
            )
            
            if response.status_code == 200:
                data = response.json()
                
                # Verify it's the correct calculation
                if data.get("calculation_id") == self.test_calculation_id:
                    # Check full structure
                    required_fields = ["calculation_id", "user_id", "invoice_id", "invoice_number", 
                                     "client_name", "revenue", "expenses", "total_expenses", 
                                     "net_profit", "profit_percentage", "created_at", "updated_at"]
                    missing_fields = [field for field in required_fields if field not in data]
                    
                    if missing_fields:
                        self.log_result("GET /profit-calculations/{id}", False, f"Missing fields: {missing_fields}")
                    else:
                        self.log_result("GET /profit-calculations/{id}", True, f"Retrieved calculation {self.test_calculation_id}")
                        print(f"   📊 Data: {data.get('invoice_number')} | {data.get('client_name')} | ${data.get('revenue'):,.2f}")
                else:
                    self.log_result("GET /profit-calculations/{id}", False, "Wrong calculation returned")
            else:
                self.log_result("GET /profit-calculations/{id}", False, f"HTTP {response.status_code}: {response.text}")
                
        except requests.exceptions.RequestException as e:
            self.log_result("GET /profit-calculations/{id}", False, f"Request failed: {str(e)}")

    def test_update_profit_calculation(self):
        """Test 4: PUT /api/profit-calculations/{id} - Update an existing calculation"""
        if not self.test_calculation_id:
            self.log_result("PUT /profit-calculations/{id}", False, "No calculation_id available (create test failed)")
            return
        
        updated_data = {
            "invoice_id": "doc_test001",
            "invoice_number": "INV0001",
            "client_name": "Acme Corp",
            "revenue": 6215.0,
            "expenses": [
                {"name": "Materials", "amount": 1500},
                {"name": "Labor", "amount": 2000}
            ],
            "total_expenses": 3500.0,
            "net_profit": 2715.0,
            "profit_percentage": 43.7
        }
        
        try:
            response = requests.put(
                f"{BASE_URL}/profit-calculations/{self.test_calculation_id}",
                headers=HEADERS,
                json=updated_data,
                timeout=10
            )
            
            if response.status_code == 200:
                data = response.json()
                
                # Verify update worked
                if (len(data.get("expenses", [])) == 2 and 
                    data.get("total_expenses") == 3500.0 and
                    data.get("net_profit") == 2715.0 and
                    abs(data.get("profit_percentage", 0) - 43.7) < 0.1):
                    
                    self.log_result("PUT /profit-calculations/{id}", True, f"Updated calculation with 2 expenses")
                    print(f"   📊 Updated: {len(data.get('expenses', []))} expenses | Total: ${data.get('total_expenses'):,.2f} | Profit: ${data.get('net_profit'):,.2f}")
                else:
                    self.log_result("PUT /profit-calculations/{id}", False, "Update data mismatch")
            else:
                self.log_result("PUT /profit-calculations/{id}", False, f"HTTP {response.status_code}: {response.text}")
                
        except requests.exceptions.RequestException as e:
            self.log_result("PUT /profit-calculations/{id}", False, f"Request failed: {str(e)}")

    def test_delete_profit_calculation(self):
        """Test 5: DELETE /api/profit-calculations/{id} - Delete a calculation"""
        if not self.test_calculation_id:
            self.log_result("DELETE /profit-calculations/{id}", False, "No calculation_id available (create test failed)")
            return
        
        try:
            response = requests.delete(
                f"{BASE_URL}/profit-calculations/{self.test_calculation_id}",
                headers=HEADERS,
                timeout=10
            )
            
            if response.status_code == 200:
                data = response.json()
                
                # Verify success response
                if data.get("success") is True:
                    self.log_result("DELETE /profit-calculations/{id}", True, f"Deleted calculation {self.test_calculation_id}")
                    
                    # Verify deletion by trying to get it again
                    verify_response = requests.get(
                        f"{BASE_URL}/profit-calculations/{self.test_calculation_id}",
                        headers=HEADERS,
                        timeout=5
                    )
                    
                    if verify_response.status_code == 404:
                        print(f"   ✅ Verified: Calculation no longer exists")
                    else:
                        print(f"   ⚠️  Warning: Calculation still exists after deletion")
                        
                else:
                    self.log_result("DELETE /profit-calculations/{id}", False, "Success field not true")
            else:
                self.log_result("DELETE /profit-calculations/{id}", False, f"HTTP {response.status_code}: {response.text}")
                
        except requests.exceptions.RequestException as e:
            self.log_result("DELETE /profit-calculations/{id}", False, f"Request failed: {str(e)}")

    def test_error_cases(self):
        """Test 6: Error cases - Non-existent calculation IDs"""
        fake_id = "calc_nonexistent123"
        
        # Test GET with non-existent ID
        try:
            response = requests.get(
                f"{BASE_URL}/profit-calculations/{fake_id}",
                headers=HEADERS,
                timeout=10
            )
            if response.status_code == 404:
                self.log_result("GET /profit-calculations/nonexistent", True, "Correctly returned 404")
            else:
                self.log_result("GET /profit-calculations/nonexistent", False, f"Expected 404, got {response.status_code}")
        except requests.exceptions.RequestException as e:
            self.log_result("GET /profit-calculations/nonexistent", False, f"Request failed: {str(e)}")
        
        # Test PUT with non-existent ID
        try:
            update_data = {
                "invoice_id": "doc_test001",
                "invoice_number": "INV0001", 
                "client_name": "Test",
                "revenue": 1000.0,
                "expenses": [],
                "total_expenses": 0.0,
                "net_profit": 1000.0,
                "profit_percentage": 100.0
            }
            response = requests.put(
                f"{BASE_URL}/profit-calculations/{fake_id}",
                headers=HEADERS,
                json=update_data,
                timeout=10
            )
            if response.status_code == 404:
                self.log_result("PUT /profit-calculations/nonexistent", True, "Correctly returned 404")
            else:
                self.log_result("PUT /profit-calculations/nonexistent", False, f"Expected 404, got {response.status_code}")
        except requests.exceptions.RequestException as e:
            self.log_result("PUT /profit-calculations/nonexistent", False, f"Request failed: {str(e)}")
        
        # Test DELETE with non-existent ID
        try:
            response = requests.delete(
                f"{BASE_URL}/profit-calculations/{fake_id}",
                headers=HEADERS,
                timeout=10
            )
            if response.status_code == 404:
                self.log_result("DELETE /profit-calculations/nonexistent", True, "Correctly returned 404")
            else:
                self.log_result("DELETE /profit-calculations/nonexistent", False, f"Expected 404, got {response.status_code}")
        except requests.exceptions.RequestException as e:
            self.log_result("DELETE /profit-calculations/nonexistent", False, f"Request failed: {str(e)}")

    def test_authentication_required(self):
        """Test 7: Verify authentication is required"""
        try:
            # Test without auth header
            response = requests.get(f"{BASE_URL}/profit-calculations", timeout=10)
            if response.status_code == 401:
                self.log_result("Authentication Required", True, "Correctly requires authentication")
            else:
                self.log_result("Authentication Required", False, f"Expected 401, got {response.status_code}")
        except requests.exceptions.RequestException as e:
            self.log_result("Authentication Required", False, f"Request failed: {str(e)}")

    def run_all_tests(self):
        """Run all CRUD tests for profit calculations"""
        print("🧪 PROFIT CALCULATOR CRUD API TESTS")
        print("="*60)
        print(f"Testing against: {BASE_URL}")
        print(f"Session Token: {TEST_SESSION_TOKEN}")
        print()
        
        # Run tests in order
        self.test_authentication_required()
        self.test_create_profit_calculation()
        self.test_list_profit_calculations() 
        self.test_get_single_profit_calculation()
        self.test_update_profit_calculation()
        self.test_delete_profit_calculation()
        self.test_error_cases()
        
        # Summary
        print()
        print("="*60)
        print("📊 TEST SUMMARY")
        print(f"✅ Passed: {self.passed}")
        print(f"❌ Failed: {self.failed}")
        print(f"📈 Success Rate: {(self.passed/(self.passed + self.failed)*100) if (self.passed + self.failed) > 0 else 0:.1f}%")
        
        if self.errors:
            print("\n🚨 ERRORS FOUND:")
            for error in self.errors:
                print(f"  • {error}")
        
        if self.failed == 0:
            print("\n🎉 ALL PROFIT CALCULATOR CRUD TESTS PASSED!")
            return True
        else:
            print(f"\n⚠️  {self.failed} test(s) failed. See errors above.")
            return False

if __name__ == "__main__":
    tester = ProfitCalculatorCRUDTest()
    success = tester.run_all_tests()
    sys.exit(0 if success else 1)