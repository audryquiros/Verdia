import { useRoutes } from 'react-router-dom';
import Landing from '../pages/Landing/Landing.jsx';
import Login from '../pages/Login/Login.jsx';
import Register from '../pages/Register/Register.jsx';
import ErrorPage from '../pages/ErrorPage/ErrorPage.jsx';
import { privateRoutes } from './privateRoutes.jsx';

const routes = [
  { path: '/', element: <Landing /> },
  { path: '/login', element: <Login /> },
  { path: '/registro', element: <Register /> },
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
