import { Component } from "react";

import { ErrorPage } from "./ErrorScreen.jsx";

// Shows the ASCII error screen instead of a blank page if rendering crashes.
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    console.error("Unexpected error", error, info.componentStack);
  }

  render() {
    return this.state.failed ? <ErrorPage code="!" /> : this.props.children;
  }
}
