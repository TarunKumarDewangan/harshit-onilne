import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom'; // New Import
import 'bootstrap/dist/css/bootstrap.min.css'; // before App, so the app's own styles win
import App from './App';
import { AuthProvider } from './contexts/AuthContext';
import './theme.css'; // keep last

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {/* THE FIX IS HERE: BrowserRouter now wraps everything */}
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
