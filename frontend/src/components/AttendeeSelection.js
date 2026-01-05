import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { getActivity } from '../services/api';
import { useAuth } from '../context/AuthContext';
import './AttendeeSelection.css';

function AttendeeSelection() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const [activity, setActivity] = useState(null);
  const [attendeeCount, setAttendeeCount] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchActivity();
  }, [id]);

  const fetchActivity = async () => {
    try {
      setLoading(true);
      const response = await getActivity(id);
      setActivity(response.data);
      setError(null);
    } catch (err) {
      setError('Failed to load activity');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (activity && attendeeCount > 0) {
      navigate(`/activity/${id}/payment?attendees=${attendeeCount}`);
    }
  };

  if (loading) {
    return (
      <div className="attendee-page">
        <div className="page-title">
          <h1>Loading...</h1>
        </div>
      </div>
    );
  }

  if (error || !activity) {
    return (
      <div className="attendee-page">
        <div className="page-title">
          <h1>Activity Not Found</h1>
          <p>{error}</p>
          <Link to="/" className="btn btn-primary">Back to Activities</Link>
        </div>
      </div>
    );
  }

  const totalAmount = attendeeCount * activity.per_head_cost;

  return (
    <div className="attendee-page">
      <div className="page-title">
        <h1>Attend Event</h1>
        <p className="page-subtitle">Select number of attendees for this celebration</p>
      </div>

      <div className="attendee-container">
        <div className="activity-summary card">
          <div className="activity-icon">🎉</div>
          <h2>{activity.name}</h2>
          {activity.description && (
            <p className="activity-desc">{activity.description}</p>
          )}
          <div className="activity-cost">
            <span className="cost-label">Per Head Cost</span>
            <span className="cost-value">₹{activity.per_head_cost}</span>
          </div>
        </div>

        {isAuthenticated ? (
          <div className="attendee-form card">
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label htmlFor="attendee-count">Number of People Attending</label>
                <div className="attendee-counter">
                  <button 
                    type="button" 
                    className="counter-btn"
                    onClick={() => setAttendeeCount(Math.max(1, attendeeCount - 1))}
                    disabled={attendeeCount <= 1}
                  >
                    −
                  </button>
                  <input
                    type="number"
                    id="attendee-count"
                    value={attendeeCount}
                    onChange={(e) => setAttendeeCount(Math.max(1, parseInt(e.target.value) || 1))}
                    min="1"
                    max="50"
                    required
                  />
                  <button 
                    type="button" 
                    className="counter-btn"
                    onClick={() => setAttendeeCount(Math.min(50, attendeeCount + 1))}
                    disabled={attendeeCount >= 50}
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="payment-breakdown">
                <div className="breakdown-row">
                  <span>Per Head Cost</span>
                  <span>₹{activity.per_head_cost}</span>
                </div>
                <div className="breakdown-row">
                  <span>Number of People</span>
                  <span>× {attendeeCount}</span>
                </div>
                <div className="breakdown-row total">
                  <span>Total Amount</span>
                  <span>₹{totalAmount.toFixed(2)}</span>
                </div>
              </div>

              <div className="form-actions">
                <Link to="/" className="btn btn-secondary">Cancel</Link>
                <button type="submit" className="btn btn-primary btn-lg">
                  Proceed to Payment →
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="login-prompt card">
            <div className="prompt-icon">🔐</div>
            <h3>Login Required</h3>
            <p>Please login to register for this event and make payment.</p>
            <Link to="/login" className="btn btn-primary">
              Login / Sign Up
            </Link>
            <p className="or-text">or</p>
            <Link to={`/activity/${id}`} className="btn btn-secondary">
              View Activity Details
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

export default AttendeeSelection;

