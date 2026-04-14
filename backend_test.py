#!/usr/bin/env python3

import requests
import sys
import json
from datetime import datetime

class ParkingAPITester:
    def __init__(self, base_url="https://qr-parking-hub-2.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.admin_token = None
        self.guard_token = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
        
        result = {
            "test": name,
            "success": success,
            "details": details,
            "timestamp": datetime.now().isoformat()
        }
        self.test_results.append(result)
        
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} - {name}")
        if details:
            print(f"    {details}")

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None, cookies=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        if headers:
            test_headers.update(headers)

        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers, cookies=cookies)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers, cookies=cookies)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=test_headers, cookies=cookies)
            elif method == 'DELETE':
                response = requests.delete(url, headers=test_headers, cookies=cookies)

            success = response.status_code == expected_status
            details = f"Status: {response.status_code}, Expected: {expected_status}"
            
            if not success:
                try:
                    error_data = response.json()
                    details += f", Response: {error_data}"
                except:
                    details += f", Response: {response.text[:200]}"
            
            self.log_test(name, success, details)
            
            if success:
                try:
                    return response.json()
                except:
                    return {}
            return None

        except Exception as e:
            self.log_test(name, False, f"Exception: {str(e)}")
            return None

    def test_admin_login(self):
        """Test admin login"""
        print("\n🔐 Testing Admin Authentication...")
        response = self.run_test(
            "Admin Login",
            "POST",
            "auth/login",
            200,
            data={"email": "admin@parking.com", "password": "admin123"}
        )
        if response:
            self.admin_token = response.get('id')  # Store user ID for reference
            return True
        return False

    def test_guard_login(self):
        """Test guard login"""
        print("\n🔐 Testing Guard Authentication...")
        response = self.run_test(
            "Guard Login",
            "POST",
            "auth/login",
            200,
            data={"email": "guard@parking.com", "password": "guard123"}
        )
        if response:
            self.guard_token = response.get('id')  # Store user ID for reference
            return True
        return False

    def test_invalid_login(self):
        """Test invalid login credentials"""
        print("\n🔐 Testing Invalid Authentication...")
        self.run_test(
            "Invalid Login",
            "POST",
            "auth/login",
            401,
            data={"email": "invalid@test.com", "password": "wrongpass"}
        )

    def test_parking_status(self):
        """Test parking status endpoint"""
        print("\n🅿️ Testing Parking Status...")
        response = self.run_test(
            "Get Parking Status",
            "GET",
            "parking/status",
            200
        )
        if response:
            required_fields = ['capacity', 'occupied', 'available', 'is_closed']
            for field in required_fields:
                if field not in response:
                    self.log_test(f"Parking Status - {field} field", False, f"Missing field: {field}")
                else:
                    self.log_test(f"Parking Status - {field} field", True, f"Value: {response[field]}")
        return response

    def test_ticket_creation(self):
        """Test ticket creation"""
        print("\n🎫 Testing Ticket Creation...")
        ticket_data = {
            "full_name": "Test User",
            "license_plate": "TEST123"
        }
        response = self.run_test(
            "Create Ticket",
            "POST",
            "tickets",
            200,
            data=ticket_data
        )
        if response:
            required_fields = ['id', 'full_name', 'license_plate', 'status', 'payment_status']
            for field in required_fields:
                if field not in response:
                    self.log_test(f"Ticket Creation - {field} field", False, f"Missing field: {field}")
                else:
                    self.log_test(f"Ticket Creation - {field} field", True, f"Value: {response[field]}")
            return response.get('id')
        return None

    def test_ticket_retrieval(self, ticket_id):
        """Test ticket retrieval"""
        print("\n🎫 Testing Ticket Retrieval...")
        if not ticket_id:
            self.log_test("Get Ticket", False, "No ticket ID provided")
            return None
            
        response = self.run_test(
            "Get Ticket",
            "GET",
            f"tickets/{ticket_id}",
            200
        )
        return response

    def test_payment_processing(self, ticket_id):
        """Test payment processing"""
        print("\n💳 Testing Payment Processing...")
        if not ticket_id:
            self.log_test("Process Payment", False, "No ticket ID provided")
            return False
            
        response = self.run_test(
            "Process Payment",
            "POST",
            f"tickets/{ticket_id}/pay",
            200
        )
        if response and response.get('payment_status') == 'completed':
            self.log_test("Payment Status Update", True, "Payment status updated to completed")
            return True
        else:
            self.log_test("Payment Status Update", False, "Payment status not updated correctly")
            return False

    def test_ticket_verification_without_auth(self, ticket_id):
        """Test ticket verification without authentication"""
        print("\n🔍 Testing Ticket Verification (No Auth)...")
        if not ticket_id:
            self.log_test("Verify Ticket (No Auth)", False, "No ticket ID provided")
            return
            
        self.run_test(
            "Verify Ticket (No Auth)",
            "POST",
            f"tickets/{ticket_id}/verify",
            401  # Should require authentication
        )

    def test_admin_endpoints_without_auth(self):
        """Test admin endpoints without authentication"""
        print("\n👑 Testing Admin Endpoints (No Auth)...")
        self.run_test(
            "Admin Stats (No Auth)",
            "GET",
            "admin/stats",
            401
        )
        self.run_test(
            "Admin Logs (No Auth)",
            "GET",
            "admin/logs",
            401
        )
        self.run_test(
            "Parking Toggle (No Auth)",
            "POST",
            "parking/toggle",
            401
        )

    def test_root_endpoint(self):
        """Test root API endpoint"""
        print("\n🏠 Testing Root Endpoint...")
        self.run_test(
            "Root Endpoint",
            "GET",
            "",
            200
        )

    def run_all_tests(self):
        """Run all tests"""
        print("🚀 Starting Parking Access Control API Tests")
        print(f"🌐 Base URL: {self.base_url}")
        print("=" * 60)

        # Test basic endpoints
        self.test_root_endpoint()
        self.test_parking_status()
        
        # Test authentication
        admin_login_success = self.test_admin_login()
        guard_login_success = self.test_guard_login()
        self.test_invalid_login()
        
        # Test ticket workflow
        ticket_id = self.test_ticket_creation()
        self.test_ticket_retrieval(ticket_id)
        payment_success = self.test_payment_processing(ticket_id)
        
        # Test authorization
        self.test_ticket_verification_without_auth(ticket_id)
        self.test_admin_endpoints_without_auth()
        
        # Print summary
        print("\n" + "=" * 60)
        print("📊 TEST SUMMARY")
        print("=" * 60)
        print(f"Total Tests: {self.tests_run}")
        print(f"Passed: {self.tests_passed}")
        print(f"Failed: {self.tests_run - self.tests_passed}")
        print(f"Success Rate: {(self.tests_passed/self.tests_run)*100:.1f}%")
        
        # Print failed tests
        failed_tests = [r for r in self.test_results if not r['success']]
        if failed_tests:
            print("\n❌ FAILED TESTS:")
            for test in failed_tests:
                print(f"  - {test['test']}: {test['details']}")
        
        return self.tests_passed == self.tests_run

def main():
    tester = ParkingAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())