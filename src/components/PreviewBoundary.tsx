import { Component, type ReactNode } from 'react'
import { Icon } from './Icon'

export class PreviewBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <div className="preview-error">
        <Icon name="studio" size={32} />
        <h2>The 3D preview couldn’t start.</h2>
        <p>Try reloading in a browser with WebGL enabled.</p>
        <button className="sel" onClick={() => window.location.reload()}>
          Reload preview
        </button>
      </div>
    ) : (
      this.props.children
    )
  }
}
