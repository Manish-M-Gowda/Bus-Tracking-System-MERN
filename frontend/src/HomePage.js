import React from 'react';
import { CContainer, CRow, CCol, CCard, CCardBody, CButton } from '@coreui/react';
import { Link } from 'react-router-dom';

function HomePage() {
  return (
    <CContainer className="d-flex align-items-center min-vh-100">
      <CRow className="w-100 justify-content-center">
        <CCol md={8} lg={6}>
          <CCard>
            <CCardBody className="text-center p-5">
              <h1 className="mb-4">CityBus Tracker</h1>
              <p className="mb-5">Choose your role to continue</p>

              <CRow>
                <CCol>
                  <Link to="/student-login">
                    <CButton color="success" size="lg" className="w-100 mb-3">
                      Student Login
                    </CButton>
                  </Link>
                </CCol>
                <CCol>
                  <Link to="/admin-login">
                    <CButton color="primary" size="lg" className="w-100 mb-3">
                      Admin Login
                    </CButton>
                  </Link>
                </CCol>
              </CRow>
            </CCardBody>
          </CCard>
        </CCol>
      </CRow>
    </CContainer>
  );
}

export default HomePage;