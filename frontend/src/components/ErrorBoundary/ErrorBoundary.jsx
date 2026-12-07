import { Component } from 'react';
import ErrorPage from '../../pages/ErrorPage/ErrorPage.jsx';

export default class ErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('Error no controlado en la interfaz de Verdia:', error, info);
  }

  render() {
    if (this.state.hasError) return <ErrorPage status={500} onRetry={() => this.setState({ hasError: false })} />;
    return this.props.children;
  }
}
