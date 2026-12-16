import { Component } from "react";

/** Catches WebGL / 3D load errors and shows a calm fallback instead. */
export default class SceneBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err) {
    console.warn("[hero 3D] falling back:", err?.message || err);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
