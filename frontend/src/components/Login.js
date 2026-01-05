import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function Login() {
  const navigate = useNavigate();
  const { sendOTP, loginWithOTP, loginWithGoogle, completeGoogleSignup, isAuthenticated } = useAuth();
  const [authMethod, setAuthMethod] = useState('otp'); // 'otp' or 'google'
  const [step, setStep] = useState('phone'); // 'phone', 'otp', 'userDetails', 'googleFlatNumber'
  const [formData, setFormData] = useState({
    phone: '',
    otp: '',
    name: '',
    flat_number: '',
    email: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [otpSent, setOtpSent] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [googleUser, setGoogleUser] = useState(null);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/');
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    // Make handleGoogleSignIn available globally for Google callback
    window.handleGoogleSignIn = handleGoogleSignIn;

    // Load Google OAuth script
    if (!document.getElementById('google-oauth-script')) {
      const script = document.createElement('script');
      script.id = 'google-oauth-script';
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      document.body.appendChild(script);

      script.onload = () => {
        if (window.google && process.env.REACT_APP_GOOGLE_CLIENT_ID) {
          window.google.accounts.id.initialize({
            client_id: process.env.REACT_APP_GOOGLE_CLIENT_ID,
            callback: handleGoogleSignIn,
          });
        }
      };
    }

    return () => {
      delete window.handleGoogleSignIn;
    };
  }, []);

  useEffect(() => {
    let timer;
    if (countdown > 0) {
      timer = setTimeout(() => setCountdown(countdown - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [countdown]);

  const handleGoogleSignIn = async (response) => {
    setLoading(true);
    setError(null);
    try {
      const result = await loginWithGoogle(response.credential);
      if (result.requiresFlatNumber) {
        setGoogleUser(response.credential);
        setStep('googleFlatNumber');
      } else {
        navigate('/');
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Google authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSendOTP = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await sendOTP(formData.phone);
      setOtpSent(true);
      setStep('otp');
      setCountdown(60); // 60 seconds countdown
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      // Check if user exists (try login first)
      const result = await loginWithOTP(formData.phone, formData.otp);
      if (result.requiresFlatNumber) {
        setStep('userDetails');
      } else {
        navigate('/');
      }
    } catch (err) {
      // If login fails, might be new user - show registration form
      if (err.response?.status === 400) {
        setStep('userDetails');
      } else {
        setError(err.response?.data?.detail || 'Invalid OTP');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteSignup = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await loginWithOTP(formData.phone, formData.otp, {
        name: formData.name,
        flat_number: formData.flat_number,
        email: formData.email,
      });
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.detail || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteGoogleSignup = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await completeGoogleSignup(formData.flat_number);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to complete registration');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = async () => {
    if (countdown > 0) return;
    setLoading(true);
    setError(null);
    try {
      await sendOTP(formData.phone);
      setCountdown(60);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to resend OTP');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container">
      <div className="card" style={{ maxWidth: '400px', margin: '50px auto' }}>
        <h1>{step === 'googleFlatNumber' ? 'Complete Registration' : authMethod === 'otp' ? 'Login / Sign Up' : 'Login with Google'}</h1>
        
        {error && <div className="alert alert-error">{error}</div>}

        {step === 'googleFlatNumber' ? (
          <form onSubmit={handleCompleteGoogleSignup}>
            <div className="form-group">
              <label htmlFor="flat_number">Flat Number *</label>
              <input
                type="text"
                id="flat_number"
                name="flat_number"
                value={formData.flat_number}
                onChange={handleChange}
                required
                placeholder="e.g., A-101"
              />
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? 'Completing...' : 'Complete Registration'}
              </button>
            </div>
          </form>
        ) : step === 'userDetails' ? (
          <form onSubmit={handleCompleteSignup}>
            <p>Please provide your details to complete registration:</p>
            <div className="form-group">
              <label htmlFor="name">Name *</label>
              <input
                type="text"
                id="name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                placeholder="Enter your name"
              />
            </div>
            <div className="form-group">
              <label htmlFor="flat_number">Flat Number *</label>
              <input
                type="text"
                id="flat_number"
                name="flat_number"
                value={formData.flat_number}
                onChange={handleChange}
                required
                placeholder="e.g., A-101"
              />
            </div>
            <div className="form-group">
              <label htmlFor="email">Email</label>
              <input
                type="email"
                id="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="your@email.com"
              />
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? 'Registering...' : 'Complete Registration'}
              </button>
            </div>
          </form>
        ) : step === 'otp' ? (
          <form onSubmit={handleVerifyOTP}>
            <p>OTP sent to {formData.phone}</p>
            <div className="form-group">
              <label htmlFor="otp">Enter OTP *</label>
              <input
                type="text"
                id="otp"
                name="otp"
                value={formData.otp}
                onChange={handleChange}
                required
                maxLength="6"
                placeholder="000000"
              />
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? 'Verifying...' : 'Verify OTP'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleResendOTP}
                disabled={countdown > 0 || loading}
              >
                {countdown > 0 ? `Resend in ${countdown}s` : 'Resend OTP'}
              </button>
            </div>
          </form>
        ) : (
          <>
            <div style={{ marginBottom: '20px' }}>
              <button
                className={`btn ${authMethod === 'otp' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setAuthMethod('otp')}
                style={{ marginRight: '10px' }}
              >
                Mobile & OTP
              </button>
              <button
                className={`btn ${authMethod === 'google' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setAuthMethod('google')}
              >
                Google
              </button>
            </div>

            {authMethod === 'otp' ? (
              <form onSubmit={handleSendOTP}>
                <div className="form-group">
                  <label htmlFor="phone">Phone Number *</label>
                  <input
                    type="tel"
                    id="phone"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    required
                    placeholder="+91 9876543210"
                  />
                </div>
                <div className="form-actions">
                  <button type="submit" className="btn btn-primary" disabled={loading}>
                    {loading ? 'Sending...' : 'Send OTP'}
                  </button>
                </div>
              </form>
            ) : (
              <div style={{ textAlign: 'center', marginTop: '20px' }}>
                {window.google && process.env.REACT_APP_GOOGLE_CLIENT_ID ? (
                  <div
                    id="g_id_onload"
                    data-client_id={process.env.REACT_APP_GOOGLE_CLIENT_ID}
                    data-callback="handleGoogleSignIn"
                  />
                ) : (
                  <p>Google Sign-In is not configured. Please use Mobile & OTP method.</p>
                )}
                {window.google && (
                  <div
                    id="google-signin-button"
                    className="g_id_signin"
                    data-type="standard"
                    data-size="large"
                    data-theme="outline"
                    data-text="sign_in_with"
                    data-shape="rectangular"
                    data-logo_alignment="left"
                    style={{ marginTop: '20px' }}
                  />
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default Login;

