import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getActivityBalance } from '../services/api';

function BalanceCalculation() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [balanceData, setBalanceData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchBalance();
  }, [id]);

  const fetchBalance = async () => {
    try {
      setLoading(true);
      const response = await getActivityBalance(id);
      setBalanceData(response.data);
      setError(null);
    } catch (err) {
      setError('Failed to load balance data');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="container">Loading...</div>;
  }

  if (error) {
    return (
      <div className="container">
        <div className="alert alert-error">{error}</div>
        <button className="btn btn-secondary" onClick={() => navigate(`/activity/${id}`)}>
          Back to Activity
        </button>
      </div>
    );
  }

  if (!balanceData) {
    return <div className="container">No balance data available</div>;
  }

  const { activity, participant_refunds } = balanceData;

  return (
    <div className="container">
      <div className="page-header">
        <h1>Balance & Pro-Rata Refunds</h1>
        <button className="btn btn-secondary" onClick={() => navigate(`/activity/${id}`)}>
          Back to Activity
        </button>
      </div>

      <div className="card">
        <h2>Summary</h2>
        <div className="balance-summary">
          <div className="balance-item">
            <span className="balance-label">Total Collection:</span>
            <span className="balance-value">₹{activity.total_collection.toFixed(2)}</span>
          </div>
          <div className="balance-item">
            <span className="balance-label">Total Expenses:</span>
            <span className="balance-value">₹{activity.total_expenses.toFixed(2)}</span>
          </div>
          <div className="balance-item">
            <span className="balance-label">Balance:</span>
            <span className={`balance-value ${activity.balance < 0 ? 'negative' : ''}`}>
              ₹{activity.balance.toFixed(2)}
            </span>
          </div>
          <div className="balance-item highlight">
            <span className="balance-label">Total Participants:</span>
            <span className="balance-value">{activity.total_participants}</span>
          </div>
          {activity.balance > 0 && (
            <div className="balance-item highlight">
              <span className="balance-label">Per Head Refund (Pro-Rata):</span>
              <span className="balance-value">₹{activity.per_head_refund.toFixed(2)}</span>
            </div>
          )}
        </div>
      </div>

      {activity.balance > 0 && participant_refunds.length > 0 && (
        <div className="card">
          <h2>Participant Refunds</h2>
          <p className="info-text">
            The remaining balance of ₹{activity.balance.toFixed(2)} will be divided equally
            among {activity.total_participants} participants.
          </p>
          <table className="table">
            <thead>
              <tr>
                <th>Resident Name</th>
                <th>Flat Number</th>
                <th>Amount Paid</th>
                <th>Refund Amount</th>
                <th>Net Amount</th>
              </tr>
            </thead>
            <tbody>
              {participant_refunds.map((refund) => (
                <tr key={refund.payment_id}>
                  <td>{refund.resident_name}</td>
                  <td>{refund.flat_number}</td>
                  <td>₹{refund.amount_paid.toFixed(2)}</td>
                  <td className="refund-amount">₹{refund.refund_amount.toFixed(2)}</td>
                  <td className="net-amount">
                    ₹{(refund.amount_paid - refund.refund_amount).toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ backgroundColor: '#f8f9fa' }}>
                <td colSpan="2" className="text-right"><strong>Total:</strong></td>
                <td><strong>₹{activity.total_collection.toFixed(2)}</strong></td>
                <td><strong>₹{activity.balance.toFixed(2)}</strong></td>
                <td><strong>₹{activity.total_expenses.toFixed(2)}</strong></td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {activity.balance < 0 && (
        <div className="card">
          <div className="alert alert-error">
            <h3>Deficit Alert</h3>
            <p>
              The total expenses (₹{activity.total_expenses.toFixed(2)}) exceed the total
              collection (₹{activity.total_collection.toFixed(2)}) by ₹
              {Math.abs(activity.balance).toFixed(2)}.
            </p>
            <p>You may need to collect additional funds from participants.</p>
          </div>
        </div>
      )}

      {activity.balance === 0 && (
        <div className="card">
          <div className="alert alert-info">
            <h3>Perfect Balance</h3>
            <p>
              Total collection matches total expenses exactly. No refunds or additional
              collections needed.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default BalanceCalculation;

