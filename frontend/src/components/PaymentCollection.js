import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { getActivity, createPaymentOrder, verifyPayment } from '../services/api';
import { useAuth } from '../context/AuthContext';
import './PaymentCollection.css';

function PaymentCollection() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated, refreshUser } = useAuth();
  const [searchParams] = useSearchParams();
  const [activity, setActivity] = useState(null);
  const [formData, setFormData] = useState({
    number_of_people: 1,
    use_credits: true,
    // Guest fields (only used if not logged in)
    resident_name: '',
    flat_number: '',
    email: '',
    phone: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    fetchActivity();
    // Set attendee count from URL params if available
    const attendees = searchParams.get('attendees');
    if (attendees) {
      setFormData(prev => ({ ...prev, number_of_people: parseInt(attendees) || 1 }));
    }
  }, [id, searchParams]);

  const fetchActivity = async () => {
    try {
      const response = await getActivity(id);
      setActivity(response.data);
    } catch (err) {
      setError('Failed to load activity');
      console.error(err);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const calculateTotal = () => {
    const numPeople = parseInt(formData.number_of_people) || 1;
    return (activity?.per_head_cost || 0) * numPeople;
  };

  const calculateCreditsToUse = () => {
    if (!isAuthenticated || !formData.use_credits) return 0;
    const total = calculateTotal();
    const walletBalance = user?.wallet_balance || 0;
    return Math.min(walletBalance, total);
  };

  const calculateAmountToPay = () => {
    return calculateTotal() - calculateCreditsToUse();
  };

  const handleRazorpayPayment = (orderData) => {
    const options = {
      key: orderData.key,
      amount: orderData.amount_to_pay * 100, // Convert to paise
      currency: 'INR',
      name: activity.name,
      description: `Payment for ${activity.name}`,
      order_id: orderData.order_id,
      handler: async function (response) {
        try {
          setLoading(true);
          await verifyPayment({
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          });
          // Refresh user to update wallet balance
          if (refreshUser) await refreshUser();
          setSuccess('Payment successful!');
          setTimeout(() => {
            navigate(`/activity/${id}`);
          }, 2000);
        } catch (err) {
          setError('Payment verification failed');
          console.error(err);
        } finally {
          setLoading(false);
        }
      },
      prefill: {
        name: isAuthenticated ? user.name : formData.resident_name,
        email: isAuthenticated ? user.email : formData.email,
        contact: isAuthenticated ? user.phone : formData.phone,
      },
      theme: {
        color: '#667eea',
      },
    };

    const razorpay = new window.Razorpay(options);
    razorpay.on('payment.failed', function (response) {
      setError('Payment failed. Please try again.');
      console.error('Payment failed:', response);
    });
    razorpay.open();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const orderData = {
        activity_id: parseInt(id),
        amount: activity.per_head_cost,
        number_of_people: parseInt(formData.number_of_people) || 1,
        use_credits: isAuthenticated && formData.use_credits,
      };

      // Add user details only if not logged in
      if (!isAuthenticated) {
        orderData.resident_name = formData.resident_name;
        orderData.flat_number = formData.flat_number;
        orderData.email = formData.email;
        orderData.phone = formData.phone;
      } else {
        // For logged-in users, include email/phone if provided
        orderData.email = formData.email || user.email;
        orderData.phone = formData.phone || user.phone;
      }

      const response = await createPaymentOrder(orderData);
      
      // Check if fully paid by credits
      if (response.data.fully_paid_by_credits) {
        // Refresh user to update wallet balance
        if (refreshUser) await refreshUser();
        setSuccess('Payment successful using wallet credits!');
        setTimeout(() => {
          navigate(`/activity/${id}`);
        }, 2000);
      } else {
        handleRazorpayPayment(response.data);
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create payment order. Please try again.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (!activity) {
    return (
      <div className="payment-page">
        <div className="page-title">
          <h1>💳 Payment</h1>
          <p className="page-subtitle">Loading...</p>
        </div>
      </div>
    );
  }

  const totalAmount = calculateTotal();

  return (
    <div className="payment-page">
      <div className="page-title">
        <h1>💳 Payment</h1>
        <p className="page-subtitle">Complete your contribution for {activity.name}</p>
      </div>
      
      <div className="card payment-card">
        <div className="payment-info">
          <div className="info-row">
            <span className="info-label">Event</span>
            <span className="info-value">{activity.name}</span>
          </div>
          <div className="info-row">
            <span className="info-label">Per Head Cost</span>
            <span className="info-value">₹{activity.per_head_cost}</span>
          </div>
          {isAuthenticated && (
            <div className="info-row highlight">
              <span className="info-label">Contributing as</span>
              <span className="info-value">{user.name} (Flat: {user.flat_number})</span>
            </div>
          )}
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        {success && <div className="alert alert-success">{success}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="number_of_people">Number of People Attending *</label>
            <input
              type="number"
              id="number_of_people"
              name="number_of_people"
              value={formData.number_of_people}
              onChange={handleChange}
              required
              min="1"
              placeholder="1"
            />
          </div>
          {/* Wallet Credits Section */}
          {isAuthenticated && user.wallet_balance > 0 && (
            <div className="wallet-section">
              <div className="wallet-header">
                <span className="wallet-icon">💳</span>
                <span>Wallet Credits Available: <strong>₹{user.wallet_balance.toFixed(2)}</strong></span>
              </div>
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={formData.use_credits}
                  onChange={(e) => setFormData({ ...formData, use_credits: e.target.checked })}
                />
                <span>Use wallet credits for this payment</span>
              </label>
            </div>
          )}

          <div className="payment-summary">
            <div className="summary-row">
              <span>Subtotal</span>
              <span>₹{totalAmount.toFixed(2)}</span>
            </div>
            <div className="summary-detail">
              {formData.number_of_people} person(s) × ₹{activity.per_head_cost}
            </div>
            
            {isAuthenticated && formData.use_credits && calculateCreditsToUse() > 0 && (
              <div className="summary-row credits">
                <span>Wallet Credits</span>
                <span>- ₹{calculateCreditsToUse().toFixed(2)}</span>
              </div>
            )}
            
            <div className="summary-row total">
              <span>Amount to Pay</span>
              <span>₹{calculateAmountToPay().toFixed(2)}</span>
            </div>
            
            {calculateAmountToPay() === 0 && (
              <div className="fully-covered">
                ✨ Fully covered by wallet credits!
              </div>
            )}
          </div>

          {!isAuthenticated && (
            <>
              <div className="form-group">
                <label htmlFor="resident_name">Resident Name *</label>
                <input
                  type="text"
                  id="resident_name"
                  name="resident_name"
                  value={formData.resident_name}
                  onChange={handleChange}
                  required
                  placeholder="Enter resident name"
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
                  placeholder="resident@example.com"
                />
              </div>
              <div className="form-group">
                <label htmlFor="phone">Phone</label>
                <input
                  type="tel"
                  id="phone"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="+91 9876543210"
                />
              </div>
            </>
          )}

          <div className="form-actions">
            <button type="submit" className="btn btn-primary btn-lg" disabled={loading}>
              {loading ? 'Processing...' : 
                calculateAmountToPay() === 0 ? 
                  'Pay with Credits' : 
                  `Pay ₹${calculateAmountToPay().toFixed(2)}`
              }
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => navigate(`/activity/${id}`)}
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default PaymentCollection;

