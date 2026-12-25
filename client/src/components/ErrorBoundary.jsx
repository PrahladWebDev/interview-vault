import { Component } from 'react';

export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) { return { error }; }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="sheet m-4 p-6">
        <h1 className="mb-2 text-2xl">This page stopped working</h1>
        <p className="mb-4 text-soft">Your saved questions are safe. Reload the page to go on.</p>
        <button className="btn btn-pen" onClick={() => window.location.reload()}>Reload</button>
      </div>
    );
  }
}
