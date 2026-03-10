#!/usr/bin/env python3
"""
Invoice Buddy Backend API Testing
Tests all backend endpoints with authenticated requests
"""
import requests
import json
import sys
from datetime import datetime, timedelta

# Test configuration
BASE_URL = "https://buddy-pro-beta.preview.emergentagent.com/api"
SESSION_TOKEN = "test_session_1773113066341"
USER_ID = "test-user-1773113066341"

# Headers for authenticated requests
HEADERS = {
    "Authorization": f"Bearer {SESSION_TOKEN}",
    "Content-Type": "application/json"
}

def log_test(test_name, success, details=""):
    """Log test results"""
    status = "✅ PASS" if success else "❌ FAIL"
    print(f"{status} {test_name}")
    if details:
        print(f"    Details: {details}")
    if not success:
        return False
    return True

def test_auth_me():
    """Test GET /auth/me endpoint"""
    try:
        response = requests.get(f"{BASE_URL}/auth/me", headers=HEADERS, timeout=10)
        
        if response.status_code == 200:
            data = response.json()
            if data.get("user_id") == USER_ID and data.get("email"):
                return log_test("Auth /me endpoint", True, f"User: {data.get('name', 'Unknown')}")
            else:
                return log_test("Auth /me endpoint", False, f"Invalid user data: {data}")
        else:
            return log_test("Auth /me endpoint", False, f"HTTP {response.status_code}: {response.text}")
    except Exception as e:
        return log_test("Auth /me endpoint", False, f"Exception: {str(e)}")

def test_client_crud():
    """Test Client CRUD operations"""
    results = []
    client_id = None
    
    try:
        # 1. Create client
        client_data = {
            "name": "John Smith",
            "company": "Smith Construction",
            "email": "john@smithconstruction.com", 
            "phone": "+1-416-555-0123",
            "billing_address": "123 Main St, Toronto, ON M1A 1A1"
        }
        
        response = requests.post(f"{BASE_URL}/clients", 
                               headers=HEADERS, 
                               json=client_data, 
                               timeout=10)
        
        if response.status_code == 200:
            client = response.json()
            client_id = client.get("client_id")
            results.append(log_test("Create Client", True, f"Created client: {client_id}"))
        else:
            results.append(log_test("Create Client", False, f"HTTP {response.status_code}: {response.text}"))
            return all(results)
        
        # 2. Get all clients
        response = requests.get(f"{BASE_URL}/clients", headers=HEADERS, timeout=10)
        
        if response.status_code == 200:
            clients = response.json()
            if isinstance(clients, list) and len(clients) > 0:
                results.append(log_test("Get All Clients", True, f"Found {len(clients)} clients"))
            else:
                results.append(log_test("Get All Clients", False, "No clients returned"))
        else:
            results.append(log_test("Get All Clients", False, f"HTTP {response.status_code}: {response.text}"))
        
        # 3. Get single client
        if client_id:
            response = requests.get(f"{BASE_URL}/clients/{client_id}", headers=HEADERS, timeout=10)
            
            if response.status_code == 200:
                client = response.json()
                if client.get("client_id") == client_id:
                    results.append(log_test("Get Single Client", True, f"Retrieved client: {client.get('name')}"))
                else:
                    results.append(log_test("Get Single Client", False, "Client ID mismatch"))
            else:
                results.append(log_test("Get Single Client", False, f"HTTP {response.status_code}: {response.text}"))
        
        # 4. Update client
        if client_id:
            update_data = {
                "name": "John Smith Updated",
                "company": "Smith Construction Ltd",
                "email": "john.updated@smithconstruction.com",
                "phone": "+1-416-555-9999"
            }
            
            response = requests.put(f"{BASE_URL}/clients/{client_id}", 
                                  headers=HEADERS, 
                                  json=update_data, 
                                  timeout=10)
            
            if response.status_code == 200:
                updated_client = response.json()
                if updated_client.get("name") == "John Smith Updated":
                    results.append(log_test("Update Client", True, "Client updated successfully"))
                else:
                    results.append(log_test("Update Client", False, "Update not reflected"))
            else:
                results.append(log_test("Update Client", False, f"HTTP {response.status_code}: {response.text}"))
        
        # 5. Delete client (soft delete/archive)
        if client_id:
            response = requests.delete(f"{BASE_URL}/clients/{client_id}", headers=HEADERS, timeout=10)
            
            if response.status_code == 200:
                results.append(log_test("Delete/Archive Client", True, "Client archived successfully"))
            else:
                results.append(log_test("Delete/Archive Client", False, f"HTTP {response.status_code}: {response.text}"))
    
    except Exception as e:
        results.append(log_test("Client CRUD", False, f"Exception: {str(e)}"))
    
    return all(results)

