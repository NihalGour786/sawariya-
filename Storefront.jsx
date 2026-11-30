import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowRight, Check, ChevronDown, Clock3, Heart, Leaf, MapPin, MessageCircle, Minus, Phone, Plus, Search, ShieldCheck, ShoppingBag, Sparkles, Truck, UserRound, X } from 'lucide-react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { categories, products as catalog } from './products'
import DeliveryTracking from './DeliveryTracking'
import AccountPage from './AccountPage'
import AdminPage from './AdminPage'
import ProductDetails from './ProductDetails'
import CartPage from './CartPage'
import './storefront.css'

const apiUrl = import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '/api' : 'http://localhost:5000/api')
const formatPrice = (price) => `₹${price.toLocaleString('en-IN')}`
const savedState = (key) => {
  try { return JSON.parse(localStorage.getItem(key) || '[]') } catch { return [] }
}

function restorePendingCart(user, intentRef, setCart, navigate) {
  const pending = intentRef.current
  if (!user || !pending) return
  intentRef.current = null
  setCart((current) => {
    const match = current.find((item) => item.id === pending.product.id && item.weight === pending.weight)
    return match
      ? current.map((item) => item.id === pending.product.id && item.weight === pending.weight ? { ...item, quantity: item.quantity + pending.quantity, price: pending.price, weight: pending.weight } : item)
      : [...current, { ...pending.product, quantity: pending.quantity, price: pending.price, weight: pending.weight }]
  })
  navigate('/cart', { replace: true })
}

const departments = [
  { path: '/mithai', label: 'Mithai', title: 'Mithai & Indian sweets', description: 'A selection of classic mithai for everyday treats and celebrations.', categories: ['Mithai'] },
  { path: '/namkeen', label: 'Namkeen', title: 'Namkeen & savoury snacks', description: 'A variety of savoury snacks for teatime, sharing and gifting.', categories: ['Namkeen'] },
  { path: '/gifts', label: 'Gift boxes', title: 'Sweet & savoury gift boxes', description: 'Gift-ready assortments of mithai and namkeen.', categories: ['Mithai', 'Namkeen'] },
]

