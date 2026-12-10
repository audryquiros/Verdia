import { useRoutes } from 'react-router-dom';
import Landing from '../pages/Landing/Landing.jsx';
import Login from '../pages/Login/Login.jsx';
import PasswordRecovery from '../pages/PasswordRecovery/PasswordRecovery.jsx';
import Register from '../pages/Register/Register.jsx';
import AuthCallback from '../pages/AuthCallback/AuthCallback.jsx';
import SocialSignup from '../pages/SocialSignup/SocialSignup.jsx';
import AdminInvitationAccept from '../pages/AdminInvitationAccept/AdminInvitationAccept.jsx';
import PrivacyNotice from '../pages/PrivacyNotice/PrivacyNotice.jsx';
import ErrorPage from '../pages/ErrorPage/ErrorPage.jsx';
import { privateRoutes } from './privateRoutes.jsx';

const routes = [
  { path: '/', element: <Landing /> },
  { path: '/login', element: <Login /> },
  { path: '/recuperar', element: <PasswordRecovery mode="request" /> },
  { path: '/restablecer', element: <PasswordRecovery mode="reset" /> },
  { path: '/registro', element: <Register /> },
  { path: '/privacidad', element: <PrivacyNotice /> },
  { path: '/auth/callback', element: <AuthCallback /> },
  { path: '/auth/registro-social', element: <SocialSignup /> },
  { path: '/admin/invitacion/:token', element: <AdminInvitationAccept /> },
  { path: '/401', element: <ErrorPage status={401} /> },
  { path: '/403', element: <ErrorPage status={403} /> },
  { path: '/404', element: <ErrorPage status={404} /> },
  { path: '/500', element: <ErrorPage status={500} /> },
  ...privateRoutes,
  { path: '*', element: <ErrorPage status={404} /> },
];

export default function AppRoutes() {
  return useRoutes(routes);
}
