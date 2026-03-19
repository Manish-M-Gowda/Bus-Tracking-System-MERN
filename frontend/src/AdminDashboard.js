import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import {
  CContainer, CRow, CCol, CCard, CCardHeader, CCardBody, CTable, CTableHead, CTableRow, CTableHeaderCell,
  CTableDataCell, CTableBody, CButton, CForm, CFormInput, CFormSelect, CFormLabel, CAlert, CNav, CNavItem,
  CNavLink, CTabContent, CTabPane, CCardTitle, CCardText, CBadge
} from '@coreui/react';
import {
  useReactTable,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  flexRender
} from '@tanstack/react-table';

const API_BASE = 'http://localhost:5000/api';

function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('tracking');
  const [buses, setBuses] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [students, setStudents] = useState([]);
  const [pendingPasses, setPendingPasses] = useState([]);
  const [activeBuses, setActiveBuses] = useState([]);
  const [isAdmin, setIsAdmin] = useState(true); // Auto login for now
  const [message, setMessage] = useState('');
  const [passForm, setPassForm] = useState({ student_id: '', amount: '' });

  useEffect(() => {
    if (isAdmin) {
      fetchData();
    }
  }, [isAdmin]);

  const fetchData = async () => {
    try {
      const [busRes, driverRes, studentRes, activeRes, pendingRes] = await Promise.all([
        axios.get(`${API_BASE}/buses`),
        axios.get(`${API_BASE}/drivers`),
        axios.get(`${API_BASE}/students`),
        axios.get(`${API_BASE}/active-buses`),
        axios.get(`${API_BASE}/pending-passes`)
      ]);
      setBuses(Array.isArray(busRes.data) ? busRes.data : []);
      setDrivers(Array.isArray(driverRes.data) ? driverRes.data : []);
      setStudents(Array.isArray(studentRes.data) ? studentRes.data : []);
      setActiveBuses(Array.isArray(activeRes.data) ? activeRes.data : []);
      setPendingPasses(Array.isArray(pendingRes.data) ? pendingRes.data : []);
    } catch (err) {
      setMessage('Error loading data. Check backend.');
    }
  };

  const updateLocation = async (id, location) => {
    try {
      await axios.put(`${API_BASE}/buses/${id}/location`, { location });
      setMessage(`Bus tracked to: ${location}! Status → Running`);
      fetchData();
    } catch {
      setMessage('Update failed.');
    }
  };

  const applyPass = async (e) => {
    e.preventDefault();
    if (!passForm.student_id || !passForm.amount) {
      setMessage('Please select student and amount.');
      return;
    }
    try {
      const res = await axios.post(`${API_BASE}/pass/apply`, passForm);
      setMessage(res.data.message);
      setPassForm({ student_id: '', amount: '' });
      fetchData();
    } catch {
      setMessage('Application failed.');
    }
  };

  const pendingColumns = useMemo(
    () => [
      { accessorKey: 'name', header: 'Student Name' },
      { accessorKey: 'roll_no', header: 'Roll No' },
      { accessorKey: 'amount', header: 'Amount', cell: ({ getValue }) => `₹${getValue()}` },
      {
        accessorKey: 'payment_status',
        header: 'Status',
        cell: ({ getValue }) => (
          <CBadge color={getValue() === 'pending' ? 'warning' : 'success'}>
            {getValue()?.toUpperCase()}
          </CBadge>
        )
      },
      { accessorKey: 'application_date', header: 'Applied Date' },
      { accessorKey: 'payment_id', header: 'Payment ID' }
    ],
    []
  );

  const pendingTable = useReactTable({
    data: pendingPasses,
    columns: pendingColumns,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel()
  });

  return (
    <div className="c-app">
      <header className="c-header">
        <CContainer fluid>
          <h1>CityBus Tracker - Pro Admin Dashboard v2.0</h1>
          <CButton color="secondary" onClick={() => window.location.href = '/admin-login'}>Logout</CButton>
        </CContainer>
      </header>

      {message && <CAlert color={message.includes('Welcome') ? 'success' : 'danger'} dismissible onClose={() => setMessage('')}>{message}</CAlert>}

      <CContainer fluid>
        <CNav variant="tabs" className="mb-4">
          <CNavItem><CNavLink active={activeTab === 'tracking'} onClick={() => setActiveTab('tracking')}>Live Tracking</CNavLink></CNavItem>
          <CNavItem><CNavLink active={activeTab === 'buses'} onClick={() => setActiveTab('buses')}>Manage Buses</CNavLink></CNavItem>
          <CNavItem><CNavLink active={activeTab === 'drivers'} onClick={() => setActiveTab('drivers')}>Drivers</CNavLink></CNavItem>
          <CNavItem><CNavLink active={activeTab === 'students'} onClick={() => setActiveTab('students')}>Students & Passes</CNavLink></CNavItem>
          <CNavItem><CNavLink active={activeTab === 'pending'} onClick={() => setActiveTab('pending')}>Pending Payments</CNavLink></CNavItem>
        </CNav>

        <CTabContent>
          {/* LIVE TRACKING */}
          <CTabPane visible={activeTab === 'tracking'}>
            {/* === SYNC BUTTON AT TOP === */}
            <CRow className="mb-3">
              <CCol>
                <CButton
                  color="info"
                  size="sm"
                  onClick={async () => {
                    try {
                      const res = await axios.get('/api/sync/students-to-mongo');
                      alert(res.data.message);
                    } catch (err) {
                      const msg = err.response?.data?.error || err.message;
                      alert('Sync Failed: ' + msg);
                    }
                  }}
                  className="float-end"
                >

                </CButton>
              </CCol>
            </CRow>

            {/* === BUS CARDS === */}
            <CRow>
              {activeBuses.map((bus) => (
                <CCol md={4} key={bus.id}>
                  <CCard className="mb-4">
                    <CCardHeader className="bg-success text-white">
                      <CCardTitle>Bus #{bus.id}</CCardTitle>
                    </CCardHeader>
                    <CCardBody>
                      <CCardText>
                        Location: <strong>{bus.location || 'Unknown'}</strong>
                      </CCardText>
                      <CCardText>
                        Driver: {bus.driver || 'Unassigned'}
                      </CCardText>
                      <CButton
                        color="info"
                        onClick={() => {
                          const stops = [
                            'City Center',
                            'Railway Station',
                            'University Gate',
                            'Mall',
                            'IT Park',
                            'Airport',
                            'Hospital'
                          ];
                          const randomStop = stops[Math.floor(Math.random() * stops.length)];
                          updateLocation(bus.id, randomStop);
                        }}
                      >
                        Track Now
                      </CButton>
                    </CCardBody>
                  </CCard>
                </CCol>
              ))}
            </CRow>
          </CTabPane>

          {/* MANAGE BUSES */}
          <CTabPane visible={activeTab === 'buses'}>
            <CCard>
              <CCardHeader><h5>All Buses Table</h5></CCardHeader>
              <CCardBody>
                <CTable responsive>
                  <CTableHead>
                    <CTableRow>
                      <CTableHeaderCell>#</CTableHeaderCell>
                      <CTableHeaderCell>Bus Number</CTableHeaderCell>
                      <CTableHeaderCell>Route</CTableHeaderCell>
                      <CTableHeaderCell>Status</CTableHeaderCell>
                      <CTableHeaderCell>Location</CTableHeaderCell>
                      <CTableHeaderCell>Actions</CTableHeaderCell>
                    </CTableRow>
                  </CTableHead>
                  <CTableBody>
                    {buses.map((bus, index) => (
                      <CTableRow key={bus.id}>
                        <CTableHeaderCell>{index + 1}</CTableHeaderCell>
                        <CTableDataCell>{bus.bus_number}</CTableDataCell>
                        <CTableDataCell>{bus.route}</CTableDataCell>
                        <CTableDataCell>
                          <CBadge color={bus.status === 'running' ? 'success' : bus.status === 'stopped' ? 'warning' : 'danger'}>
                            {bus.status.toUpperCase()}
                          </CBadge>
                        </CTableDataCell>
                        <CTableDataCell>{bus.current_location}</CTableDataCell>
                        <CTableDataCell>
                          <CButton
                            size="sm"
                            color="primary"
                            onClick={() => {
                              const stops = ['City Center', 'Railway Station', 'University Gate', 'Mall', 'IT Park', 'Airport', 'Hospital'];
                              const randomStop = stops[Math.floor(Math.random() * stops.length)];
                              updateLocation(bus.id, randomStop);
                            }}
                          >
                            Track
                          </CButton>
                        </CTableDataCell>
                      </CTableRow>
                    ))}
                  </CTableBody>
                </CTable>
              </CCardBody>
            </CCard>
          </CTabPane>

          {/* DRIVERS */}
          <CTabPane visible={activeTab === 'drivers'}>
            <CRow>
              {drivers.map((driver) => (
                <CCol md={6} key={driver.id}>
                  <CCard className="mb-4">
                    <CCardHeader><strong>{driver.name}</strong></CCardHeader>
                    <CCardBody>
                      <CCardText>License: {driver.license}</CCardText>
                      <CCardText>Phone: {driver.phone}</CCardText>
                      <CBadge color="info">{driver.is_active ? 'Active' : 'Inactive'}</CBadge>
                    </CCardBody>
                  </CCard>
                </CCol>
              ))}
            </CRow>
          </CTabPane>

          {/* STUDENTS & PASSES */}
          <CTabPane visible={activeTab === 'students'}>
            <CRow>
              <CCol md={8}>
                <CCard>
                  <CCardHeader><h5>Students Table</h5></CCardHeader>
                  <CCardBody>
                    <CTable responsive>
                      <CTableHead>
                        <CTableRow>
                          <CTableHeaderCell>#</CTableHeaderCell>
                          <CTableHeaderCell>Name</CTableHeaderCell>
                          <CTableHeaderCell>Roll No</CTableHeaderCell>
                          <CTableHeaderCell>Pass Status</CTableHeaderCell>
                          <CTableHeaderCell>Payment</CTableHeaderCell>
                        </CTableRow>
                      </CTableHead>
                      <CTableBody>
                        {students.map((student, index) => (
                          <CTableRow key={student.id}>
                            <CTableHeaderCell>{index + 1}</CTableHeaderCell>
                            <CTableDataCell>{student.name}</CTableDataCell>
                            <CTableDataCell>{student.roll_no}</CTableDataCell>
                            <CTableDataCell>
                              <CBadge color={student.pass_status === 'active' ? 'success' : 'warning'}>
                                {student.pass_status.toUpperCase()}
                              </CBadge>
                            </CTableDataCell>
                            <CTableDataCell>{student.amount ? `₹${student.amount}` : 'N/A'}</CTableDataCell>
                          </CTableRow>
                        ))}
                      </CTableBody>
                    </CTable>
                  </CCardBody>
                </CCard>
              </CCol>
              <CCol md={4}>
                <CCard>
                  <CCardHeader><h5>Apply Student Pass</h5></CCardHeader>
                  <CCardBody>
                    <CForm onSubmit={applyPass}>
                      <CFormLabel>Select Student</CFormLabel>
                      <CFormSelect
                        value={passForm.student_id}
                        onChange={(e) => setPassForm({ ...passForm, student_id: e.target.value })}
                        className="mb-3"
                      >
                        <option value="">Choose...</option>
                        {students.map((student) => (
                          <option key={student.id} value={student.id}>
                            {student.name} ({student.roll_no})
                          </option>
                        ))}
                      </CFormSelect>
                      <CFormLabel>Amount (₹)</CFormLabel>
                      <CFormInput
                        type="number"
                        placeholder="e.g., 500"
                        value={passForm.amount}
                        onChange={(e) => setPassForm({ ...passForm, amount: e.target.value })}
                        className="mb-3"
                      />
                      <CButton type="submit" color="success" className="w-100">
                        Apply Pass
                      </CButton>
                    </CForm>
                  </CCardBody>
                </CCard>
              </CCol>
            </CRow>
          </CTabPane>

          {/* PENDING PAYMENTS */}
          <CTabPane visible={activeTab === 'pending'}>
            <CCard>
              <CCardHeader><h5>Pending Payments Status</h5></CCardHeader>
              <CCardBody>
                <div className="table-responsive">
                  <table className="table table-striped">
                    <thead>
                      {pendingTable.getHeaderGroups().map(headerGroup => (
                        <tr key={headerGroup.id}>
                          {headerGroup.headers.map(header => (
                            <th key={header.id}>
                              {flexRender(header.column.columnDef.header, header.getContext())}
                            </th>
                          ))}
                        </tr>
                      ))}
                    </thead>
                    <tbody>
                      {pendingTable.getRowModel().rows.map(row => (
                        <tr key={row.id}>
                          {row.getVisibleCells().map(cell => (
                            <td key={cell.id}>
                              {flexRender(cell.column.columnDef.cell, cell.getContext())}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="d-flex justify-content-between">
                  <CButton onClick={() => pendingTable.previousPage()} disabled={!pendingTable.getCanPreviousPage()}>Previous</CButton>
                  <span>Page {pendingTable.getState().pagination.pageIndex + 1} of {pendingTable.getPageCount()}</span>
                  <CButton onClick={() => pendingTable.nextPage()} disabled={!pendingTable.getCanNextPage()}>Next</CButton>
                </div>
              </CCardBody>
            </CCard>
          </CTabPane>
        </CTabContent>
      </CContainer>
    </div>
  );
}

export default AdminDashboard;