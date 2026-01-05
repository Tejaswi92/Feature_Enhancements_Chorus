import React from 'react';
import { useAuth } from '../context/AuthContext';
import { updatePersona } from '../services/api';
import './PersonaToggle.css';

function PersonaToggle() {
  const { user, refreshUser } = useAuth();
  const [loading, setLoading] = React.useState(false);

  const handleToggle = async (newPersona) => {
    if (newPersona === user.persona || loading) return;
    
    setLoading(true);
    try {
      await updatePersona(newPersona);
      if (refreshUser) await refreshUser();
    } catch (error) {
      console.error('Failed to update persona:', error);
      alert('Failed to update persona. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (!user) return null;

  return (
    <div className="persona-toggle">
      <div className="toggle-label">Mode:</div>
      <div className="toggle-buttons">
        <button
          className={`toggle-btn ${user.persona === 'user' ? 'active' : ''}`}
          onClick={() => handleToggle('user')}
          disabled={loading}
        >
          👤 User
        </button>
        <button
          className={`toggle-btn ${user.persona === 'organizer' ? 'active' : ''}`}
          onClick={() => handleToggle('organizer')}
          disabled={loading}
        >
          🎯 Organizer
        </button>
      </div>
    </div>
  );
}

export default PersonaToggle;




