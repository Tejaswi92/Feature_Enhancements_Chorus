import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getActivity, getActivityPayments, getActivityExpenses, concludeActivity } from '../services/api';
import { useAuth } from '../context/AuthContext';
import './ActivityDetail.css';

function ActivityDetail() {
  const { id } = useParams();
  const { isAuthenticated, refreshUser, user } = useAuth();
  const [activity, setActivity] = useState(null);
  const [payments, setPayments] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('payments');
  
  const isOrganizer = user?.persona === 'organizer';
  const [concludeLoading, setConcludeLoading] = useState(false);
  const [concludeResult, setConcludeResult] = useState(null);
  const [concludeError, setConcludeError] = useState(null);

  useEffect(() => {
    fetchData();
  }, [id]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [activityRes, paymentsRes, expensesRes] = await Promise.all([
        getActivity(id),
        getActivityPayments(id),
        getActivityExpenses(id),
      ]);
      setActivity(activityRes.data);
      setPayments(paymentsRes.data);
      setExpenses(expensesRes.data);
    } catch (err) {
      console.error('Failed to load activity data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleConcludeActivity = async () => {
    if (!window.confirm(
      'Are you sure you want to conclude this activity?\n\n' +
      'This will:\n' +
      '• Stop accepting new payments\n' +
      '• Distribute remaining balance as credits to all participants\n\n' +
      'This action cannot be undone.'
    )) {
      return;
    }

    setConcludeLoading(true);
    setConcludeError(null);
    setConcludeResult(null);

    try {
      const response = await concludeActivity(id);
      setConcludeResult(response.data);
      // Refresh activity data and user (for updated wallet balance)
      await fetchData();
      if (refreshUser) await refreshUser();
    } catch (err) {
      setConcludeError(err.response?.data?.detail || 'Failed to conclude activity');
    } finally {
      setConcludeLoading(false);
    }
  };

  if (loading) {
    return <div className="container">Loading...</div>;
  }

  if (!activity) {
    return <div className="container">Activity not found</div>;
  }

  const totalCollection = payments
    .filter((p) => p.payment_status === 'completed' && p.is_verified)
    .reduce((sum, p) => sum + p.amount, 0);

  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const balance = totalCollection - totalExpenses;
  const verifiedPayments = payments.filter(
    (p) => p.payment_status === 'completed' && p.is_verified
  );

  return (
    <div className="container">
      <div className="activity-header">
        <div>
          <div className="title-row">
            <h1>{activity.name}</h1>
            {activity.is_concluded && (
              <span className="concluded-badge">✓ Concluded</span>
            )}
          </div>
          {activity.description && <p className="activity-description">{activity.description}</p>}
        </div>
        <div className="activity-actions">
          {!activity.is_concluded && (
            <Link to={`/activity/${id}/attend`} className="btn btn-primary">
              Register to Attend
            </Link>
          )}
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Per Head Cost</div>
          <div className="stat-value per-head-cost">₹{activity.per_head_cost}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Collection</div>
          <div className="stat-value">₹{totalCollection.toFixed(2)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Expenses</div>
          <div className="stat-value">₹{totalExpenses.toFixed(2)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Balance</div>
          <div className={`stat-value ${balance < 0 ? 'negative' : ''}`}>
            ₹{balance.toFixed(2)}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Participants</div>
          <div className="stat-value">{verifiedPayments.length}</div>
        </div>
      </div>

      <div className="tabs">
        <button
          className={`tab ${activeTab === 'payments' ? 'active' : ''}`}
          onClick={() => setActiveTab('payments')}
        >
          Payments ({payments.length})
        </button>
        <button
          className={`tab ${activeTab === 'expenses' ? 'active' : ''}`}
          onClick={() => setActiveTab('expenses')}
        >
          Expenses ({expenses.length})
        </button>
        <button
          className={`tab ${activeTab === 'balance' ? 'active' : ''}`}
          onClick={() => setActiveTab('balance')}
        >
          Balance
        </button>
      </div>

      {activeTab === 'payments' && (
        <div className="card">
          <div className="section-header">
            <h2>Payments</h2>
          </div>
          {payments.length === 0 ? (
            <p className="empty-state">No payments yet</p>
          ) : (
            <>
              {/* Desktop Table View */}
              <table className="table">
                <thead>
                  <tr>
                    <th>Resident Name</th>
                    <th>Flat Number</th>
                    <th>No. of Attendees</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr key={payment.id}>
                      <td>{payment.resident_name}</td>
                      <td>{payment.flat_number}</td>
                      <td>{payment.number_of_people || 1}</td>
                      <td>{payment.email || '-'}</td>
                      <td>{payment.phone || '-'}</td>
                      <td>₹{payment.amount}</td>
                      <td>
                        <span
                          className={`badge ${
                            payment.payment_status === 'completed' && payment.is_verified
                              ? 'badge-success'
                              : payment.payment_status === 'failed'
                              ? 'badge-danger'
                              : 'badge-warning'
                          }`}
                        >
                          {payment.payment_status === 'completed' && payment.is_verified
                            ? 'Verified'
                            : payment.payment_status}
                        </span>
                      </td>
                      <td>{new Date(payment.created_at).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              
              {/* Mobile Card View */}
              <div className="table-mobile">
                {payments.map((payment) => (
                  <div key={payment.id} className="payment-card">
                    <div className="card-row">
                      <span className="card-label">Resident Name</span>
                      <span className="card-value">{payment.resident_name}</span>
                    </div>
                    <div className="card-row">
                      <span className="card-label">Flat Number</span>
                      <span className="card-value">{payment.flat_number}</span>
                    </div>
                    <div className="card-row">
                      <span className="card-label">No. of Attendees</span>
                      <span className="card-value">{payment.number_of_people || 1}</span>
                    </div>
                    <div className="card-row">
                      <span className="card-label">Email</span>
                      <span className="card-value">{payment.email || '-'}</span>
                    </div>
                    <div className="card-row">
                      <span className="card-label">Phone</span>
                      <span className="card-value">{payment.phone || '-'}</span>
                    </div>
                    <div className="card-row">
                      <span className="card-label">Amount</span>
                      <span className="card-value" style={{ fontWeight: 'bold', color: '#667eea' }}>₹{payment.amount}</span>
                    </div>
                    <div className="card-row">
                      <span className="card-label">Status</span>
                      <span className="card-value">
                        <span
                          className={`badge ${
                            payment.payment_status === 'completed' && payment.is_verified
                              ? 'badge-success'
                              : payment.payment_status === 'failed'
                              ? 'badge-danger'
                              : 'badge-warning'
                          }`}
                        >
                          {payment.payment_status === 'completed' && payment.is_verified
                            ? 'Verified'
                            : payment.payment_status}
                        </span>
                      </span>
                    </div>
                    <div className="card-row">
                      <span className="card-label">Date</span>
                      <span className="card-value">{new Date(payment.created_at).toLocaleString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === 'expenses' && (
        <div className="card">
          <div className="section-header">
            <h2>Expenses</h2>
            {isOrganizer && (
              <Link to={`/activity/${id}/expenses`} className="btn btn-primary">
                Add Expense
              </Link>
            )}
          </div>
          {expenses.length === 0 ? (
            <p className="empty-state">No expenses yet</p>
          ) : (
            <div className="expense-list">
              {expenses.map((expense) => (
                <div key={expense.id} className="expense-item">
                  <div className="expense-info">
                    <div className="expense-description">{expense.description}</div>
                    <div className="expense-meta">
                      {expense.category && (
                        <span className="category-badge">{expense.category}</span>
                      )}
                      <span className="expense-date">
                        {new Date(expense.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    {expense.image_url && (
                      <div className="expense-image-container">
                        <img 
                          src={`${process.env.REACT_APP_API_URL || 'http://localhost:8000'}${expense.image_url}`}
                          alt={`Bill for ${expense.description}`}
                          className="expense-image"
                          onClick={() => window.open(`${process.env.REACT_APP_API_URL || 'http://localhost:8000'}${expense.image_url}`, '_blank')}
                        />
                        <span className="image-label">📄 Click to view bill</span>
                      </div>
                    )}
                  </div>
                  <div className="expense-amount">₹{expense.amount.toFixed(2)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'balance' && (
        <div className="card">
          <div className="section-header">
            <h2>Balance & Refunds</h2>
          </div>
          <div className="balance-summary">
            <div className="balance-item">
              <span className="balance-label">Total Collection:</span>
              <span className="balance-value">₹{totalCollection.toFixed(2)}</span>
            </div>
            <div className="balance-item">
              <span className="balance-label">Total Expenses:</span>
              <span className="balance-value">₹{totalExpenses.toFixed(2)}</span>
            </div>
            <div className="balance-item">
              <span className="balance-label">Balance:</span>
              <span className={`balance-value ${balance < 0 ? 'negative' : ''}`}>
                ₹{balance.toFixed(2)}
              </span>
            </div>
            {balance > 0 && verifiedPayments.length > 0 && (
              <div className="balance-item highlight">
                <span className="balance-label">Per Person Refund (if concluded):</span>
                <span className="balance-value">
                  ₹{(balance / verifiedPayments.reduce((sum, p) => sum + (p.number_of_people || 1), 0)).toFixed(2)}
                </span>
              </div>
            )}
          </div>

          {/* Conclude Activity Section - Only for Organizers */}
          {isOrganizer && !activity.is_concluded && (
            <div className="conclude-section">
              <h3>🎯 Conclude Activity</h3>
              <p>
                When you conclude this activity, any remaining balance will be distributed 
                as wallet credits to all participants based on their contribution.
              </p>
              
              {concludeError && (
                <div className="alert alert-error">{concludeError}</div>
              )}

              <button 
                className="btn btn-conclude"
                onClick={handleConcludeActivity}
                disabled={concludeLoading}
              >
                {concludeLoading ? 'Processing...' : 'Conclude & Distribute Refunds'}
              </button>
            </div>
          )}

          {/* Conclude Result */}
          {concludeResult && (
            <div className="conclude-result">
              <h3>✅ Activity Concluded</h3>
              <p>{concludeResult.message}</p>
              <div className="result-details">
                <div><strong>Total Collection:</strong> ₹{concludeResult.total_collection.toFixed(2)}</div>
                <div><strong>Total Expenses:</strong> ₹{concludeResult.total_expenses.toFixed(2)}</div>
                <div><strong>Balance Distributed:</strong> ₹{concludeResult.balance.toFixed(2)}</div>
                <div><strong>Refund per Person:</strong> ₹{concludeResult.refund_per_person.toFixed(2)}</div>
                <div><strong>Participants Credited:</strong> {concludeResult.refunds_distributed}</div>
              </div>
            </div>
          )}

          {/* Activity Already Concluded */}
          {activity.is_concluded && !concludeResult && (
            <div className="concluded-info">
              <h3>✅ This activity has been concluded</h3>
              <p>Refunds have been distributed to participants' wallets.</p>
              {activity.concluded_at && (
                <p className="concluded-date">
                  Concluded on: {new Date(activity.concluded_at).toLocaleString()}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default ActivityDetail;

