#!/usr/bin/env python3
"""
Comprehensive subscription and paywall testing for Invoice Buddy.
Tests all scenarios requested in the review including free tier limits, 
subscription management, privacy policy, and input validation.
"""

import httpx
import json
import asyncio
from typing import Dict, Any

# Configuration from review request
BASE_URL = "https://invoice-profit-tool.preview.emergentagent.com/api"
AUTH_TOKEN = "test_session_a4e0f602f46d"
HEADERS = {"Authorization": f"Bearer {AUTH_TOKEN}", "Content-Type": "application/json"}

class SubscriptionTester:
    def __init__(self):
        self.client = httpx.AsyncClient(timeout=30.0)
        self.test_results = []
        
    def log_test(self, test_name: str, success: bool, details: str = "", response_data: Any = None):
        """Log test results for reporting"""
        status = "✅" if success else "❌"
        self.test_results.append({
            "test": test_name,
            "success": success,
            "details": details,
            "response_data": response_data
        })
        print(f"{status} {test_name}: {details}")
        
    async def test_subscription_status(self):
        """Test GET /api/subscription/status - should show is_pro: false, document_count: 2, documents_remaining: 3"""
        try:
            response = await self.client.get(f"{BASE_URL}/subscription/status", headers=HEADERS)
            data = response.json()
            
            if response.status_code == 200:
                is_pro = data.get("is_pro")
                doc_count = data.get("document_count") 
                docs_remaining = data.get("documents_remaining")
                
                if is_pro == False and doc_count == 2 and docs_remaining == 3:
                    self.log_test("Subscription Status", True, 
                                f"Correct status: is_pro={is_pro}, document_count={doc_count}, documents_remaining={docs_remaining}", data)
                else:
                    self.log_test("Subscription Status", False,
                                f"Unexpected values: is_pro={is_pro}, document_count={doc_count}, documents_remaining={docs_remaining}", data)
            else:
                self.log_test("Subscription Status", False, f"HTTP {response.status_code}: {data}", data)
                
        except Exception as e:
            self.log_test("Subscription Status", False, f"Request failed: {str(e)}")

    async def test_free_tier_limit_invoices(self):
        """Test creating invoices until free tier limit (5 total)"""
        await self._test_free_tier_limit("invoice")
        
    async def test_free_tier_limit_estimates(self):
        """Test creating estimates until free tier limit (5 total)"""  
        await self._test_free_tier_limit("estimate")

    async def _test_free_tier_limit(self, doc_type: str):
        """Helper to test document creation limits"""
        success_count = 0
        blocked_count = 0
        
        # Get current document count first
        status_response = await self.client.get(f"{BASE_URL}/subscription/status", headers=HEADERS)
        if status_response.status_code == 200:
            current_count = status_response.json().get("document_count", 0)
            remaining = 5 - current_count
            print(f"Current documents: {current_count}, attempting to create {remaining + 1} {doc_type}s")
        
        # Try to create up to 6 documents (should succeed for first remaining, then fail)
        for i in range(4):  # Try 4 more to reach/exceed limit
            doc_data = {
                "document_type": doc_type,
                "document_number": f"TEST{doc_type.upper()}{i+1:03d}",
                "client_id": "test_client_123", 
                "client_name": f"Test Client {i+1}",
                "issue_date": "2026-03-15",
                "line_items": [
                    {
                        "description": f"Test Service {i+1}",
                        "quantity": 1,
                        "unit_price": 100.00,
                        "total": 100.00
                    }
                ],
                "subtotal": 100.00,
                "tax_rate": 13.0,
                "tax_amount": 13.00,
                "total": 113.00,
                "status": "draft"
            }
            
            try:
                response = await self.client.post(f"{BASE_URL}/documents", 
                                                headers=HEADERS, json=doc_data)
                data = response.json()
                
                if response.status_code == 200:
                    success_count += 1
                    print(f"  ✅ {doc_type.title()} {i+1}: Created successfully")
                elif response.status_code == 402:
                    blocked_count += 1
                    if "Free tier limit reached" in data.get("detail", ""):
                        print(f"  🚫 {doc_type.title()} {i+1}: Correctly blocked - {data.get('detail')}")
                    else:
                        print(f"  ❌ {doc_type.title()} {i+1}: Wrong 402 message - {data.get('detail')}")
                else:
                    print(f"  ❌ {doc_type.title()} {i+1}: Unexpected response {response.status_code} - {data}")
                    
            except Exception as e:
                print(f"  ❌ {doc_type.title()} {i+1}: Request failed - {str(e)}")
        
        # Verify we got the expected pattern (some success, then blocking)
        if success_count > 0 and blocked_count > 0:
            self.log_test(f"Free Tier Limit - {doc_type.title()}s", True, 
                         f"Created {success_count}, blocked {blocked_count} correctly")
        elif blocked_count > 0:
            self.log_test(f"Free Tier Limit - {doc_type.title()}s", True,
                         f"All blocked correctly (already at limit)")
        else:
            self.log_test(f"Free Tier Limit - {doc_type.title()}s", False,
                         f"No proper blocking detected. Success: {success_count}, Blocked: {blocked_count}")

    async def test_subscription_upgrade(self):
        """Test POST /api/subscription/upgrade - should activate Pro status"""
        try:
            response = await self.client.post(f"{BASE_URL}/subscription/upgrade", headers=HEADERS)
            data = response.json()
            
            if response.status_code == 200 and data.get("is_pro") == True:
                self.log_test("Subscription Upgrade", True, "Successfully upgraded to Pro", data)
            else:
                self.log_test("Subscription Upgrade", False, 
                            f"Upgrade failed: HTTP {response.status_code} - {data}", data)
                
        except Exception as e:
            self.log_test("Subscription Upgrade", False, f"Request failed: {str(e)}")

    async def test_post_upgrade_document_creation(self):
        """Test document creation after upgrade - should succeed beyond 5 documents"""
        doc_data = {
            "document_type": "invoice",
            "document_number": "TESTPOST001",
            "client_id": "test_client_post",
            "client_name": "Post Upgrade Client",
            "issue_date": "2026-03-15", 
            "line_items": [
                {
                    "description": "Post-upgrade Service",
                    "quantity": 1,
                    "unit_price": 200.00,
                    "total": 200.00
                }
            ],
            "subtotal": 200.00,
            "tax_rate": 13.0,
            "tax_amount": 26.00,
            "total": 226.00,
            "status": "draft"
        }
        
        try:
            response = await self.client.post(f"{BASE_URL}/documents", 
                                            headers=HEADERS, json=doc_data)
            data = response.json()
            
            if response.status_code == 200:
                self.log_test("Post-Upgrade Document Creation", True, 
                            "Document creation succeeded after Pro upgrade", data.get("document_id"))
            else:
                self.log_test("Post-Upgrade Document Creation", False,
                            f"Failed after upgrade: HTTP {response.status_code} - {data}", data)
                
        except Exception as e:
            self.log_test("Post-Upgrade Document Creation", False, f"Request failed: {str(e)}")

    async def test_purchase_verification(self):
        """Test POST /api/subscription/verify-purchase with test credentials"""
        purchase_data = {
            "purchase_token": "test_gp_token",
            "product_id": "invoice_buddy_pro_monthly"
        }
        
        try:
            response = await self.client.post(f"{BASE_URL}/subscription/verify-purchase",
                                            headers=HEADERS, json=purchase_data)
            data = response.json()
            
            if (response.status_code == 200 and 
                data.get("success") == True and 
                data.get("is_pro") == True):
                self.log_test("Purchase Verification", True, "Purchase verified and Pro activated", data)
            else:
                self.log_test("Purchase Verification", False,
                            f"Verification failed: HTTP {response.status_code} - {data}", data)
                
        except Exception as e:
            self.log_test("Purchase Verification", False, f"Request failed: {str(e)}")

    async def test_privacy_policy(self):
        """Test GET /api/privacy-policy - should return HTML with $7.99 CAD/month"""
        try:
            response = await self.client.get(f"{BASE_URL}/privacy-policy")
            
            if response.status_code == 200:
                content = response.text
                if "$7.99 CAD/month" in content and "text/html" in response.headers.get("content-type", ""):
                    self.log_test("Privacy Policy", True, 
                                "HTML content with correct pricing returned", f"Contains $7.99 CAD/month")
                else:
                    self.log_test("Privacy Policy", False,
                                f"Missing pricing or wrong content type. Content-Type: {response.headers.get('content-type')}")
            else:
                self.log_test("Privacy Policy", False, f"HTTP {response.status_code}")
                
        except Exception as e:
            self.log_test("Privacy Policy", False, f"Request failed: {str(e)}")

    async def test_dashboard_stats_with_count(self):
        """Test GET /api/dashboard/stats includes document_count and documents_remaining"""
        try:
            response = await self.client.get(f"{BASE_URL}/dashboard/stats", headers=HEADERS)
            data = response.json()
            
            if response.status_code == 200:
                doc_count = data.get("document_count")
                docs_remaining = data.get("documents_remaining")
                
                if doc_count is not None:
                    self.log_test("Dashboard Stats", True,
                                f"Includes document_count: {doc_count}, documents_remaining: {docs_remaining}", 
                                {"document_count": doc_count, "documents_remaining": docs_remaining})
                else:
                    self.log_test("Dashboard Stats", False, 
                                "Missing document_count field in response", data)
            else:
                self.log_test("Dashboard Stats", False, f"HTTP {response.status_code}: {data}", data)
                
        except Exception as e:
            self.log_test("Dashboard Stats", False, f"Request failed: {str(e)}")

    async def test_input_validation(self):
        """Test various input validation scenarios"""
        
        # Test 1: Invalid document_type
        invalid_doc_data = {
            "document_type": "HACK",
            "document_number": "HACK001",
            "client_id": "test_client",
            "client_name": "Test Client",
            "issue_date": "2026-03-15",
            "line_items": [],
            "subtotal": 0,
            "total": 0
        }
        
        try:
            response = await self.client.post(f"{BASE_URL}/documents", 
                                            headers=HEADERS, json=invalid_doc_data)
            data = response.json()
            
            if response.status_code == 422:  # Validation error
                self.log_test("Input Validation - Invalid Document Type", True,
                            "Correctly rejected HACK document type", data.get("detail"))
            else:
                self.log_test("Input Validation - Invalid Document Type", False,
                            f"Should have rejected with 422, got {response.status_code}", data)
        except Exception as e:
            self.log_test("Input Validation - Invalid Document Type", False, f"Request failed: {str(e)}")

        # Test 2: Invalid tax_rate (>100)
        invalid_tax_data = {
            "document_type": "invoice",
            "document_number": "TAX001",
            "client_id": "test_client",
            "client_name": "Test Client", 
            "issue_date": "2026-03-15",
            "line_items": [],
            "subtotal": 100,
            "tax_rate": 150,  # Invalid >100
            "total": 100
        }
        
        try:
            response = await self.client.post(f"{BASE_URL}/documents",
                                            headers=HEADERS, json=invalid_tax_data)
            data = response.json()
            
            if response.status_code == 422:
                self.log_test("Input Validation - Invalid Tax Rate", True,
                            "Correctly rejected tax_rate > 100", data.get("detail"))
            else:
                self.log_test("Input Validation - Invalid Tax Rate", False,
                            f"Should have rejected with 422, got {response.status_code}", data)
        except Exception as e:
            self.log_test("Input Validation - Invalid Tax Rate", False, f"Request failed: {str(e)}")

        # Test 3: Empty client name
        empty_name_data = {
            "name": "",  # Empty name should be rejected
            "company": "Test Company"
        }
        
        try:
            response = await self.client.post(f"{BASE_URL}/clients",
                                            headers=HEADERS, json=empty_name_data)
            data = response.json()
            
            if response.status_code == 422:
                self.log_test("Input Validation - Empty Client Name", True,
                            "Correctly rejected empty client name", data.get("detail"))
            else:
                self.log_test("Input Validation - Empty Client Name", False,
                            f"Should have rejected with 422, got {response.status_code}", data)
        except Exception as e:
            self.log_test("Input Validation - Empty Client Name", False, f"Request failed: {str(e)}")

    async def test_auth_security(self):
        """Test authentication security"""
        
        # Test 1: No Authorization header
        try:
            response = await self.client.get(f"{BASE_URL}/subscription/status")
            
            if response.status_code == 401:
                self.log_test("Auth Security - No Token", True, "Correctly returns 401 without token")
            else:
                self.log_test("Auth Security - No Token", False, 
                            f"Should return 401, got {response.status_code}")
        except Exception as e:
            self.log_test("Auth Security - No Token", False, f"Request failed: {str(e)}")

        # Test 2: Invalid token  
        invalid_headers = {"Authorization": "Bearer invalid_token_12345", "Content-Type": "application/json"}
        try:
            response = await self.client.get(f"{BASE_URL}/subscription/status", headers=invalid_headers)
            
            if response.status_code == 401:
                self.log_test("Auth Security - Invalid Token", True, "Correctly returns 401 with invalid token")
            else:
                self.log_test("Auth Security - Invalid Token", False,
                            f"Should return 401, got {response.status_code}")
        except Exception as e:
            self.log_test("Auth Security - Invalid Token", False, f"Request failed: {str(e)}")

    def print_summary(self):
        """Print test summary"""
        total_tests = len(self.test_results)
        passed_tests = sum(1 for result in self.test_results if result["success"])
        
        print(f"\n{'='*50}")
        print(f"SUBSCRIPTION & PAYWALL TEST SUMMARY")
        print(f"{'='*50}")
        print(f"Total Tests: {total_tests}")
        print(f"Passed: {passed_tests}")
        print(f"Failed: {total_tests - passed_tests}")
        print(f"Success Rate: {(passed_tests/total_tests*100):.1f}%")
        
        print(f"\n{'='*50}")
        print("FAILED TESTS:")
        print(f"{'='*50}")
        for result in self.test_results:
            if not result["success"]:
                print(f"❌ {result['test']}: {result['details']}")
        
        print(f"\n{'='*50}")
        print("PASSED TESTS:")
        print(f"{'='*50}")
        for result in self.test_results:
            if result["success"]:
                print(f"✅ {result['test']}: {result['details']}")

    async def run_all_tests(self):
        """Run all subscription and paywall tests"""
        print("🚀 Starting Invoice Buddy Subscription & Paywall Testing...")
        print(f"🎯 Target URL: {BASE_URL}")
        print(f"🔑 Auth Token: {AUTH_TOKEN[:20]}...")
        print("="*60)
        
        # Test sequence as specified in review request
        await self.test_subscription_status()
        await self.test_free_tier_limit_invoices()
        await self.test_free_tier_limit_estimates()
        await self.test_subscription_upgrade()
        await self.test_post_upgrade_document_creation()
        await self.test_purchase_verification()
        await self.test_privacy_policy()
        await self.test_dashboard_stats_with_count()
        await self.test_input_validation()
        await self.test_auth_security()
        
        self.print_summary()
        
        await self.client.aclose()
        
        return len([r for r in self.test_results if not r["success"]]) == 0

async def main():
    tester = SubscriptionTester()
    success = await tester.run_all_tests()
    
    if success:
        print("\n🎉 ALL TESTS PASSED! Subscription and paywall system working correctly.")
        return 0
    else:
        print("\n💥 SOME TESTS FAILED! Check the summary above for details.")
        return 1

if __name__ == "__main__":
    exit_code = asyncio.run(main())
    exit(exit_code)