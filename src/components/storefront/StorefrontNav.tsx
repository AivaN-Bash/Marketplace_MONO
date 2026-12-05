import { ArrowRight, ChevronDown, Menu, Search, ShoppingBag, UserRound, X } from 'lucide-react'
import type { Customer } from '../../types'

type StorefrontNavProps = {
  isShopPage: boolean
  query: string
  onQueryChange: (value: string) => void
  admin: boolean
  customer: Customer | null
  cartCount: number
  desktopShopOpen: boolean
  mobileNavOpen: boolean
  onToggleDesktopShop: () => void
  onCloseDesktopShop: () => void
  onToggleMobileNav: () => void
  onOpenCart: () => void
  onNavigate: (path: string) => void
}

export default function StorefrontNav({
  isShopPage,
  query,
  onQueryChange,
  admin,
  customer,
  cartCount,
  desktopShopOpen,
  mobileNavOpen,
  onToggleDesktopShop,
  onCloseDesktopShop,
  onToggleMobileNav,
  onOpenCart,
  onNavigate,
}: StorefrontNavProps) {
  return (
    <nav className="pill-nav" aria-label="Primary">
      <button className="brand" onClick={() => onNavigate('/')}>
        <span className="brand-mark">M</span>
        <span>MONO/VAULT</span>
      </button>

      <div
        className="nav-shop-group"
        onBlur={(event) => {
          if (
            !(event.relatedTarget instanceof Node) ||
            !event.currentTarget.contains(event.relatedTarget)
          ) {
            onCloseDesktopShop()
          }
        }}
      >
        <button
          className="nav-category"
          aria-expanded={desktopShopOpen}
          aria-controls="desktop-shop-menu"
          onClick={onToggleDesktopShop}
        >
          {isShopPage ? 'Home' : 'Shop'}
          <ChevronDown size={14} className={desktopShopOpen ? 'rotated' : ''} />
        </button>
        <div className="desktop-shop-menu" id="desktop-shop-menu" hidden={!desktopShopOpen}>
          <button aria-current={!isShopPage ? 'page' : undefined} onClick={() => onNavigate('/')}>
            Home <ArrowRight size={15} />
          </button>
          <button
            aria-current={isShopPage ? 'page' : undefined}
            onClick={() => onNavigate('/shop')}
          >
            Shop <ArrowRight size={15} />
          </button>
        </div>
      </div>

      <label className="nav-search">
        <Search size={15} />
        <input
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Search items"
          aria-label="Search items"
        />
      </label>

      <button className="admin-trigger" onClick={() => onNavigate('/admin')}>
        {admin ? 'Dashboard' : 'Admin'}
      </button>
      <button className="account-trigger" onClick={() => onNavigate('/account')}>
        <UserRound size={15} />
        {customer ? 'Account' : 'Sign in'}
      </button>
      <button
        className="mobile-nav-toggle"
        aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={mobileNavOpen}
        aria-controls="mobile-nav-menu"
        onClick={onToggleMobileNav}
      >
        {mobileNavOpen ? <X size={18} /> : <Menu size={18} />}
      </button>
      <button className="cart-trigger" aria-label="Open cart" onClick={onOpenCart}>
        <ShoppingBag size={16} />
        <span>{cartCount}</span>
      </button>

      <div className="mobile-nav-menu" id="mobile-nav-menu" hidden={!mobileNavOpen}>
        <button onClick={() => onNavigate(isShopPage ? '/' : '/shop')}>
          {isShopPage ? 'Home' : 'Shop'} <ArrowRight size={16} />
        </button>
        <button onClick={() => onNavigate('/account')}>
          {customer ? 'My account' : 'Customer sign in'} <ArrowRight size={16} />
        </button>
        <button onClick={() => onNavigate('/admin')}>
          {admin ? 'Dashboard' : 'Admin'} <ArrowRight size={16} />
        </button>
      </div>
    </nav>
  )
}
