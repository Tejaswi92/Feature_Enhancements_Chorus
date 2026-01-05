import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createActivity } from '../services/api';

function CreateActivity() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    per_head_cost: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await createActivity({
        ...formData,
        per_head_cost: parseFloat(formData.per_head_cost),
      });
      navigate(`/activity/${response.data.id}`);
    } catch (err) {
      setError('Failed to create activity. Please try again.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container">
      <h1>Create New Activity</h1>
      <div className="card">
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="name">Activity Name *</label>
            <input
              type="text"
              id="name"
              name="name"
              value={formData.name}
              onChange={handleChange}
              required
              placeholder="e.g., Society Picnic 2024"
            />
          </div>

          <div className="form-group">
            <label htmlFor="description">Description</label>
            <textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder="Describe the activity..."
            />
          </div>

          <div className="form-group">
            <label htmlFor="per_head_cost">Per Head Cost (₹) *</label>
            <input
              type="number"
              id="per_head_cost"
              name="per_head_cost"
              value={formData.per_head_cost}
              onChange={handleChange}
              required
              min="0"
              step="0.01"
              placeholder="500.00"
            />
          </div>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Creating...' : 'Create Activity'}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => navigate('/')}
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CreateActivity;