function Storefront() {
  const location = useLocation()
  const navigate = useNavigate()
  const isHome = location.pathname === '/'
  const isShopPage = location.pathname === '/shop'
  const isStoryPage = location.pathname === '/story'
  const isContactPage = location.pathname === '/contact'
  const isCartPage = location.pathname === '/cart'
  const isFavoritesPage = location.pathname === '/favorites'
  const isTrackingPage = location.pathname === '/track'
  const isAccountPage = location.pathname === '/account'
  const isAdminPage = location.pathname === '/admin'
  const department = departments.find((item) => item.path === location.pathname)
  const [products, setProducts] = useState(import.meta.env.PROD ? [] : catalog)
  const productId = location.pathname.startsWith('/product/') ? location.pathname.slice('/product/'.length) : ''
  const selectedProduct = products.find((product) => product.id === productId)
  const isProductPage = Boolean(productId)
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('featured')
  const [minimumRating, setMinimumRating] = useState(false)
  const [visibleCount, setVisibleCount] = useState(24)
  const [cart, setCart] = useState(savedState('sawariya-cart'))
  const [favorites, setFavorites] = useState(savedState('sawariya-favorites'))
  const [savedForLater, setSavedForLater] = useState(savedState('sawariya-saved'))
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [customer, setCustomer] = useState({ name: '', phone: '', address: '', pincode: '', date: '', slot: 'Today 6 PM - 9 PM', instructions: '', addressPreset: '' })
  const [promoCode, setPromoCode] = useState('')
  const [appliedPromo, setAppliedPromo] = useState('')
  const [orderState, setOrderState] = useState({ status: 'idle', message: '', receipt: null })
  const [paymentReady, setPaymentReady] = useState(false)
  const [pricingReady, setPricingReady] = useState(false)
  const [storeConfig, setStoreConfig] = useState({ deliveryFee: 79, freeDeliveryThreshold: 200, packingFee: 10, gstRate: 5, minimumOrder: 0, promotion: null })
  const [paymentMethod, setPaymentMethod] = useState('online')
  const [accountUser, setAccountUser] = useState(null)
  const pendingCartIntent = useRef(null)

  useEffect(() => {
    fetch(`${apiUrl}/products`).then((response) => response.ok ? response.json() : null)
      .then((data) => { if (Array.isArray(data?.products)) setProducts(import.meta.env.PROD || data.products.length ? data.products : catalog) })
      .catch(() => {})
    fetch(`${apiUrl}/payments/config`).then((response) => response.ok ? response.json() : null)
      .then((data) => setPaymentReady(Boolean(data?.enabled)))
      .catch(() => setPaymentReady(false))
    fetch(`${apiUrl}/storefront/config`).then((response) => response.ok ? response.json() : null)
      .then((data) => {
        if (data?.pricingVersion === 2) {
          setStoreConfig((current) => ({ ...current, ...data }))
          setPricingReady(true)
        } else {
          setPricingReady(false)
        }
      })
      .catch(() => {})
    fetch(`${apiUrl}/auth/me`, { credentials: 'include' }).then((response) => response.ok ? response.json() : null)
      .then((data) => {
        if (data?.user) {
          setAccountUser(data.user)
          setCustomer((current) => ({ ...current, name: current.name || data.user.name, phone: current.phone || data.user.phone }))
          restorePendingCart(data.user, pendingCartIntent, setCart, navigate)
        }
      })
      .catch(() => {})
  }, [navigate])

  useEffect(() => {
    setCart((current) => current.flatMap((item) => {
      const product = products.find((entry) => entry.id === item.id && entry.name === item.name)
      if (!product) return []
      const weight = product.weights?.includes(item.weight) ? item.weight : product.weight
      return [{ ...product, quantity: item.quantity, weight, price: product.weightPrices?.[weight] ?? product.price }]
    }))
  }, [products])

  useEffect(() => localStorage.setItem('sawariya-cart', JSON.stringify(cart)), [cart])
  useEffect(() => localStorage.setItem('sawariya-favorites', JSON.stringify(favorites)), [favorites])
  useEffect(() => localStorage.setItem('sawariya-saved', JSON.stringify(savedForLater)), [savedForLater])
  const shownProducts = useMemo(() => {
    let result = products.filter((product) => {
      if (isFavoritesPage && !favorites.includes(product.id)) return false
      if (department && !department.categories.includes(product.category)) return false
      if (!department && !isFavoritesPage && selectedCategory !== 'All' && product.category !== selectedCategory) return false
      if (minimumRating && Number(product.rating) < 4.5) return false
      return true
    })
    if (search.trim()) {
      const query = search.trim().toLowerCase()
      result = result.filter((product) => (product.name + ' ' + product.category).toLowerCase().includes(query))
    }
    if (sort === 'price-low') result = [...result].sort((a, b) => a.price - b.price)
    if (sort === 'price-high') result = [...result].sort((a, b) => b.price - a.price)
    if (sort === 'rating') result = [...result].sort((a, b) => Number(b.rating) - Number(a.rating))
    return result
  }, [products, search, selectedCategory, sort, favorites, isFavoritesPage, department, minimumRating])

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return

    const revealTargets = document.querySelectorAll(
      'main > *, .department-card, .product-card, .promo-feature, .testimonial-card, .account-panel, .account-history, .admin-metrics > div, .admin-order, .admin-product-row, .admin-product-form',
    )
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed')
          observer.unobserve(entry.target)
        }
      })
    }, { threshold: 0.12, rootMargin: '0px 0px -24px 0px' })

    revealTargets.forEach((target) => {
      target.classList.add('scroll-reveal')
      observer.observe(target)
    })

    return () => observer.disconnect()
  }, [location.pathname, products.length, selectedCategory, search, sort, favorites, visibleCount])

  const cartCount = cart.reduce((total, item) => total + item.quantity, 0)
  const cartTotal = cart.reduce((total, item) => total + item.price * item.quantity, 0)
  const hasRatedProducts = products.some((product) => Number(product.reviews) > 0 && Number(product.rating) > 0)
  const cartRecommendations = products.filter((product) => !cart.some((item) => item.id === product.id)).slice(0, 4)
  const storeAddress = storeConfig.address || '12 Market Road, Jaipur, Rajasthan'
  const storePhone = storeConfig.phone || '+91 98765 43210'
  const storePhoneLink = `tel:${storePhone.replace(/[^+\d]/g, '')}`
  const storeHours = storeConfig.openingHours || 'Every day · 9 AM–10:30 PM'
  const whatsappDigits = String(storeConfig.whatsappNumber || storePhone).replace(/\D/g, '')
  const storeWhatsapp = whatsappDigits.length === 10 ? `91${whatsappDigits}` : whatsappDigits
  const whatsappLink = (message = 'Hi Sawariya Sweets & Namkeen, I want to place an order') => `https://wa.me/${storeWhatsapp}?text=${encodeURIComponent(message)}`
  const promoRates = storeConfig.promotion ? { [storeConfig.promotion.code]: storeConfig.promotion.percent } : {}
  const promotionDiscount = appliedPromo && storeConfig.promotion?.code === appliedPromo
    ? Math.min(Math.round(cartTotal * storeConfig.promotion.percent / 100), storeConfig.promotion.maxDiscount || Number.POSITIVE_INFINITY)
    : 0
  const subtotalAfterDiscount = Math.max(cartTotal - promotionDiscount, 0)
  const deliveryFee = cartTotal > 0 && cartTotal < storeConfig.freeDeliveryThreshold ? storeConfig.deliveryFee : 0
  const packingFee = cart.length ? storeConfig.packingFee : 0
  const gstAmount = Math.round((subtotalAfterDiscount + deliveryFee + packingFee) * storeConfig.gstRate / 100)
  const orderTotal = Math.max(subtotalAfterDiscount + deliveryFee + packingFee + gstAmount, 0)

  function addToCart(product, quantity = 1, overrides = {}) {
    const selectedPrice = overrides.price ?? product.price
    const selectedWeight = overrides.weight ?? product.weight
    if (!accountUser) {
      pendingCartIntent.current = { product, quantity, price: selectedPrice, weight: selectedWeight, returnTo: `${location.pathname}${location.search}` }
      setCheckoutOpen(false)
      navigate('/account', { state: { returnTo: `${location.pathname}${location.search}` } })
      return
    }
    setCart((current) => {
      const match = current.find((item) => item.id === product.id && item.weight === selectedWeight)
      return match
        ? current.map((item) => item.id === product.id && item.weight === selectedWeight ? { ...item, quantity: item.quantity + quantity, price: selectedPrice, weight: selectedWeight } : item)
        : [...current, { ...product, quantity, price: selectedPrice, weight: selectedWeight }]
    })
    navigate('/cart')
  }

  function changeQuantity(productId, weight, amount) {
    setCart((current) => current.map((item) => item.id === productId && item.weight === weight ? { ...item, quantity: item.quantity + amount } : item).filter((item) => item.quantity > 0))
  }

  function toggleFavorite(productId) {
    setFavorites((current) => current.includes(productId) ? current.filter((id) => id !== productId) : [...current, productId])
  }

  function saveLastOrder(items) {
    localStorage.setItem('sawariya-last-order', JSON.stringify(items))
  }

  function applyCouponCode() {
    const code = promoCode.trim().toUpperCase()
    if (!code) {
      setOrderState({ status: 'error', message: 'Enter a coupon code first.' })
      return
    }
    if (!promoRates[code]) {
      setOrderState({ status: 'error', message: storeConfig.promotion ? 'Coupon code is not valid for this order.' : 'There are no active coupon codes right now.' })
      return
    }
    setAppliedPromo(code)
    setOrderState({ status: 'idle', message: '' })
  }

  async function placeOrder(event) {
    event.preventDefault()
    setOrderState({ status: 'loading', message: '' })
    try {
      const items = cart.map((item) => ({ productId: item.id, quantity: item.quantity, weight: item.weight }))
      if (paymentMethod === 'cod') {
        const response = await fetch(`${apiUrl}/orders`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ customer, items, promoCode: appliedPromo }),
        })
        const data = await response.json()
        if (!response.ok) throw new Error(data.message || 'Order could not be placed.')
        if (data.receipt) localStorage.setItem('sawariya-last-receipt', JSON.stringify(data.receipt))
        setOrderState({ status: 'success', message: `Order ${data.orderNumber} received. Pay on delivery.`, receipt: data.receipt })
        saveLastOrder(cart)
        setCart([])
        return
      }
      if (!paymentReady) throw new Error('Online payment is not configured yet. Please try again later.')
      const orderResponse = await fetch(`${apiUrl}/payments/create-order`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customer, items, promoCode: appliedPromo }),
      })
      const paymentOrder = await orderResponse.json()
      if (!orderResponse.ok) throw new Error(paymentOrder.message || 'Online payment could not start.')

      if (!window.Razorpay) {
        const loaded = await new Promise((resolve) => {
          const script = document.createElement('script')
          script.src = 'https://checkout.razorpay.com/v1/checkout.js'
          script.onload = () => resolve(true)
          script.onerror = () => resolve(false)
          document.body.appendChild(script)
        })
        if (!loaded) throw new Error('Payment checkout could not load. Please try again.')
      }

      let verificationStarted = false
      const checkout = new window.Razorpay({
        key: paymentOrder.keyId,
        amount: paymentOrder.amount,
        currency: paymentOrder.currency,
        name: 'Sawariya Sweets & Namkeen',
        description: 'Order payment',
        order_id: paymentOrder.orderId,
        prefill: { name: accountUser?.name || customer.name, contact: accountUser?.phone || customer.phone },
        handler: async (paymentResult) => {
          verificationStarted = true
          setOrderState({ status: 'loading', message: 'Payment received. Confirming your order…' })
          try {
            const verificationResponse = await fetch(`${apiUrl}/payments/verify`, {
              method: 'POST',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(paymentResult),
              signal: AbortSignal.timeout(15000),
            })
            const verifiedOrder = await verificationResponse.json()
            if (!verificationResponse.ok) throw new Error(verifiedOrder.message || 'Payment verification failed.')
            if (verifiedOrder.receipt) localStorage.setItem('sawariya-last-receipt', JSON.stringify(verifiedOrder.receipt))
            setOrderState({ status: 'success', message: verifiedOrder.paymentStatus === 'Paid' ? `Payment received. Order ${verifiedOrder.orderNumber} is confirmed.` : `Payment is authorized. Order ${verifiedOrder.orderNumber} will confirm after capture.`, receipt: verifiedOrder.receipt })
            saveLastOrder(cart)
            setCart([])
          } catch (error) {
            setOrderState({ status: 'error', message: `Payment was submitted, but confirmation is taking longer than expected. Please check Track order before retrying or choosing COD. Razorpay order: ${paymentOrder.orderId}` })
          }
        },
        modal: {
          ondismiss: () => {
            if (!verificationStarted) setOrderState({ status: 'idle', message: '' })
          },
        },
      })
      checkout.on('payment.failed', (failure) => {
        verificationStarted = true
        setOrderState({ status: 'error', message: failure.error?.description || 'Payment was not completed. You can retry online or choose COD.' })
      })
      setOrderState({ status: 'idle', message: '' })
      checkout.open()
    } catch (error) {
      setOrderState({ status: 'error', message: error.message || 'Server se connect nahi ho paya. Please try again.' })
    }
  }

  return (
    <>
      <div className="announcement"><Sparkles size={14} /> Mithai & namkeen, made with pyaar <span>•</span> Sweet moments, savoury bites <ArrowRight size={14} /></div>
      <header className="site-header">
        <Link className="brand" to="/" aria-label="Sawariya Sweets and Namkeen home"><span className="brand-mark">S</span><span className="brand-type"><strong>SAWARIYA</strong><small>SWEETS · NAMKEEN</small></span></Link>
        <nav className="main-nav" aria-label="Main navigation"><NavLink to="/shop" className={({ isActive }) => `nav-order-link${isActive ? ' active' : ''}`}>Shop online</NavLink><a href="/#shop">Sweets & namkeen</a><a href="/#offers">Offers</a><NavLink to="/contact">Contact</NavLink></nav>
        <div className="header-actions">
          <label className="header-search"><Search size={17} /><input value={search} onFocus={() => document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' })} onChange={(event) => { setSearch(event.target.value); setVisibleCount(24) }} placeholder="Search mithai, namkeen..." aria-label="Search products" /><kbd>⌘ K</kbd></label>
          <NavLink className={isFavoritesPage ? 'icon-button favorite-link liked' : 'icon-button favorite-link'} to="/favorites" aria-label="Show saved favourites"><Heart size={20} fill={isFavoritesPage ? 'currentColor' : 'none'} /><span className="favorite-count">{favorites.length || ''}</span></NavLink>
          <NavLink className="account-header-link" to="/account" aria-label={accountUser ? `Account for ${accountUser.name}` : 'Sign in or create an account'}><UserRound size={18} /><span>{accountUser?.name?.split(' ')[0] || 'Account'}</span></NavLink>
          {accountUser?.role === 'admin' && <NavLink className="account-header-link" to="/admin" aria-label="Open owner admin dashboard"><ShieldCheck size={18} /><span>Admin</span></NavLink>}
          <button className="bag-button" onClick={() => navigate('/cart')} aria-label={`Open bag, ${cartCount} items`}><ShoppingBag size={18} /><span>Bag</span><b>{cartCount}</b></button>
        </div>
      </header>
      <nav className="department-nav" aria-label="Shop by department">
        <NavLink to="/shop">Full menu</NavLink>
        {departments.map((item) => <NavLink key={item.path} to={item.path}>{item.label}</NavLink>)}
        <NavLink to="/track">Track order</NavLink>
      </nav>

      <main id="home">
        {isCartPage ? <CartPage cart={cart} cartCount={cartCount} products={products} changeQuantity={changeQuantity} setCart={setCart} savedForLater={savedForLater} setSavedForLater={setSavedForLater} promoCode={promoCode} setPromoCode={setPromoCode} appliedPromo={appliedPromo} setAppliedPromo={setAppliedPromo} promoRates={promoRates} subtotalAfterDiscount={subtotalAfterDiscount} deliveryFee={deliveryFee} packingFee={packingFee} gstAmount={gstAmount} orderTotal={orderTotal} storeConfig={storeConfig} pricingReady={pricingReady} onCheckout={() => { setCheckoutOpen(true); setOrderState({ status: 'idle', message: '' }) }} /> : isAccountPage ? <AccountPage key={accountUser?.id || 'guest'} account={accountUser} orderReceipt={orderState.receipt} onAccountChange={(user) => {
          setAccountUser(user)
          if (user) {
            setCustomer((current) => ({ ...current, name: user.name, phone: user.phone }))
            restorePendingCart(user, pendingCartIntent, setCart, navigate)
          }
        }} /> : isAdminPage ? <AdminPage account={accountUser} /> : isTrackingPage ? <DeliveryTracking /> : isProductPage ? selectedProduct ? <ProductDetails key={selectedProduct.id} product={selectedProduct} products={products} onAdd={addToCart} isFavorite={favorites.includes(selectedProduct.id)} onFavorite={toggleFavorite} /> : <section className="empty-results"><h1>Product not found</h1><p>This item may no longer be available in the catalog.</p><Link className="button button-dark" to="/">Back to shop <ArrowRight size={16} /></Link></section>  : isContactPage ? <section className="contact-page"><div className="contact-hero"><p className="eyebrow">WE’RE HERE FOR YOU</p><h1>Let’s talk<br /><em>sweet & savoury.</em></h1><p>Questions about mithai, namkeen or a celebration? Send us a note and our shop team will get back to you.</p><a className="button button-dark" href={whatsappLink()} target="_blank" rel="noreferrer"><MessageCircle size={16} /> Chat on WhatsApp</a></div><div className="contact-layout"><div className="contact-info-grid"><a className="contact-info-card" href={storePhoneLink}><span><Phone size={18} /></span><small>CALL THE SHOP</small><strong>{storePhone}</strong><em>Tap to call <ArrowRight size={13} /></em></a><a className="contact-info-card" href={whatsappLink()} target="_blank" rel="noreferrer"><span><MessageCircle size={18} /></span><small>WHATSAPP SUPPORT</small><strong>Chat with our team</strong><em>Usually quickest <ArrowRight size={13} /></em></a><div className="contact-info-card"><span><MapPin size={18} /></span><small>VISIT US</small><strong>{storeAddress}</strong><em>Rajasthan, India</em></div><div className="contact-info-card"><span><Clock3 size={18} /></span><small>STORE HOURS</small><strong>{storeHours}</strong><em>We’re ready when you are</em></div></div><form className="contact-form" onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); const message = 'Hi Sawariya Sweets & Namkeen!\nName: ' + data.get('name') + '\nPhone: ' + data.get('phone') + '\nTopic: ' + data.get('topic') + '\nMessage: ' + data.get('message'); window.open(whatsappLink(message), '_blank', 'noopener,noreferrer'); }}><p className="eyebrow">SEND A MESSAGE</p><h2>How can we <em>help?</em></h2><div className="contact-form-row"><label>Your name<input name="name" required maxLength="80" placeholder="Name" /></label><label>Phone number<input name="phone" required inputMode="tel" maxLength="18" placeholder="+91" /></label></div><label>What’s this about?<select name="topic"><option>Order support</option><option>Mithai & namkeen question</option><option>Bulk & celebration orders</option><option>Feedback</option><option>Something else</option></select></label><label>Your message<textarea name="message" required minLength="5" maxLength="600" rows="4" placeholder="Tell us how we can help…" /></label><button className="button button-dark">Continue on WhatsApp <ArrowRight size={16} /></button><small className="contact-privacy">Your message opens in WhatsApp so our team can reply directly.</small></form></div></section> : isHome ? <section className="hero-shell">
          <div className="hero-copy">
            <p className="eyebrow"><span></span> SAWARIYA SWEETS & NAMKEEN · MADE FOR YOU</p>
            <h1>Sweet moments,<br /><em>savoury bites.</em></h1>
            <p className="hero-description">Explore classic mithai, crunchy namkeen and gift boxes for every kind of celebration.</p>
            <div className="hero-buttons"><a className="button button-dark" href="#shop">Shop sweets & namkeen <ArrowRight size={17} /></a><a className="text-link" href="#story">Our story <ArrowDown size={15} /></a></div>
            <div className="hero-proof"><span className="note-icon"><ShoppingBag size={16} /></span><div><strong>{products.length}+ treats to discover</strong><small>Mithai and savoury namkeen for sharing.</small></div></div>
            <div className="hero-quick-facts"><span><Sparkles size={14} /> Mithai favourites</span><span><Leaf size={14} /> Savoury namkeen</span><span><Truck size={14} /> Delivery options</span></div>
             <div className="delivery-offer"><Truck size={17} /><span><strong>{storeConfig.freeDeliveryThreshold > 0 ? `Free delivery on orders above ${formatPrice(storeConfig.freeDeliveryThreshold - 1)}` : 'Free delivery on all orders'}</strong><small>{storeConfig.deliveryFee > 0 ? `${formatPrice(storeConfig.deliveryFee)} delivery charge below ${formatPrice(storeConfig.freeDeliveryThreshold)}` : 'Delivery currently free'}</small></span><span className="delivery-offer-tag">GOOD TO KNOW</span></div>
          </div>
          <div className="hero-art" role="img" aria-label="A festive assortment of mithai and namkeen">
            <div className="hero-photo"></div><div className="hero-stamp"><span>A LITTLE</span><strong>with<br />pyaar</strong><span>FOR YOU</span></div>
            <div className="hero-note"><span className="note-icon"><Leaf size={17} /></span><span><strong>Sweet & savoury</strong><small>Made for sharing</small></span></div>{products[0] && <Link className="hero-dish-card" to={`/product/${products[0]?.id || catalog[0]?.id}`}><img src={products[0]?.image || catalog[0]?.image} alt="" /><span><small>START WITH A FAVOURITE</small><strong>{products[0]?.name || catalog[0]?.name}</strong><em>{formatPrice(products[0]?.price || catalog[0]?.price)} <ArrowRight size={13} /></em></span></Link>}<span className="hero-sparkle sparkle-one">✳</span><span className="hero-sparkle sparkle-two">✳</span>
          </div>
          <div className="hero-index"><span>01</span><i></i><span>03</span></div>
        </section> : <section className={`department-hero ${department ? `department-hero-${department.path.slice(1)}` : isFavoritesPage ? 'department-hero-favorites' : isStoryPage ? 'department-hero-story' : 'department-hero-shop'}`}><p className="eyebrow">{isFavoritesPage ? 'SAVED FOR LATER' : isStoryPage ? 'OUR STORY' : 'SAWARIYA SWEETS & NAMKEEN'}</p><h1>{isFavoritesPage ? <>Your saved <em>favourites.</em></> : isStoryPage ? <>Sweetness made for <em>sharing.</em></> : isShopPage ? <>Mithai & namkeen, <em>one shop.</em></> : department?.title || 'Explore our collections'}</h1><p>{isFavoritesPage ? 'The treats you have saved for later.' : isStoryPage ? 'A little sweetness, a little spice, and something to share.' : isShopPage ? 'Browse mithai, namkeen and gift boxes from Sawariya.' : department?.description || 'Explore mithai and namkeen from Sawariya.'}</p><Link className="text-link" to={isFavoritesPage ? '/shop' : '/'}>{isFavoritesPage ? 'Explore the shop' : 'Shop collections'} <ArrowRight size={15} /></Link></section>}

        {isHome && <section className="department-section"><div className="section-heading"><div><p className="eyebrow">SOMETHING FOR EVERY OCCASION</p><h2>Sweet or <em>savoury?</em></h2></div><p className="catalog-count">{categories.length - 1} collections</p></div><div className="department-grid">{departments.filter((item) => item.path !== '/gifts').map((item) => { const product = products.find((entry) => item.categories.includes(entry.category)); return <Link className="department-card" to={item.path} key={item.path}><img src={product?.image} alt="" loading="lazy" /><span className="department-card-copy"><strong>{item.label}</strong><small>{item.title}</small></span><ArrowRight size={17} /></Link> })}</div></section>}

        {isHome && <section className="benefit-strip" aria-label="Our promises">
          <div><Truck /><span><strong>Delivery options</strong><small>Confirm for your location</small></span></div><div><ShieldCheck /><span><strong>Order with ease</strong><small>Send a request online</small></span></div><div><Clock3 /><span><strong>{products.length}+ choices</strong><small>Something for every craving</small></span></div><div><MapPin /><span><strong>Made for sharing</strong><small>Thoughtful gifting options</small></span></div>
        </section>}

        {isHome && products.length > 0 && <section className="home-merchandising" aria-label="Menu selections">
          <div className="home-merchandising-header"><div><p className="eyebrow">EXPLORE THE MENU</p><h2>Something for <em>every craving.</em></h2></div><Link className="text-link" to="/shop">Browse full menu <ArrowRight size={15} /></Link></div>
          <div className="promo-grid">
            <div className="promo-feature card-large">
              <div className="promo-copy"><p className="eyebrow">A PLACE TO START</p><h3>{products[0].name}</h3><p>Explore the sweets and namkeen collections.</p><Link className="button button-dark" to={`/product/${products[0].id}`}>View product <ArrowRight size={15} /></Link></div>
              <img src={products[0].image} alt={products[0].name} />
            </div>
            <div className="promo-feature card-small">
              <p className="eyebrow">SHOP PICKS</p>
              <ul>{products.slice(0, 4).map((product) => <li key={product.id}><span><strong>{product.name}</strong><small>{product.category}</small></span><b>{formatPrice(product.price)}</b></li>)}</ul>
            </div>
            <div className="promo-feature card-small accent-card">
              <p className="eyebrow">GIFT BOXES</p>
              <h3>Share a sweet and savoury assortment.</h3>
              <Link className="text-link" to="/gifts">Explore gift boxes <ArrowRight size={15} /></Link>
            </div>
          </div>
        </section>}

        {isHome && products.length > 0 && storeConfig.promotion && <section className="offer-banner" aria-label="Current offer">
          <div className="offer-banner-copy"><p className="eyebrow">CURRENT OFFER</p><h2>Save <em>{storeConfig.promotion.percent}%</em> on your order.</h2><p>Enter {storeConfig.promotion.code} at checkout{storeConfig.promotion.maxDiscount ? ` · up to ${formatPrice(storeConfig.promotion.maxDiscount)} off` : ''}.</p></div>
          <div className="offer-pills"><span>{storeConfig.promotion.code}</span></div>
        </section>}

        {isHome && <section className="testimonial-section" aria-label="Ways to order">
          <div className="section-heading"><div><p className="eyebrow">MADE TO BE EASY</p><h2>Sweet & savoury, <em>simple to share.</em></h2></div><Link className="text-link" to="/shop">Explore the menu <ArrowRight size={15} /></Link></div>
          <div className="testimonial-grid">
            <article className="testimonial-card"><div className="stars">01</div><p>Browse mithai and namkeen collections to find a favourite.</p><strong>Find a favourite</strong></article>
            <article className="testimonial-card"><div className="stars">02</div><p>Save your favourite treats and keep delivery addresses ready for checkout.</p><strong>Make it yours</strong></article>
            <article className="testimonial-card"><div className="stars">03</div><p>Follow order updates from your account after placing an order.</p><strong>Stay in the loop</strong></article>
          </div>
        </section>}

        {isHome && <section className="visit-us-section">
          <div className="visit-us-card">
            <p className="eyebrow">VISIT US</p>
            <h2>Mithai and namkeen, <em>made for sharing.</em></h2>
            <div className="store-details">
              <div><strong>Address</strong><span>{storeAddress}</span></div>
              <div><strong>Hours</strong><span>{storeHours}</span></div>
              <div><strong>Contact</strong><span>{storePhone}</span></div>
            </div>
            <div className="visit-actions"><a className="button button-dark" href={whatsappLink()} target="_blank" rel="noreferrer">WhatsApp order</a><button className="button button-light-inline" onClick={() => { const lastOrder = JSON.parse(localStorage.getItem('sawariya-last-order') || '[]'); if (lastOrder.length) { setCart(lastOrder); navigate('/cart') } else { navigate('/shop') } }}>Repeat previous order</button></div>
          </div>
        </section>}

        {!isProductPage && !isCartPage && !isAccountPage && !isAdminPage && !isTrackingPage && !isStoryPage && !isContactPage && <section className="shop-section" id="shop">
          <div className="section-heading"><div><p className="eyebrow">{isFavoritesPage ? 'YOUR SAVED FAVOURITES' : department ? 'FROM OUR SWEETS & NAMKEEN SHOP' : 'SWEET & SAVOURY · MADE FOR SHARING'}</p><h2>{isFavoritesPage ? <>Saved <em>treats.</em></> : department ? department.title : <>Find your <em>favourites.</em></>}</h2></div><p className="catalog-count"><strong>{shownProducts.length}</strong> items to discover</p></div>
          <div className="shop-controls">{(isHome || isShopPage) && <div className="category-list" role="tablist" aria-label="Filter by category">{categories.map((category) => <button key={category} role="tab" aria-selected={selectedCategory === category} className={selectedCategory === category ? 'category-chip active' : 'category-chip'} onClick={() => { setSelectedCategory(category); setVisibleCount(24); if (isShopPage && category !== 'All') navigate(departments.find((item) => item.categories.includes(category))?.path || '/shop') }}>{category === 'All' ? 'All collections' : category}</button>)}</div>}<div className="menu-toolbar">{hasRatedProducts && <button className={minimumRating ? 'rating-filter active' : 'rating-filter'} onClick={() => setMinimumRating((value) => !value)}>★ 4.5+</button>}<label className="sort-select">Sort by <select value={sort} onChange={(event) => setSort(event.target.value)}><option value="featured">Recommended</option>{hasRatedProducts && <option value="rating">Top rated</option>}<option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></select><ChevronDown size={14} /></label></div></div>
          {shownProducts.length ? <div className="product-grid">{shownProducts.slice(0, visibleCount).map((product, index) => <article className="product-card" key={product.id} style={{ '--card-index': index }}>
            <div className="product-image"><Link className="product-open-image" to={`/product/${product.id}`} aria-label={`View ${product.name} details`}><img src={product.image} alt={product.name} loading="lazy" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=720&q=82' }} /><span>View details <ArrowRight size={13} /></span></Link><span className="product-tag">{product.tag}</span><button className={favorites.includes(product.id) ? 'heart-button liked' : 'heart-button'} onClick={() => toggleFavorite(product.id)} aria-label={favorites.includes(product.id) ? `Remove ${product.name} from favourites` : `Add ${product.name} to favourites`}><Heart size={17} fill={favorites.includes(product.id) ? 'currentColor' : 'none'} /></button><button className="quick-add" onClick={() => addToCart(product)} aria-label={`Add ${product.name} to bag`}><Plus size={19} /></button></div>
            <div className="product-info"><div className="product-meta"><span>{product.category}</span><span className={product.veg ? 'menu-veg-indicator' : 'menu-nonveg-indicator'} aria-label={product.veg ? 'Vegetarian' : 'Non-vegetarian'}><i /> {product.veg ? 'Veg' : 'Non-veg'}</span>{Number(product.reviews) > 0 && <span className="menu-rating">★ {product.rating} · {product.reviews}</span>}</div><h3><Link to={`/product/${product.id}`}>{product.name}</Link></h3><div className="product-bottom"><span className="product-price">{formatPrice(product.price)} <small>/ {product.weight}</small></span><button className="add-text" onClick={() => addToCart(product)}>Add <Plus size={14} /></button></div></div>
          </article>)}</div> : <div className="empty-results"><Search size={24} /><h3>{isFavoritesPage ? 'No saved treats yet.' : 'No sweets or namkeen found for this search.'}</h3><p>{isFavoritesPage ? 'Tap the heart on any product to save it here.' : 'Try another product name or choose a different collection.'}</p><button className="button button-dark" onClick={() => { setSearch(''); setSelectedCategory('All'); setVisibleCount(24); navigate('/') }}>Show everything</button></div>}
          {shownProducts.length > visibleCount && <button className="load-more" onClick={() => setVisibleCount((count) => count + 24)}>Show more ({shownProducts.length - visibleCount} left) <ArrowDown size={16} /></button>}
        </section>}

        {isHome && <section className="story-section" id="story"><div className="story-art"><img src="/products/mithai-assorted.jpg" alt="A selection of sweets" loading="lazy" /><span className="story-seal">MADE FOR<br /><strong>SHARING</strong></span></div><div className="story-copy"><p className="eyebrow">SWEET & SAVOURY, MADE FOR SHARING</p><h2>A box full of<br /><em>good things.</em></h2><p>From classic mithai to savoury namkeen, our collections offer treats for sharing, gifting and everyday moments. Save your favourites and order online.</p><Link className="text-link" to="/shop">Order your favourites <ArrowRight size={16} /></Link><div className="story-stats"><div><strong>{categories.length - 1}</strong><small>categories to explore</small></div><div><strong>{products.length}</strong><small>items in this starter catalog</small></div></div></div></section>}

        {isHome && <section className="gifting-banner" id="gifting"><div className="gift-copy"><p className="eyebrow">THE ART OF SHOWING UP</p><h2>Make their day<br />a little <em>sweeter.</em></h2><p>Thoughtful mithai boxes for the moments that deserve a little extra.</p><Link className="button button-light" to="/gifts">Explore gift boxes <ArrowRight size={16} /></Link></div><div className="gift-image" role="img" aria-label="A beautifully wrapped festive gift box"><span className="gift-label">A box full<br />of <em>happiness</em></span></div><Sparkles className="gift-sparkle" size={32} /></section>}
      </main>

      <footer id="footer"><div className="footer-main"><Link className="brand footer-brand" to="/"><span className="brand-mark">S</span><span className="brand-type"><strong>SAWARIYA</strong><small>SWEETS · NAMKEEN</small></span></Link><p>Made with pyaar, shared with everyone.</p><div className="footer-links"><a href="/#shop">Shop all</a><a href="/#story">Our story</a><a href="/#gifting">Gift boxes</a><Link to="/contact">Contact</Link><a href="https://www.instagram.com/shreesawariyasweets" target="_blank" rel="noreferrer">Instagram <ArrowRight size={13} /></a></div></div><div className="footer-bottom"><span>© 2026 Shree Sawariya Sweets</span><span>Starter catalog uses sample products, prices & imagery</span><span>Delivery details confirmed when ordering</span></div></footer>

      {checkoutOpen && (
        <div className="modal-backdrop" onClick={() => setCheckoutOpen(false)}>
          <section className="checkout-modal" onClick={(event) => event.stopPropagation()} aria-label="Checkout">
            <div className="drawer-heading">
              <div><p className="eyebrow">ALMOST THERE</p><h2>Delivery details</h2></div>
              <button className="icon-button" onClick={() => setCheckoutOpen(false)} aria-label="Close checkout"><X /></button>
            </div>
            {orderState.status === 'success' ? <div className="order-success"><section className="order-receipt" id="order-receipt"><div className="receipt-brand"><span className="brand-mark">S</span><div><strong>SAWARIYA SWEETS & NAMKEEN</strong><small>ORDER RECEIPT</small></div></div><div className="receipt-number"><span>Order number</span><strong>{orderState.receipt?.orderNumber || orderState.message}</strong><small>{orderState.receipt?.createdAt ? new Date(orderState.receipt.createdAt).toLocaleString() : ''}</small></div><div className="receipt-customer"><strong>{orderState.receipt?.customer?.name || customer.name}</strong><span>{orderState.receipt?.customer?.phone || customer.phone}</span><span>{orderState.receipt?.customer?.address || customer.address}</span>{orderState.receipt?.pincode && <span>PIN {orderState.receipt.pincode}</span>}</div><div className="receipt-lines">{(orderState.receipt?.items || []).map((item, index) => <div className="receipt-line" key={item.productId + '-' + index}><span><strong>{item.quantity} × {item.name}</strong><small>{item.weight}</small></span><b>{formatPrice(item.price * item.quantity)}</b></div>)}</div><div className="receipt-totals"><p><span>Subtotal</span><strong>{formatPrice(orderState.receipt?.subtotal || 0)}</strong></p>{orderState.receipt?.discountAmount > 0 && <p><span>Coupon {orderState.receipt.promoCode}</span><strong>−{formatPrice(orderState.receipt.discountAmount)}</strong></p>}<p><span>Delivery</span><strong>{orderState.receipt?.deliveryFee ? formatPrice(orderState.receipt.deliveryFee) : 'Free'}</strong></p><p><span>Packing fee</span><strong>{formatPrice(orderState.receipt?.packingFee || 0)}</strong></p><p><span>GST ({orderState.receipt?.gstRate || 0}%)</span><strong>{formatPrice(orderState.receipt?.gstAmount || 0)}</strong></p>{orderState.receipt?.discountAmount > 0 && <p><span>Coupon {orderState.receipt.promoCode}</span><strong>−{formatPrice(orderState.receipt.discountAmount)}</strong></p>}<p className="receipt-grand-total"><span>Total to pay</span><strong>{formatPrice(orderState.receipt?.total || 0)}</strong></p></div><div className="receipt-payment"><span>Payment</span><strong>{orderState.receipt?.paymentMethod === 'COD' ? 'Cash on delivery' : orderState.receipt?.paymentMethod || 'Cash on delivery'}</strong></div><p className="receipt-thanks">{orderState.receipt?.paymentMethod === 'COD' ? 'Order received. Pay on delivery. Thank you for choosing Sawariya Sweets & Namkeen!' : orderState.receipt?.paymentStatus === 'Paid' ? 'Payment captured. Your order is confirmed.' : 'Payment authorization received. Order confirmation is pending capture.'}</p></section><div className="receipt-actions"><button type="button" className="button button-light-inline" onClick={() => window.print()}>Print / Save as PDF</button><button className="button button-dark" onClick={() => setCheckoutOpen(false)}>Done <ArrowRight size={16} /></button></div></div> : <form className="checkout-form" onSubmit={placeOrder}>
              <p className="checkout-account-note">{accountUser ? <>Signed in as <strong>{accountUser.name}</strong></> : <>Guest checkout is available. <Link to="/account" onClick={() => setCheckoutOpen(false)}>Sign in for saved addresses and order history</Link></>}</p>
              {!pricingReady && <p className="form-error" role="status">Restart the API server and refresh this page to activate the updated checkout totals.</p>}
              <label>Your name<input required autoComplete="name" value={accountUser?.name || customer.name} readOnly={Boolean(accountUser)} onChange={(event) => setCustomer({ ...customer, name: event.target.value })} placeholder="e.g. Ananya Sharma" /></label>
              <label>Phone number<input required inputMode="tel" autoComplete="tel" pattern="\+?[0-9]{10,13}" value={accountUser?.phone || customer.phone} readOnly={Boolean(accountUser?.phone)} onChange={(event) => setCustomer({ ...customer, phone: event.target.value })} placeholder="10-digit mobile number" /></label>
              {accountUser?.addresses?.length > 0 && <label>Saved address<select value={customer.addressPreset || ''} onChange={(event) => {
                const selectedIndex = event.target.value
                const match = selectedIndex === '' ? null : accountUser.addresses[Number(selectedIndex)]
                if (match) {
                  setCustomer((current) => ({ ...current, addressPreset: selectedIndex, address: match.address, pincode: match.pincode }))
                } else {
                  setCustomer((current) => ({ ...current, addressPreset: '', address: '', pincode: '' }))
                }
              }}><option value="">Select a saved address</option>{accountUser.addresses.map((address, index) => <option key={address._id || `${address.label}-${index}`} value={index}>{address.label} · {address.address}</option>)}</select></label>}
              <label>Delivery address<textarea required autoComplete="street-address" rows="3" value={customer.address} onChange={(event) => setCustomer({ ...customer, address: event.target.value })} placeholder="House, street, area & city" /></label>
              <div className="checkout-split"><label>Delivery pincode<input required inputMode="numeric" autoComplete="postal-code" pattern="[0-9]{6}" maxLength="6" value={customer.pincode} onChange={(event) => setCustomer({ ...customer, pincode: event.target.value })} placeholder="6-digit pincode" /></label><label>Delivery date<input type="date" value={customer.date || ''} onChange={(event) => setCustomer({ ...customer, date: event.target.value })} /></label></div>
              <label>Preferred slot<select value={customer.slot || 'Today 6 PM - 9 PM'} onChange={(event) => setCustomer({ ...customer, slot: event.target.value })}><option>Today 6 PM - 9 PM</option><option>Tomorrow 9 AM - 12 PM</option><option>Tomorrow 6 PM - 9 PM</option><option>Weekend 11 AM - 2 PM</option></select></label>
              <label>Special instructions<textarea rows="2" value={customer.instructions || ''} onChange={(event) => setCustomer({ ...customer, instructions: event.target.value })} placeholder="Cake message, allergy note, gate code, etc." /></label>
              <div className="checkout-coupon"><label htmlFor="checkout-coupon-code">Coupon code<input id="checkout-coupon-code" value={promoCode} onChange={(event) => setPromoCode(event.target.value)} placeholder="Enter coupon code" /></label><button type="button" className="button button-light-inline" onClick={applyCouponCode}>Apply</button></div>
              <small className="coupon-hint">{storeConfig.promotion ? `Use ${storeConfig.promotion.code} for ${storeConfig.promotion.percent}% off${storeConfig.promotion.maxDiscount ? ` up to ${formatPrice(storeConfig.promotion.maxDiscount)}` : ''}${appliedPromo ? ` · ${appliedPromo} applied` : ''}` : 'No coupon offer is active right now.'}</small>
              <fieldset className="payment-options"><legend>Payment method</legend><label><input type="radio" name="payment-method" value="online" checked={paymentMethod === 'online'} onChange={() => setPaymentMethod('online')} /><span>Pay online <small>{paymentReady ? 'UPI, cards, net banking and supported wallets' : 'Razorpay not configured'}</small></span></label><label><input type="radio" name="payment-method" value="cod" checked={paymentMethod === 'cod'} onChange={() => setPaymentMethod('cod')} /><span>Cash on delivery</span></label></fieldset>
              {orderState.message && <p className="form-error">{orderState.message}</p>}
               <div className="checkout-price-breakdown"><p><span>Items subtotal</span><strong>{formatPrice(cartTotal)}</strong></p>{appliedPromo && <p><span>Coupon {appliedPromo}</span><strong>−{formatPrice(cartTotal - subtotalAfterDiscount)}</strong></p>}<p><span>Delivery charge</span><strong>{deliveryFee ? formatPrice(deliveryFee) : 'Free'}</strong></p><p><span>Packing fee</span><strong>{formatPrice(packingFee)}</strong></p><p><span>GST ({storeConfig.gstRate}%)</span><strong>{formatPrice(gstAmount)}</strong></p><div className="checkout-total"><span>{paymentMethod === 'cod' ? 'Total · Pay on delivery' : 'Total to pay online'}</span><strong>{formatPrice(orderTotal)}</strong></div></div>
              <button className="button button-dark checkout-button" disabled={!pricingReady || orderState.status === 'loading' || (paymentMethod === 'online' && !paymentReady)}>{!pricingReady ? 'Restart server to checkout' : orderState.status === 'loading' ? 'Please wait...' : paymentMethod === 'cod' ? 'Place COD order' : paymentReady ? 'Pay securely and place order' : 'Online payment unavailable'} <ArrowRight size={17} /></button>
              <small className="secure-note"><ShieldCheck size={14} /> {paymentMethod === 'cod' ? 'We will confirm your COD order by phone.' : 'Payment is verified by Razorpay before confirming your order.'}</small>
            </form>}
          </section>
        </div>
      )}
      <a className="mobile-cart" href="#shop" onClick={(event) => { event.preventDefault(); navigate('/cart') }} aria-label={`Open bag with ${cartCount} items`}><ShoppingBag size={18} /><span>Bag</span><b>{cartCount}</b></a>
      <a className="whatsapp-float" href={whatsappLink()} target="_blank" rel="noreferrer" aria-label="Order on WhatsApp">WhatsApp</a>
    </>
  )
}

export default Storefront
