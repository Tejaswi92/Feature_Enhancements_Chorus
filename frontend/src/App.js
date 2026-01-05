import React from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import './App.css';
import ActivityList from './components/ActivityList';
import ActivityDetail from './components/ActivityDetail';
import CreateActivity from './components/CreateActivity';
import PaymentCollection from './components/PaymentCollection';
import ExpenseTracking from './components/ExpenseTracking';
import BalanceCalculation from './components/BalanceCalculation';
import Login from './components/Login';
import AttendeeSelection from './components/AttendeeSelection';
import LandingPage from './components/LandingPage';
import PersonaToggle from './components/PersonaToggle';

function Navbar() {
  const { user, logout, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <nav className="navbar">
      <div className="navbar-container">
        <div className="navbar-left">
          <Link to="/" className="navbar-brand">
            🏠 Society Payment App
          </Link>
          {isAuthenticated && (
            <div className="navbar-links">
              <Link to="/" className="nav-link">Upcoming Celebrations</Link>
            </div>
          )}
        </div>
        <div className="navbar-right">
          {isAuthenticated ? (
            <div className="account-status">
              <PersonaToggle />
              <div className="wallet-balance">
                <span className="wallet-icon">💳</span>
                <span className="wallet-amount">₹{(user.wallet_balance || 0).toFixed(2)}</span>
              </div>
              <div className="user-info">
                <span className="user-avatar">👤</span>
                <div className="user-details">
                  <span className="user-name">{user.name}</span>
                  <span className="user-flat">Flat: {user.flat_number}</span>
                </div>
              </div>
              <button onClick={handleLogout} className="btn-logout">
                Logout
              </button>
            </div>
          ) : (
            <Link to="/login" className="btn-login">Login / Sign Up</Link>
          )}
        </div>
      </div>
    </nav>
  );
}

function App() {
  return (
    <AuthProvider>
      <Router>
        <div className="App">
          <Navbar />
          <div className="container">
            <Routes>
              <Route path="/" element={<ActivityList />} />
              <Route path="/login" element={<Login />} />
              <Route path="/create-activity" element={<CreateActivity />} />
              <Route path="/activity/:id" element={<ActivityDetail />} />
              <Route path="/activity/:id/attend" element={<AttendeeSelection />} />
              <Route path="/activity/:id/payment" element={<PaymentCollection />} />
              <Route path="/activity/:id/expenses" element={<ExpenseTracking />} />
              <Route path="/activity/:id/balance" element={<BalanceCalculation />} />
            </Routes>
          </div>
        </div>
      </Router>
    </AuthProvider>
  );
}

export default App;

