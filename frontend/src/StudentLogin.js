import React, { useState } from 'react';
import axios from 'axios';
import { CContainer, CCard, CCardHeader, CCardBody, CForm, CFormInput, CButton, CAlert } from '@coreui/react';

const API_BASE = 'http://localhost:5000/api';

function StudentLogin({ onLogin }) {
  const [form, setForm] = useState({ roll_no: '', name: '', email: '' });
  const [message, setMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await axios.post(`${API_BASE}/student/login`, form);
      setMessage(res.data.message || 'Welcome!');
      onLogin(res.data.student);  // Pass to parent
    } catch (err) {
      setMessage('Error: ' + (err.response?.data?.error || err.message));
    }
  };

  return (
    <CContainer className="d-flex justify-content-center align-items-center" style={{ minHeight: '100vh' }}>
      <CCard style={{ width: '400px' }}>
        <CCardHeader><h3>Student Login</h3></CCardHeader>
        <CCardBody>
          <CForm onSubmit={handleSubmit}>
            <CFormInput
              placeholder="Roll No (e.g., STU005)"
              value={form.roll_no}
              onChange={(e) => setForm({ ...form, roll_no: e.target.value })}
              className="mb-3"
            />
            <CFormInput
              placeholder="Your Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="mb-3"
            />
            <CFormInput
              type="email"
              placeholder="Email (optional)"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="mb-3"
            />
            <CButton type="submit" color="success" className="w-100">Login / Register</CButton>
          </CForm>
          {message && <CAlert color={message.includes('Error') ? 'danger' : 'success'} className="mt-3">{message}</CAlert>}
        </CCardBody>
      </CCard>
    </CContainer>
  );
}

export default StudentLogin;