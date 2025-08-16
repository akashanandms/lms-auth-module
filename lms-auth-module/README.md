# LMS Authentication & Authorization Module (Node.js + MongoDB)

This module provides **user registration, login, JWT authentication, and role-based authorization** for an LMS.

## 🚀 Features
- User registration (Student, Instructor, Admin roles)
- Secure password hashing with bcrypt
- JWT-based authentication
- Role-based route protection
- Email verification + Password reset (optional, needs SMTP)
- Google Sign-In (optional, needs Google client id)

## 📦 Installation
1. Copy this module into your LMS backend or use it as a standalone service.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create a `.env` file from `.env.example` and fill values.
4. Start server:
   ```bash
   npm start
   ```

## 📌 API Endpoints (base: http://localhost:5000/api/auth)
- POST `/register` { name, email, password, role? }  
- POST `/verify-email` { token, email }  
- POST `/login` { email, password } -> returns `{ token, role }`  
- POST `/forgot-password` { email }  
- POST `/reset-password` { token, email, newPassword }  
- POST `/google` { idToken } -> returns `{ token, role }`  

## Protected routes (require header `Authorization: Bearer <token>`)
- GET `/student-dashboard` -> only `student`
- GET `/instructor-dashboard` -> only `instructor`
- GET `/admin-dashboard` -> only `admin`

## Testing
Use Postman or curl. See the provided Postman collection file to import requests.

