import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { getActivity, createExpense, getActivityExpenses, deleteExpense, updateExpense, uploadExpenseImage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import './ExpenseTracking.css';

function ExpenseTracking() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [activity, setActivity] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [formData, setFormData] = useState({
    description: '',
    amount: '',
    category: '',
  });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  
  const isOrganizer = user?.persona === 'organizer';

  useEffect(() => {
    fetchData();
  }, [id]);

  const fetchData = async () => {
    try {
      const [activityRes, expensesRes] = await Promise.all([
        getActivity(id),
        getActivityExpenses(id),
      ]);
      setActivity(activityRes.data);
      setExpenses(expensesRes.data);
    } catch (err) {
      setError('Failed to load data');
      console.error(err);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      let imageUrl = editingExpense?.image_url || null;
      
      // Upload image if provided
      if (imageFile) {
        const uploadResponse = await uploadExpenseImage(imageFile);
        imageUrl = uploadResponse.data.image_url;
      }

      const expenseData = {
        ...formData,
        amount: parseFloat(formData.amount),
      };
      
      if (imageUrl) {
        expenseData.image_url = imageUrl;
      }

      if (editingExpense) {
        // Update existing expense
        await updateExpense(editingExpense.id, expenseData);
      } else {
        // Create new expense
        expenseData.activity_id = parseInt(id);
        await createExpense(expenseData);
      }
      
      setFormData({ description: '', amount: '', category: '' });
      setImageFile(null);
      setImagePreview(null);
      setEditingExpense(null);
      setShowForm(false);
      fetchData();
    } catch (err) {
      setError(editingExpense ? 'Failed to update expense. Please try again.' : 'Failed to create expense. Please try again.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (expense) => {
    setEditingExpense(expense);
    setFormData({
      description: expense.description,
      amount: expense.amount.toString(),
      category: expense.category || '',
    });
    setImageFile(null);
    setImagePreview(null);
    setShowForm(true);
  };

  const handleCancelEdit = () => {
    setEditingExpense(null);
    setFormData({ description: '', amount: '', category: '' });
    setImageFile(null);
    setImagePreview(null);
    setShowForm(false);
  };

  const handleDelete = async (expenseId) => {
    if (window.confirm('Are you sure you want to delete this expense?')) {
      try {
        await deleteExpense(expenseId);
        fetchData();
      } catch (err) {
        alert('Failed to delete expense');
        console.error(err);
      }
    }
  };

  if (!activity) {
    return (
      <div className="expense-page">
        <div className="page-title">
          <h1>💰 Expense Tracking</h1>
          <p className="page-subtitle">Loading...</p>
        </div>
      </div>
    );
  }

  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);

  return (
    <div className="expense-page">
      <div className="page-title">
        <h1>💰 Expense Tracking</h1>
        <p className="page-subtitle">{activity.name}</p>
      </div>

      <div className="breadcrumb">
        <Link to="/">Celebrations</Link>
        <span> / </span>
        <Link to={`/activity/${id}`}>{activity.name}</Link>
        <span> / </span>
        <span>Expenses</span>
      </div>

      <div className="expense-header">
        <div className="total-expenses">
          <span className="total-label">Total Expenses</span>
          <span className="total-value">₹{totalExpenses.toFixed(2)}</span>
        </div>
        {isOrganizer && (
          <button
            className="btn btn-primary"
            onClick={() => setShowForm(!showForm)}
          >
            {showForm ? '✕ Cancel' : '+ Add Expense'}
          </button>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {showForm && (
        <div className="card">
          <h2>{editingExpense ? 'Edit Expense' : 'Add New Expense'}</h2>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="description">Description *</label>
              <input
                type="text"
                id="description"
                name="description"
                value={formData.description}
                onChange={handleChange}
                required
                placeholder="e.g., Food and beverages"
              />
            </div>

            <div className="form-group">
              <label htmlFor="amount">Amount (₹) *</label>
              <input
                type="number"
                id="amount"
                name="amount"
                value={formData.amount}
                onChange={handleChange}
                required
                min="0"
                step="0.01"
                placeholder="1000.00"
              />
            </div>

            <div className="form-group">
              <label htmlFor="category">Category</label>
              <select
                id="category"
                name="category"
                value={formData.category}
                onChange={handleChange}
              >
                <option value="">Select category</option>
                <option value="food">Food</option>
                <option value="transport">Transport</option>
                <option value="venue">Venue</option>
                <option value="equipment">Equipment</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="bill-image">Upload Bill Image (Optional)</label>
              <input
                type="file"
                id="bill-image"
                accept="image/*"
                onChange={handleImageChange}
                className="file-input"
              />
              {imagePreview && (
                <div className="image-preview">
                  <img src={imagePreview} alt="Bill preview" />
                  <button
                    type="button"
                    onClick={() => {
                      setImageFile(null);
                      setImagePreview(null);
                    }}
                    className="btn-remove-image"
                  >
                    ✕ Remove
                  </button>
                </div>
              )}
            </div>

            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? (editingExpense ? 'Updating...' : 'Adding...') : (editingExpense ? 'Update Expense' : 'Add Expense')}
              </button>
              <button type="button" className="btn btn-secondary" onClick={handleCancelEdit}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="section-header">
          <h2>Expenses</h2>
          <div className="stat-value">Total: ₹{totalExpenses.toFixed(2)}</div>
        </div>

        {expenses.length === 0 ? (
          <div className="empty-expenses">
            <div className="icon">📋</div>
            <p>No expenses added yet</p>
          </div>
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
                {isOrganizer && (
                  <div className="expense-actions">
                    <button
                      className="btn-edit-expense"
                      onClick={() => handleEdit(expense)}
                      title="Edit expense"
                    >
                      ✏️
                    </button>
                    <button
                      className="btn-delete-expense"
                      onClick={() => handleDelete(expense.id)}
                      title="Delete expense"
                    >
                      ✕
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="form-actions">
        <button
          className="btn btn-secondary"
          onClick={() => navigate(`/activity/${id}`)}
        >
          Back to Activity
        </button>
      </div>
    </div>
  );
}

export default ExpenseTracking;

