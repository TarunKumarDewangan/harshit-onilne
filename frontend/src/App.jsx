import { useEffect, useState } from 'react';
import { Routes, Route, Link, NavLink, useLocation } from 'react-router-dom';
import { Container, Navbar, Nav, NavDropdown, Badge } from 'react-bootstrap';
import PrivateRoute from './components/PrivateRoute';
import HomePage from './pages/HomePage';
import Dashboard from './pages/Dashboard';
import CitizensPage from './pages/CitizensPage';
import CitizenProfile from './pages/CitizenProfile';
import AdminUsersPage from './pages/AdminUsersPage';
import LLSearchPage from './pages/LLSearchPage';
import DLSearchPage from './pages/DLSearchPage';
import VehicleSearchPage from './pages/VehicleSearchPage';
import AccountPage from './pages/AccountPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import AskForServicePage from './pages/AskForServicePage';
import ServiceRequestsPage from './pages/ServiceRequestsPage';
import MyRequestsPage from './pages/MyRequestsPage';
import UpdateProfileModal from './components/UpdateProfileModal';
import GlobalSearch from './components/GlobalSearch';
import { useAuth } from './contexts/AuthContext';
import ToastContainerGlobal from './components/ToastContainerGlobal';
import './pages/HomePage.css';
import './components/GlobalSearch.css';
import ExpiredDocumentsPage from './pages/ExpiredDocumentsPage';
import ExpiryReportPage from './pages/ExpiryReportPage';
import AdminPage from './pages/AdminPage';
import DataExportPage from './pages/DataExportPage';
import DocumentInquiryPage from './pages/DocumentInquiryPage';
import AdminInquiriesPage from './pages/AdminInquiriesPage';
import './Responsive.css';
import LLRegistryPage from './pages/LLRegistryPage';
import CreditPage from './pages/CreditPage';
import WhatsAppLogsPage from './pages/WhatsAppLogsPage';
import CategoryCorrectionPage from './pages/CategoryCorrectionPage';
import QuickEntryPage from './pages/QuickEntryPage';


function MenuLink({ to, icon, children, ...rest }) {
  return (
    <Nav.Link as={NavLink} to={to} {...rest}>
      <i className={`bi ${icon}`} aria-hidden="true"></i>{children}
    </Nav.Link>
  );
}

function Shell({ children }) {
  const { user, logout, showProfileModal, hideProfileModal } = useAuth();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const isAdmin = user?.role === 'admin';
  const isAdminOrManager = user && ['admin', 'manager'].includes(user.role);

  // On phones, close the menu after a page is opened
  useEffect(() => setMenuOpen(false), [pathname]);

  return (
    <>
      <Navbar expand="xl" sticky="top" data-bs-theme="dark" className="app-navbar" expanded={menuOpen} onToggle={setMenuOpen}>
        <Container fluid>
          <Navbar.Brand as={Link} to="/">Citizen Hub</Navbar.Brand>
          <Navbar.Toggle />
          <Navbar.Collapse>
            <Nav className="me-auto">
              {user ? (
                <>
                  <MenuLink to="/dashboard" icon="bi-speedometer2">Dashboard</MenuLink>
                  <MenuLink to="/citizens" icon="bi-people">Citizens</MenuLink>
                  <MenuLink to="/ll-registry" icon="bi-card-heading">LL Registry</MenuLink>
                  <MenuLink to="/credit" icon="bi-cash-coin">That Credit</MenuLink>
                  {isAdminOrManager && (
                    <>
                      <MenuLink to="/quick-entry" icon="bi-lightning-charge">Quick Entry</MenuLink>
                      <MenuLink to="/reports/expiries" icon="bi-calendar-x">Expiry Report</MenuLink>
                      <MenuLink to="/admin/wa-logs" icon="bi-whatsapp">WA Logs</MenuLink>
                      <NavDropdown
                        title={<><i className="bi bi-tools" aria-hidden="true"></i>Correction</>}
                        id="correction-nav-dropdown"
                        active={pathname.startsWith('/corrections')}
                        data-bs-theme="light"
                      >
                        <NavDropdown.Item as={Link} to="/corrections/category">Category Correction</NavDropdown.Item>
                      </NavDropdown>
                    </>
                  )}
                  {isAdmin && <MenuLink to="/admin" end icon="bi-gear">Admin</MenuLink>}
                </>
              ) : (
                <>
                  <MenuLink to="/login" icon="bi-box-arrow-in-right">Login</MenuLink>
                  <MenuLink to="/register" icon="bi-person-plus">Register</MenuLink>
                </>
              )}
            </Nav>
            <Nav className="ms-auto align-items-xl-center" data-bs-theme="light">
              {isAdminOrManager && <GlobalSearch />}
              {user && (
                <NavDropdown
                  title={<><i className="bi bi-person-circle" aria-hidden="true"></i><span className="user-name">{user.name}</span></>}
                  id="basic-nav-dropdown"
                  align="end"
                  className="ms-xl-2"
                >
                  <NavDropdown.ItemText>
                    <div className="text-muted small"><strong>Mobile:</strong> {user.phone || 'N/A'}</div>
                    <div><strong>Role:</strong> <Badge bg="secondary">{user.role}</Badge></div>
                  </NavDropdown.ItemText>
                  <NavDropdown.Divider />
                  <NavDropdown.Item as={Link} to="/account">Account Settings</NavDropdown.Item>
                  <NavDropdown.Item onClick={logout}>Logout</NavDropdown.Item>
                </NavDropdown>
              )}
            </Nav>
          </Navbar.Collapse>
        </Container>
      </Navbar>
      <main className="app-main">{children}</main>
      <ToastContainerGlobal />
      <UpdateProfileModal show={showProfileModal} onHide={hideProfileModal} />
    </>
  );
}

