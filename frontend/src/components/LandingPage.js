import React from 'react';
import { Link } from 'react-router-dom';
import './LandingPage.css';

function LandingPage() {
  return (
    <div className="landing-page">
      <div className="landing-hero">
        <div className="celebration-image">
          <div className="celebration-icon">🎉</div>
          <div className="celebration-icon">🎊</div>
          <div className="celebration-icon">🎈</div>
          <div className="celebration-icon">🎁</div>
          <div className="celebration-icon">🎂</div>
          <div className="celebration-icon">🎪</div>
        </div>
        <h1 className="landing-title">Welcome to Society Celebrations!</h1>
        <p className="landing-subtitle">
          Join your neighbors in organizing and participating in amazing community events
        </p>
        <div className="landing-features">
          <div className="feature-item">
            <span className="feature-icon">💰</span>
            <span>Easy Payment Collection</span>
          </div>
          <div className="feature-item">
            <span className="feature-icon">📊</span>
            <span>Transparent Expense Tracking</span>
          </div>
          <div className="feature-item">
            <span className="feature-icon">💳</span>
            <span>Wallet Credits System</span>
          </div>
          <div className="feature-item">
            <span className="feature-icon">🎯</span>
            <span>Fair Refund Distribution</span>
          </div>
        </div>
        <div className="landing-cta">
          <Link to="/login" className="btn btn-primary btn-large">
            Get Started
          </Link>
        </div>
      </div>
    </div>
  );
}

export default LandingPage;