def test_document_crud():
    """Test Document CRUD operations"""
    results = []
    document_id = None
    client_id = None
    
    try:
        # First create a client for testing documents
        client_data = {
            "name": "Jane Doe",
            "company": "Doe Plumbing",
            "email": "jane@doeplumbing.com",
            "phone": "+1-416-555-0456"
        }
        
        client_response = requests.post(f"{BASE_URL}/clients", 
                                      headers=HEADERS, 
                                      json=client_data, 
                                      timeout=10)
        
        if client_response.status_code == 200:
            client_id = client_response.json().get("client_id")
        else:
            results.append(log_test("Document CRUD Setup", False, "Failed to create test client"))
            return all(results)
        
        # 1. Get next document number
        response = requests.get(f"{BASE_URL}/documents/next-number/invoice", 
                              headers=HEADERS, 
                              timeout=10)
        
        next_number = None
        if response.status_code == 200:
            data = response.json()
            next_number = data.get("next_number")
            results.append(log_test("Get Next Document Number", True, f"Next number: {next_number}"))
        else:
            results.append(log_test("Get Next Document Number", False, f"HTTP {response.status_code}: {response.text}"))
            next_number = "INV0001"  # Fallback
        
        # 2. Create document
        document_data = {
            "document_type": "invoice",
            "document_number": next_number or "INV0001",
            "client_id": client_id,
            "client_name": "Jane Doe",
            "client_company": "Doe Plumbing",
            "client_email": "jane@doeplumbing.com",
            "issue_date": datetime.now().strftime("%Y-%m-%d"),
            "due_date": (datetime.now() + timedelta(days=30)).strftime("%Y-%m-%d"),
            "line_items": [
                {
                    "description": "Plumbing repair - kitchen sink",
                    "quantity": 1.0,
                    "unit_price": 150.0,
                    "total": 150.0
                },
                {
                    "description": "Parts and materials", 
                    "quantity": 1.0,
                    "unit_price": 75.0,
                    "total": 75.0
                }
            ],
            "subtotal": 225.0,
            "tax_rate": 13.0,
            "tax_amount": 29.25,
            "total": 254.25,
            "notes": "Thank you for your business!",
            "status": "draft"
        }
        
        response = requests.post(f"{BASE_URL}/documents", 
                               headers=HEADERS, 
                               json=document_data, 
                               timeout=10)
        
        if response.status_code == 200:
            document = response.json()
            document_id = document.get("document_id")
            results.append(log_test("Create Document", True, f"Created document: {document_id}"))
        else:
            results.append(log_test("Create Document", False, f"HTTP {response.status_code}: {response.text}"))
            return all(results)
        
        # 3. Get all documents
        response = requests.get(f"{BASE_URL}/documents", headers=HEADERS, timeout=10)
        
        if response.status_code == 200:
            documents = response.json()
            if isinstance(documents, list):
                results.append(log_test("Get All Documents", True, f"Found {len(documents)} documents"))
            else:
                results.append(log_test("Get All Documents", False, "Invalid response format"))
        else:
            results.append(log_test("Get All Documents", False, f"HTTP {response.status_code}: {response.text}"))
        
        # 4. Get documents with filters
        response = requests.get(f"{BASE_URL}/documents?doc_type=invoice&status=draft", 
                              headers=HEADERS, 
                              timeout=10)
        
        if response.status_code == 200:
            filtered_docs = response.json()
            results.append(log_test("Get Filtered Documents", True, f"Found {len(filtered_docs)} draft invoices"))
        else:
            results.append(log_test("Get Filtered Documents", False, f"HTTP {response.status_code}: {response.text}"))
        
        # 5. Update document status
        if document_id:
            status_data = {"status": "sent"}
            
            response = requests.put(f"{BASE_URL}/documents/{document_id}/status", 
                                  headers=HEADERS, 
                                  json=status_data, 
                                  timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                if data.get("status") == "sent":
                    results.append(log_test("Update Document Status", True, "Status updated to sent"))
                else:
                    results.append(log_test("Update Document Status", False, "Status not updated"))
            else:
                results.append(log_test("Update Document Status", False, f"HTTP {response.status_code}: {response.text}"))
        
        # 6. Duplicate document
        if document_id:
            response = requests.post(f"{BASE_URL}/documents/{document_id}/duplicate", 
                                   headers=HEADERS, 
                                   timeout=10)
            
            if response.status_code == 200:
                duplicated = response.json()
                if duplicated.get("document_id") != document_id:
                    results.append(log_test("Duplicate Document", True, f"Duplicated as: {duplicated.get('document_id')}"))
                else:
                    results.append(log_test("Duplicate Document", False, "Same document ID returned"))
            else:
                results.append(log_test("Duplicate Document", False, f"HTTP {response.status_code}: {response.text}"))
    
    except Exception as e:
        results.append(log_test("Document CRUD", False, f"Exception: {str(e)}"))
    
    return all(results)

def test_receipt_crud():
    """Test Receipt CRUD operations"""
    results = []
    receipt_id = None
    
    try:
        # 1. Create receipt
        receipt_data = {
            "vendor_name": "Home Depot",
            "date": datetime.now().strftime("%Y-%m-%d"),
            "total_amount": 127.50,
            "line_items": "2x4 lumber, screws, sandpaper",
            "notes": "Materials for kitchen renovation project"
        }
        
        response = requests.post(f"{BASE_URL}/receipts", 
                               headers=HEADERS, 
                               json=receipt_data, 
                               timeout=10)
        
        if response.status_code == 200:
            receipt = response.json()
            receipt_id = receipt.get("receipt_id")
            results.append(log_test("Create Receipt", True, f"Created receipt: {receipt_id}"))
        else:
            results.append(log_test("Create Receipt", False, f"HTTP {response.status_code}: {response.text}"))
            return all(results)
        
        # 2. Get all receipts
        response = requests.get(f"{BASE_URL}/receipts", headers=HEADERS, timeout=10)
        
        if response.status_code == 200:
            receipts = response.json()
            if isinstance(receipts, list):
                results.append(log_test("Get All Receipts", True, f"Found {len(receipts)} receipts"))
            else:
                results.append(log_test("Get All Receipts", False, "Invalid response format"))
        else:
            results.append(log_test("Get All Receipts", False, f"HTTP {response.status_code}: {response.text}"))
        
        # 3. Get single receipt
        if receipt_id:
            response = requests.get(f"{BASE_URL}/receipts/{receipt_id}", headers=HEADERS, timeout=10)
            
            if response.status_code == 200:
                receipt = response.json()
                if receipt.get("receipt_id") == receipt_id:
                    results.append(log_test("Get Single Receipt", True, f"Retrieved receipt from {receipt.get('vendor_name')}"))
                else:
                    results.append(log_test("Get Single Receipt", False, "Receipt ID mismatch"))
            else:
                results.append(log_test("Get Single Receipt", False, f"HTTP {response.status_code}: {response.text}"))
        
        # 4. Update receipt
        if receipt_id:
            update_data = {
                "vendor_name": "Home Depot Canada",
                "date": datetime.now().strftime("%Y-%m-%d"),
                "total_amount": 135.75,
                "line_items": "2x4 lumber, screws, sandpaper, paint",
                "notes": "Updated - added paint to materials list"
            }
            
            response = requests.put(f"{BASE_URL}/receipts/{receipt_id}", 
                                  headers=HEADERS, 
                                  json=update_data, 
                                  timeout=10)
            
            if response.status_code == 200:
                updated_receipt = response.json()
                if updated_receipt.get("total_amount") == 135.75:
                    results.append(log_test("Update Receipt", True, "Receipt updated successfully"))
                else:
                    results.append(log_test("Update Receipt", False, "Update not reflected"))
            else:
                results.append(log_test("Update Receipt", False, f"HTTP {response.status_code}: {response.text}"))
        
        # 5. Delete receipt
        if receipt_id:
            response = requests.delete(f"{BASE_URL}/receipts/{receipt_id}", headers=HEADERS, timeout=10)
            
            if response.status_code == 200:
                results.append(log_test("Delete Receipt", True, "Receipt deleted successfully"))
            else:
                results.append(log_test("Delete Receipt", False, f"HTTP {response.status_code}: {response.text}"))
    
    except Exception as e:
        results.append(log_test("Receipt CRUD", False, f"Exception: {str(e)}"))
    
    return all(results)

def test_dashboard_stats():
    """Test Dashboard Stats endpoint"""
    try:
        response = requests.get(f"{BASE_URL}/dashboard/stats", headers=HEADERS, timeout=10)
        
        if response.status_code == 200:
            stats = response.json()
            
            # Check required fields
            required_fields = ["total_outstanding", "total_paid_this_month", "active_clients", 
                             "recent_activity", "invoice_count", "is_pro"]
            
            missing_fields = [field for field in required_fields if field not in stats]
            
            if not missing_fields:
                return log_test("Dashboard Stats", True, 
                              f"Outstanding: ${stats['total_outstanding']}, "
                              f"Paid this month: ${stats['total_paid_this_month']}, "
                              f"Active clients: {stats['active_clients']}")
            else:
                return log_test("Dashboard Stats", False, f"Missing fields: {missing_fields}")
        else:
            return log_test("Dashboard Stats", False, f"HTTP {response.status_code}: {response.text}")
    
    except Exception as e:
        return log_test("Dashboard Stats", False, f"Exception: {str(e)}")

def test_subscription():
    """Test Subscription endpoints"""
    results = []
    
    try:
        # 1. Get subscription status
        response = requests.get(f"{BASE_URL}/subscription/status", headers=HEADERS, timeout=10)
        
        if response.status_code == 200:
            status = response.json()
            if "is_pro" in status and "invoice_count" in status:
                results.append(log_test("Get Subscription Status", True, 
                                      f"Pro: {status['is_pro']}, Invoices: {status['invoice_count']}"))
            else:
                results.append(log_test("Get Subscription Status", False, "Missing required fields"))
        else:
            results.append(log_test("Get Subscription Status", False, f"HTTP {response.status_code}: {response.text}"))
        
        # 2. Upgrade to Pro (MOCKED)
        response = requests.post(f"{BASE_URL}/subscription/upgrade", headers=HEADERS, timeout=10)
        
        if response.status_code == 200:
            upgrade = response.json()
            if upgrade.get("success") and upgrade.get("is_pro"):
                results.append(log_test("Subscription Upgrade (MOCKED)", True, "Upgrade successful"))
            else:
                results.append(log_test("Subscription Upgrade (MOCKED)", False, "Upgrade failed"))
        else:
            results.append(log_test("Subscription Upgrade (MOCKED)", False, f"HTTP {response.status_code}: {response.text}"))
    
    except Exception as e:
        results.append(log_test("Subscription", False, f"Exception: {str(e)}"))
    
    return all(results)

def test_user_onboarding():
    """Test User Onboarding endpoint"""
    try:
        onboarding_data = {
            "work_type": "Plumbing",
            "current_invoicing_method": "Email/Paper", 
            "invoices_per_month": "5-10",
            "business_name": "Smith Plumbing Services"
        }
        
        response = requests.post(f"{BASE_URL}/users/onboarding", 
                               headers=HEADERS, 
                               json=onboarding_data, 
                               timeout=10)
        
        if response.status_code == 200:
            user = response.json()
            if (user.get("work_type") == "Plumbing" and 
                user.get("onboarding_completed") == True):
                return log_test("User Onboarding", True, "Onboarding completed successfully")
            else:
                return log_test("User Onboarding", False, "Onboarding data not saved correctly")
        else:
            return log_test("User Onboarding", False, f"HTTP {response.status_code}: {response.text}")
    
    except Exception as e:
        return log_test("User Onboarding", False, f"Exception: {str(e)}")

def main():
    """Run all backend tests"""
    print("🔧 Invoice Buddy Backend API Testing")
    print("=" * 50)
    print(f"Base URL: {BASE_URL}")
    print(f"Session Token: {SESSION_TOKEN}")
    print(f"User ID: {USER_ID}")
    print("=" * 50)
    
    # Track test results
    test_results = {}
    
    # Run all tests
    test_results["auth_me"] = test_auth_me()
    print()
    
    test_results["user_onboarding"] = test_user_onboarding() 
    print()
    
    test_results["client_crud"] = test_client_crud()
    print()
    
    test_results["document_crud"] = test_document_crud()
    print()
    
    test_results["receipt_crud"] = test_receipt_crud()
    print()
    
    test_results["dashboard_stats"] = test_dashboard_stats()
    print()
    
    test_results["subscription"] = test_subscription()
    print()
    
    # Summary
    print("=" * 50)
    print("📊 Test Summary")
    print("=" * 50)
    
    total_tests = len(test_results)
    passed_tests = sum(1 for result in test_results.values() if result)
    failed_tests = total_tests - passed_tests
    
    for test_name, result in test_results.items():
        status = "✅ PASS" if result else "❌ FAIL"
        print(f"{status} {test_name.replace('_', ' ').title()}")
    
    print("=" * 50)
    print(f"Total Tests: {total_tests}")
    print(f"Passed: {passed_tests}")
    print(f"Failed: {failed_tests}")
    print(f"Success Rate: {(passed_tests/total_tests*100):.1f}%")
    
    if failed_tests > 0:
        print("\n⚠️  Some tests failed. Check the details above.")
        sys.exit(1)
    else:
        print("\n🎉 All tests passed!")
        sys.exit(0)

if __name__ == "__main__":
    main()