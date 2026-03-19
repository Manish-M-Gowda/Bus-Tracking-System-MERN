import React from 'react';
import { Routes, Route } from 'react-router-dom';
import HomePage from './HomePage';
import StudentLogin from './StudentLogin';
import StudentPortal from './StudentPortal';
import AdminLogin from './AdminLogin';
import AdminDashboard from './AdminDashboard';

function App() {
  return (
    <Routes>
      {/* HOME: CHOOSE ROLE */}
      <Route path="/" element={<HomePage />} />

      {/* STUDENT */}
      <Route
        path="/student-login"
        element={
          <StudentLogin
            onLogin={(student) => {
              localStorage.setItem('student', JSON.stringify(student));
              window.location.href = '/student';
            }}
          />
        }
      />
      <Route path="/student" element={<StudentPortal />} />

      {/* ADMIN */}
      <Route path="/admin-login" element={<AdminLogin />} />
      <Route path="/admin" element={<AdminDashboard />} />
    </Routes>
  );
}

export default App;