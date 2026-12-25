import { Component } from "react";
import type { ReactNode } from "react";

interface Props {
  children: ReactNode;
}

/** The controls are extras: if their chunk fails to load (or they break), the map stays. */
export class Optional extends Component<Props, { failed: boolean }> {
  constructor(props: Props) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}
