import { ArrowLeft, ArrowRight, Minus, Plus, ShoppingBag, Tag, Trash2, Truck } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import './cart.css'

const formatPrice = (price = 0) => `₹${Number(price).toLocaleString('en-IN')}`

function CartPage({
  cart, cartCount, products, changeQuantity, setCart, savedForLater, setSavedForLater,
  promoCode, setPromoCode, appliedPromo, setAppliedPromo, promoRates,
  subtotalAfterDiscount, deliveryFee, packingFee, gstAmount, orderTotal,
  storeConfig, pricingReady, onCheckout,
}) {
  const recommendations = products.filter((product) => !cart.some((item) => item.id === product.id)).slice(0, 8)
  const savedProducts = savedForLater.map((id) => products.find((product) => product.id === id)).filter(Boolean)
  const itemsSubtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const minimumOrder = Number(storeConfig.minimumOrder || 0)
  const minimumOrderMet = itemsSubtotal >= minimumOrder

  function addRecommendation(product) {
    const weight = product.weight
    const price = product.weightPrices?.[weight] ?? product.price
    setCart((current) => {
      const match = current.find((item) => item.id === product.id && item.weight === weight)
      return match
        ? current.map((item) => item.id === product.id && item.weight === weight ? { ...item, quantity: item.quantity + 1 } : item)
        : [...current, { ...product, quantity: 1, price, weight }]
    })
  }

  function applyCoupon() {
    const code = promoCode.trim().toUpperCase()
    if (!code) return setCouponMessage('Enter a coupon code first.')
    if (!promoRates[code]) return setCouponMessage(storeConfig.promotion ? 'That coupon code is not valid.' : 'No coupon offer is active right now.')
    setAppliedPromo(code)
    setPromoCode(code)
    setCouponMessage(`${code} applied successfully.`)
  }

  const [couponMessage, setCouponMessage] = useState('')

  return (
    <section className="cart-page">
      <div className="cart-page-heading">
        <div>
          <p className="eyebrow">YOUR SAWARIYA BAG</p>
          <h1>Your <em>goodies.</em></h1>
          <p>{cartCount ? `${cartCount} item${cartCount === 1 ? '' : 's'} picked fresh for you` : 'Your bag is empty. Find something delicious to add.'}</p>
        </div>
        <Link className="cart-continue-link" to="/shop"><ArrowLeft size={16} /> Continue shopping</Link>
      </div>

      <div className="cart-page-layout">
        <div className="cart-page-main">
          {cart.length ? <div className="cart-page-items">
            {cart.map((item) => <article className="cart-page-item" key={`${item.id}-${item.weight}`}>
              <img src={item.image} alt={item.name} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=360&q=78' }} />
              <div className="cart-page-item-info"><small>{item.category}</small><h2>{item.name}</h2><span>{item.weight} · {formatPrice(item.price)} each</span><button type="button" className="cart-page-save" onClick={() => { setSavedForLater((current) => current.includes(item.id) ? current : [...current, item.id]); setCart((current) => current.filter((entry) => entry.id !== item.id || entry.weight !== item.weight)) }}>Save for later</button></div>
              <div className="cart-page-item-actions"><strong>{formatPrice(item.price * item.quantity)}</strong><div className="cart-page-quantity"><button type="button" onClick={() => changeQuantity(item.id, item.weight, -1)} aria-label={`Remove one ${item.name}`}><Minus size={14} /></button><span>{item.quantity}</span><button type="button" onClick={() => changeQuantity(item.id, item.weight, 1)} aria-label={`Add one ${item.name}`}><Plus size={14} /></button></div><button type="button" className="cart-page-remove" onClick={() => setCart((current) => current.filter((entry) => entry.id !== item.id || entry.weight !== item.weight))}><Trash2 size={13} /> Remove</button></div>
            </article>)}
          </div> : <div className="cart-page-empty"><span><ShoppingBag size={27} /></span><h2>Nothing in your bag yet</h2><p>Browse the menu and add your favourites. You can add them here too.</p><Link className="button button-dark" to="/shop">Explore the menu <ArrowRight size={16} /></Link></div>}

          {savedProducts.length > 0 && <section className="cart-page-saved"><h2>Saved for later</h2>{savedProducts.map((product) => <article key={product.id}><img src={product.image} alt="" /><div><strong>{product.name}</strong><small>{formatPrice(product.price)}</small></div><button type="button" onClick={() => { addRecommendation(product); setSavedForLater((current) => current.filter((id) => id !== product.id)) }}>Move to bag <ArrowRight size={13} /></button></article>)}</section>}

          {recommendations.length > 0 && <section className="cart-page-recommendations" aria-label="You may also like">
            <div className="cart-page-section-heading"><div><p className="eyebrow">A LITTLE EXTRA</p><h2>You may also like</h2></div><span>Swipe to explore</span></div>
            <div className="cart-page-recommendation-list">{recommendations.map((product) => <article className="cart-page-recommendation" key={product.id}>
              <img src={product.image} alt={product.name} loading="lazy" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=320&q=78' }} />
              <div><small>{product.category}</small><strong>{product.name}</strong><b>{formatPrice(product.weightPrices?.[product.weight] ?? product.price)}</b></div>
              <button type="button" onClick={() => addRecommendation(product)} aria-label={`Add ${product.name} to bag`}>ADD <Plus size={15} /></button>
            </article>)}</div>
          </section>}
        </div>

        <aside className="cart-page-summary">
          <h2>Bill details</h2>
          <div className="cart-page-coupon"><label htmlFor="cart-page-coupon">Coupon code</label><div><Tag size={16} /><input id="cart-page-coupon" value={promoCode} onChange={(event) => { setPromoCode(event.target.value); setCouponMessage('') }} placeholder="Enter code" /><button type="button" onClick={applyCoupon}>Apply</button></div><small>{storeConfig.promotion ? `${storeConfig.promotion.code} · ${storeConfig.promotion.percent}% off${storeConfig.promotion.maxDiscount ? ` up to ${formatPrice(storeConfig.promotion.maxDiscount)}` : ''}` : 'No coupon offer is active right now.'}</small>{couponMessage && <p role="status" className={appliedPromo && couponMessage.includes('successfully') ? 'coupon-success' : 'coupon-error'}>{couponMessage}</p>}{appliedPromo && <button type="button" className="cart-page-coupon-remove" onClick={() => { setAppliedPromo(''); setPromoCode(''); setCouponMessage('') }}>Remove {appliedPromo}</button>}</div>
          <div className="cart-page-price-lines"><p><span>Item total</span><strong>{formatPrice(cart.reduce((sum, item) => sum + item.price * item.quantity, 0))}</strong></p>{appliedPromo && <p><span>Coupon · {appliedPromo}</span><strong>−{formatPrice(cart.reduce((sum, item) => sum + item.price * item.quantity, 0) - subtotalAfterDiscount)}</strong></p>}<p><span><Truck size={14} /> Delivery</span><strong>{cart.length ? deliveryFee ? formatPrice(deliveryFee) : 'Free' : '—'}</strong></p><p><span>Packing fee</span><strong>{cart.length ? formatPrice(packingFee) : '—'}</strong></p><p><span>GST ({storeConfig.gstRate}%)</span><strong>{cart.length ? formatPrice(gstAmount) : '—'}</strong></p><div className="cart-page-grand-total"><span>To pay</span><strong>{formatPrice(cart.length ? orderTotal : 0)}</strong></div></div>
          {cart.length > 0 && deliveryFee > 0 && <p className="cart-page-free-delivery"><Truck size={14} /> Add {formatPrice(Math.max(0, storeConfig.freeDeliveryThreshold - cart.reduce((sum, item) => sum + item.price * item.quantity, 0)))} more for free delivery</p>}
          {cart.length > 0 && !minimumOrderMet && <p className="cart-page-minimum-note">Add {formatPrice(minimumOrder - itemsSubtotal)} more to reach the minimum order of {formatPrice(minimumOrder)}.</p>}
          {!pricingReady && <p className="cart-page-api-note">Restart the API server and refresh to activate checkout totals.</p>}
          <button type="button" className="button button-dark cart-page-checkout" disabled={!cart.length || !pricingReady || !minimumOrderMet} onClick={onCheckout}>{!pricingReady ? 'Restart server to checkout' : !minimumOrderMet ? `Minimum order ${formatPrice(minimumOrder)}` : 'Proceed to checkout'} <ArrowRight size={17} /></button>
          <p className="cart-page-secure">Secure checkout · Online payment or cash on delivery</p>
        </aside>
      </div>
    </section>
  )
}

export default CartPage
