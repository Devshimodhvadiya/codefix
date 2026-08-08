# CodeFix - Lightweight Developer Issue & Bug Tracker

CodeFix is a clean, modern developer tool built for tracking software issues, bugs, and tasks with real-time updates and metrics.

## 🚀 Features Built
1. **Authentication**: Email/Password Sign-up, Sign-in, and Logout with Firebase Authentication.
2. **Dashboard**: Metrics summary (Total, Open, In Progress, Resolved), Chart.js visualization, Recent Issues, and Assigned Issues list.
3. **Issue CRUD**: Create, edit, delete, and view issues.
4. **Issue Search & Filtering**: Real-time filtering by search text, status, priority, and assigned owner.
5. **Issue Details**: Detailed metadata, comment thread, quick status updates, and dynamic activity history.
6. **Modern SaaS UI**: Custom design system supporting clean dark mode, responsive layout, toasts, and loading states.

---

## 🛠️ Tech Stack
- **Frontend**: Vanilla HTML5, CSS3, JavaScript (ES6+)
- **Backend**: Node.js, Express.js
- **Database & Auth**: Firebase Firestore & Firebase Auth
- **Analytics/Charts**: Chart.js

---

## 💻 Quick Start Instructions

### 1. Prerequisites
- Node.js installed on your machine.
- A Firebase project with **Firebase Auth** (Email/Password) and **Cloud Firestore** enabled.

### 2. Set Up Firebase Configuration
Open `public/js/firebase-config.js` and update your keys:
```javascript
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};