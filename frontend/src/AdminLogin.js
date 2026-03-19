import React, { useState } from 'react';
import axios from 'axios';
import { CContainer, CCard, CCardHeader, CCardBody, CForm, CFormInput, CButton, CAlert } from '@coreui/react';

const API_BASE = 'http://localhost:5000/api';

function AdminLogin() {
  const [form, setForm] = useState({ username: '', password: '' });
  const [message, setMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API_BASE}/admin/login`, form);
      window.location.href = '/admin';
    } catch {
      setMessage('Invalid credentials. Try: admin / admin123');
    }
  };

  return (
    <CContainer className="d-flex justify-content-center align-items-center" style={{ minHeight: '100vh' }}>
      <CCard style={{ width: '400px' }}>
        <CCardHeader><h3>Admin Login</h3></CCardHeader>
        <CCardBody>
          <CForm onSubmit={handleSubmit}>
            <CFormInput
              placeholder="Username"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              className="mb-3"
            />
            <CFormInput
              type="password"
              placeholder="Password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="mb-3"
            />
            <CButton type="submit" color="primary" className="w-100">Login</CButton>
          </CForm>
          {message && <CAlert color="danger" className="mt-3">{message}</CAlert>}
          <small className="text-muted mt-2 d-block">Demo: admin / admin123</small>
        </CCardBody>
      </CCard>
    </CContainer>
  );
}

export default AdminLogin;