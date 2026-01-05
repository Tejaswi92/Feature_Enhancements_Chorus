import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getActivities, deleteActivity } from '../services/api';
import { useAuth } from '../context/AuthContext';
import LandingPage from './LandingPage';
import './ActivityList.css';

function ActivityList() {
  const navigate = useNavigate();
  const { isAuthenticated, user, loading: authLoading } = useAuth();
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (isAuthenticated) {
      fetchActivities();
    } else {
      setLoading(false);
    }
  }, [isAuthenticated]);

  const fetchActivities = async () => {
    try {
      setLoading(true);
      const response = await getActivities();
      setActivities(response.data);
      setError(null);
    } catch (err) {
      setError('Failed to load activities');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id, e) => {
    e.stopPropagation();
    e.preventDefault();
    if (window.confirm('Are you sure you want to delete this activity?')) {
      try {
        await deleteActivity(id);
        fetchActivities();
      } catch (err) {
        alert('Failed to delete activity');
        console.error(err);
      }
    }
  };

  const handleCardClick = (activityId) => {
    navigate(`/activity/${activityId}/attend`);
  };

  // Show landing page for non-logged-in users
  if (!authLoading && !isAuthenticated) {
    return <LandingPage />;
  }

  if (authLoading || loading) {
    return (
      <div className="activity-list-page">
        <div className="page-title">
          <h1>🎉 Upcoming Celebrations</h1>
          <p className="page-subtitle">Join the festivities in your society</p>
        </div>
        <div className="loading-state">Loading activities...</div>
      </div>
    );
  }

  const isOrganizer = user?.persona === 'organizer';

  return (
    <div className="activity-list-page">
      <div className="page-title">
        <h1>🎉 Upcoming Celebrations</h1>
        <p className="page-subtitle">Join the festivities in your society</p>
        {isOrganizer && (
          <Link to="/create-activity" className="btn btn-primary btn-create">
            ➕ Create New Event
          </Link>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {activities.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">📅</div>
          <h3>No celebrations scheduled</h3>
          <p>Check back later for upcoming events</p>
        </div>
      ) : (
        <div className="activities-grid">
          {activities.map((activity) => (
            <div
              key={activity.id}
              className="activity-card"
              onClick={() => handleCardClick(activity.id)}
            >
              <div className="card-header">
                <div className="card-icon">🎊</div>
                <button
                  className="btn-delete"
                  onClick={(e) => handleDelete(activity.id, e)}
                  title="Delete activity"
                >
                  ✕
                </button>
              </div>
              
              <div className="card-body">
                <h2 className="activity-name">{activity.name}</h2>
                {activity.description && (
                  <p className="activity-description">{activity.description}</p>
                )}
                <div className="activity-cost">
                  <span className="cost-label">Per Head</span>
                  <span className="cost-value">₹{activity.per_head_cost}</span>
                </div>
              </div>

              <div className="card-footer">
                <div className="card-links">
                  <Link 
                    to={`/activity/${activity.id}/expenses`} 
                    className="card-link"
                    onClick={(e) => e.stopPropagation()}
                  >
                    💰 Expenses
                  </Link>
                  <Link 
                    to={`/activity/${activity.id}`} 
                    className="card-link"
                    onClick={(e) => e.stopPropagation()}
                  >
                    📊 Details
                  </Link>
                </div>
                <div className="card-date">
                  {new Date(activity.created_at).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric'
                  })}
                </div>
              </div>
              
              <div className="card-cta">
                <span className="cta-text">Click to Register →</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default ActivityList;