export default function App() {
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/ask-for-service" element={<AskForServicePage />} />
        <Route path="/document-inquiry" element={<DocumentInquiryPage />} />

        <Route path="/dashboard" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
        <Route path="/citizens" element={<PrivateRoute><CitizensPage /></PrivateRoute>} />
        <Route path="/citizens/:id" element={<PrivateRoute><CitizenProfile /></PrivateRoute>} />
        <Route
          path="/citizens/:id/expired"
          element={<PrivateRoute roles={['admin', 'manager']}><ExpiredDocumentsPage /></PrivateRoute>}
        />
        <Route
          path="/reports/expiries"
          element={<PrivateRoute roles={['admin', 'manager']}><ExpiryReportPage /></PrivateRoute>}
        />
        <Route
          path="/admin/wa-logs"
          element={<PrivateRoute roles={['admin', 'manager']}><WhatsAppLogsPage /></PrivateRoute>}
        />
        <Route
          path="/quick-entry"
          element={<PrivateRoute roles={['admin', 'manager']}><QuickEntryPage /></PrivateRoute>}
        />
        <Route
          path="/corrections/category"
          element={<PrivateRoute roles={['admin', 'manager']}><CategoryCorrectionPage /></PrivateRoute>}
        />

        <Route path="/search/ll" element={<PrivateRoute><LLSearchPage /></PrivateRoute>} />
        <Route path="/search/dl" element={<PrivateRoute><DLSearchPage /></PrivateRoute>} />
        <Route path="/search/vehicle" element={<PrivateRoute><VehicleSearchPage /></PrivateRoute>} />

        <Route path="/admin" element={<PrivateRoute roles={['admin']}><AdminPage /></PrivateRoute>} />
        <Route path="/admin/users" element={<PrivateRoute roles={['admin', 'manager']}><AdminUsersPage /></PrivateRoute>} />
        <Route path="/admin/export" element={<PrivateRoute roles={['admin']}><DataExportPage /></PrivateRoute>} />
        <Route path="/admin/inquiries" element={<PrivateRoute roles={['admin', 'manager']}><AdminInquiriesPage /></PrivateRoute>} />
        <Route path="/ll-registry" element={<PrivateRoute><LLRegistryPage /></PrivateRoute>} />
        <Route path="/credit" element={<PrivateRoute><CreditPage /></PrivateRoute>} />


        <Route path="/account" element={<PrivateRoute><AccountPage /></PrivateRoute>} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/service-requests" element={<PrivateRoute roles={['admin', 'manager']}><ServiceRequestsPage /></PrivateRoute>} />
        <Route path="/my-requests" element={<PrivateRoute><MyRequestsPage /></PrivateRoute>} />
      </Routes>
    </Shell>
  );
}
