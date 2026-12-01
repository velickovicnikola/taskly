import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Routes, Route, Navigate } from 'react-router-dom';
import { api, getToken } from './api';
import { loadUser } from './store/authSlice';
import { checkReminders, checkDueNow } from './reminders';
import { setTheme } from './theme';
import ProtectedRoute from './components/ProtectedRoute';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Boards from './pages/Boards';
import Board from './pages/Board';
import Calendar from './pages/Calendar';
import Settings from './pages/Settings';

function App() {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.auth.user);

  useEffect(() => {
    if (getToken()) dispatch(loadUser());
  }, [dispatch]);

  // Each account has its own theme: when someone is logged in, load the one they used last
  useEffect(() => {
    if (!user) return;

    api('/themes/active')
      .then(({ theme, custom }) => {
        if (custom) {
          setTheme(theme, {
            id: custom.id,
            primary: custom.primary_color,
            secondary: custom.secondary_color,
            text: custom.text_color,
          });
        } else {
          setTheme(theme);
        }
      })
      .catch((err) => console.error('Theme load failed:', err.message));
  }, [user]);

  // Reminders: a summary after login, then a check every 30 seconds for tasks due right now
  useEffect(() => {
    if (!user) return;
    checkReminders();
    checkDueNow();
    const timer = setInterval(checkDueNow, 30 * 1000);
    return () => clearInterval(timer);
  }, [user]);

  return (
    <Routes>
      <Route path="/login" element={<Auth mode="login" />} />
      <Route path="/register" element={<Auth mode="register" />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/boards"
        element={
          <ProtectedRoute>
            <Boards />
          </ProtectedRoute>
        }
      />
      <Route
        path="/boards/:id"
        element={
          <ProtectedRoute>
            <Board />
          </ProtectedRoute>
        }
      />
      <Route
        path="/calendar"
        element={
          <ProtectedRoute>
            <Calendar />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <Settings />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;