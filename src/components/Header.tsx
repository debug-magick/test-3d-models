import logoUrl from '../assets/packeze-favicon.webp'
import { Icon } from './Icon'

export function Header() {
  return (
    <header className="app-header">
      <a className="brand" href="https://packeze.com" target="_blank" rel="noreferrer">
        <img src={logoUrl} alt="" />
        <span>
          packeze<span className="brand-dot">.</span>
        </span>
      </a>
      <span className="header-divider" />
      <span className="header-label">3D product studio</span>
      <a className="catalog-link" href="https://packeze.com/custom-tents" target="_blank" rel="noreferrer">
        Explore products <Icon name="arrow" size={16} />
      </a>
    </header>
  )
}
