import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { CContainer, CCard, CCardHeader, CCardBody, CTable, CTableHead, CTableRow, CTableHeaderCell, CTableDataCell, CTableBody, CButton, CAlert, CNav, CNavItem, CNavLink, CTabContent, CTabPane, CBadge } from '@coreui/react';

const API_BASE = 'http://localhost:5000/api';

function StudentPortal() {
  const [student, setStudent] = useState(null);
  const [buses, setBuses] = useState([]);
  const [myPass, setMyPass] = useState(null);
  const [message, setMessage] = useState('');
  const [activeTab, setActiveTab] = useState('tracking');

  const fetchData = async () => {
    if (!student) return;
    let busRes, passRes;
    try {
      [busRes, passRes] = await Promise.all([
        axios.get(`${API_BASE}/buses`),
        axios.get(`${API_BASE}/pass/student/${student.id}`).catch(() => ({ data: null }))
      ]);
    } catch (err) {
      console.error('Fetch error:', err);
      setMessage('Failed to load data. Check internet or backend.');
      return;
    }
    setBuses(Array.isArray(busRes.data) ? busRes.data : []);
    setMyPass(passRes.data || null);
  };

  useEffect(() => {
    const saved = localStorage.getItem('student');
    if (saved) {
      const s = JSON.parse(saved);
      setStudent(s);
      fetchData();
    }
  }, []);

  useEffect(() => {
    if (student) fetchData();
  }, [student]);

  const applyPass = async () => {
    try {
      await axios.post(`${API_BASE}/pass/apply`, { student_id: student.id, amount: 500 });
      setMessage('Pass applied! Check "My Pass"');
      fetchData();
    } catch {
      setMessage('Failed');
    }
  };

  const logout = () => {
    localStorage.removeItem('student');
    window.location.href = '/student-login';
  };

  if (!student) {
    return <div style={{ textAlign: 'center', marginTop: '50px' }}>Redirecting to login...</div>;
  }

  return (
    <div className="c-app">
      <header className="c-header" style={{ background: '#28a745', color: 'white', padding: '15px' }}>
        <CContainer fluid style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3>Student Portal - {student.name} ({student.roll_no})</h3>
          <CButton color="light" onClick={logout}>Logout</CButton>
        </CContainer>
      </header>

      {message && <CAlert color="info" dismissible onClose={() => setMessage('')}>{message}</CAlert>}

      <CContainer fluid className="mt-4">
        <CNav variant="tabs" className="mb-4">
          <CNavItem>
            <CNavLink active={activeTab === 'tracking'} onClick={() => setActiveTab('tracking')}>
              Live Tracking
            </CNavLink>
          </CNavItem>
          <CNavItem>
            <CNavLink active={activeTab === 'pass'} onClick={() => setActiveTab('pass')}>
              My Pass
            </CNavLink>
          </CNavItem>
        </CNav>

        <CTabContent>
          <CTabPane visible={activeTab === 'tracking'}>
            <CCard>
              <CCardHeader>Live Bus Tracking</CCardHeader>
              <CCardBody>
                <CTable hover responsive>
                  <CTableHead>
                    <CTableRow>
                      <CTableHeaderCell>Bus</CTableHeaderCell>
                      <CTableHeaderCell>Location</CTableHeaderCell>
                      <CTableHeaderCell>Status</CTableHeaderCell>
                    </CTableRow>
                  </CTableHead>
                  <CTableBody>
                    {buses.map(bus => (
                      <CTableRow key={bus.id}>
                        <CTableDataCell>{bus.bus_number}</CTableDataCell>
                        <CTableDataCell>{bus.current_location}</CTableDataCell>
                        <CTableDataCell>
                          <CBadge color={bus.status === 'running' ? 'success' : 'warning'}>
                            {bus.status.toUpperCase()}
                          </CBadge>
                        </CTableDataCell>
                      </CTableRow>
                    ))}
                  </CTableBody>
                </CTable>
              </CCardBody>
            </CCard>
          </CTabPane>

          <CTabPane visible={activeTab === 'pass'}>
            <CCard>
              <CCardHeader>My Bus Pass</CCardHeader>
              <CCardBody>
                {myPass ? (
                  <div>
                    <p><strong>Amount:</strong> ₹{myPass.amount}</p>
                    <p><strong>Status:</strong>
                      <CBadge color={myPass.payment_status === 'paid' ? 'success' : 'warning'}>
                        {myPass.payment_status.toUpperCase()}
                      </CBadge>
                    </p>
                    <p><strong>Applied:</strong> {new Date(myPass.application_date).toLocaleDateString()}</p>
                  </div>
                ) : (
                  <div>
                    <p>You don't have a pass yet.</p>
                    <CButton color="success" onClick={applyPass}>Apply Pass (₹500)</CButton>
                  </div>
                )}
              </CCardBody>
            </CCard>
          </CTabPane>
        </CTabContent>
      </CContainer>
    </div>
  );
}

export default StudentPortal;