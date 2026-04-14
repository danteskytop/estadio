# Parking Access Control and Payment System - PRD

## Original Problem Statement
Build a complete web app prototype for a Parking Access Control and Payment System using QR codes with 3 roles: User (driver), Security Guard, and Admin.

## User Personas

### 1. Driver (User)
- Registers vehicle with name and license plate
- Makes payment for parking access
- Receives unique QR code for entry
- Single-use QR code for parking access

### 2. Security Guard
- Scans QR codes at parking entrance
- Verifies ticket validity
- Grants access to valid tickets
- Can use camera or manual entry for verification

### 3. Admin
- Monitors parking capacity and occupancy
- Controls parking open/close status
- Views activity logs and audit trail
- Full system oversight

## Core Requirements (Static)

### Functional Requirements
- User registration with name and license plate
- Simulated payment processing
- QR code generation and download
- QR code scanning (camera or manual)
- Ticket verification and access control
- Parking capacity enforcement (1500 spaces)
- Admin dashboard with metrics
- Activity logging

### Non-Functional Requirements
- Responsive design (mobile + desktop)
- Real-time status updates
- Secure authentication (JWT)
- Role-based access control

## Architecture

### Backend (FastAPI)
- `/api/auth/*` - Authentication endpoints
- `/api/tickets/*` - Ticket management
- `/api/parking/*` - Parking status
- `/api/admin/*` - Admin operations
- MongoDB for data persistence

### Frontend (React)
- Shadcn UI components
- React Router for navigation
- Context API for state management
- qrcode.react for QR generation
- html5-qrcode for QR scanning

## What's Been Implemented (Jan 2026)

### Driver Flow
- [x] Registration page with split-screen design
- [x] Payment page with mock payment processing
- [x] Ticket page with QR code generation
- [x] Download QR functionality

### Guard Flow
- [x] Guard dashboard with camera scanner
- [x] Manual ticket ID verification
- [x] Access granting functionality
- [x] Real-time status display

### Admin Flow
- [x] Admin dashboard with metrics cards
- [x] Parking toggle (open/close)
- [x] Activity log table
- [x] Real-time updates

### Authentication
- [x] Staff login page
- [x] JWT-based authentication
- [x] Role-based route protection
- [x] Admin and Guard accounts seeded

## Prioritized Backlog

### P0 (Critical) - Completed
- [x] All core features implemented
- [x] All tests passing

### P1 (High Priority) - Future
- [ ] Password reset functionality
- [ ] Multiple guard accounts management
- [ ] Export activity logs to CSV
- [ ] Mobile app version

### P2 (Medium Priority) - Future
- [ ] Email notifications on registration
- [ ] Parking spot assignment
- [ ] Vehicle history tracking
- [ ] Analytics dashboard

## Test Credentials
- Admin: admin@parking.com / admin123
- Guard: guard@parking.com / guard123

## Next Tasks
1. Add email notifications for ticket confirmation
2. Implement parking spot assignment feature
3. Add vehicle history and repeat visitor recognition
4. Create analytics dashboard with charts
