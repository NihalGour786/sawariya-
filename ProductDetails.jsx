import { useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, Heart, MapPin, Minus, Plus, ShoppingBag, Star } from 'lucide-react'
import { Link } from 'react-router-dom'

const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
const formatPrice = (price) => `₹${price.toLocaleString('en-IN')}`

function ProductDetails({ product, products, onAdd, isFavorite, onFavorite, onBuyNow }) {
  const [quantity, setQuantity] = useState(1)
  const [pincode, setPincode] = useState('')
  const [selectedWeight, setSelectedWeight] = useState(product.weights?.[0] || product.weight)
  const [deliveryCheck, setDeliveryCheck] = useState({ status: 'idle', message: '' })
  const [activeImage, setActiveImage] = useState(product.gallery?.[0] || product.image)
  const relatedProducts = products.filter((item) => item.category === product.category && item.id !== product.id).slice(0, 4)
  const currentPrice = useMemo(() => product.weightPrices?.[selectedWeight] ?? product.price, [product, selectedWeight])

  async function checkDelivery(event) {
    event.preventDefault()
    setDeliveryCheck({ status: 'loading', message: '' })
    try {
      const response = await fetch(`${apiUrl}/delivery/serviceability?pin=${encodeURIComponent(pincode)}`)
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Delivery availability could not be checked.')
      setDeliveryCheck({ status: 'done', message: data.available ? 'Delhivery service is available for this pincode.' : 'Delhivery service is not available for this pincode yet.' })
    } catch (error) {
      setDeliveryCheck({ status: 'error', message: error.message || 'Could not check delivery. Please try again.' })
    }
  }

  return (
    <>
      <section className="product-detail">
        <div className="product-detail-visual">
          <div className="product-detail-image"><img src={activeImage} alt={product.name} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=1000&q=85' }} /></div>
          {product.gallery?.length > 1 && <div className="product-thumbnail-row">{product.gallery.map((image) => <button key={image} type="button" className={activeImage === image ? 'product-thumbnail active' : 'product-thumbnail'} onClick={() => setActiveImage(image)}><img src={image} alt="" /></button>)}</div>}
        </div>
        <div className="product-detail-copy">
          <Link className="product-back-link" to="/"><ArrowLeft size={14} /> Full menu</Link>
          <p className="eyebrow">{product.category}</p>
          <h1>{product.name}</h1>
          <div className="detail-meta-row">
            {Number(product.reviews) > 0 && <span className="detail-rating"><Star size={12} /> {product.rating} ({product.reviews} reviews)</span>}
            <span className="detail-stock-status">{product.stock || 'In stock'}</span>
            <span className="detail-veg-badge">{product.veg ? 'Vegetarian' : 'Non-veg'}</span>
          </div>
          <p className="product-detail-description">{product.description || 'Product details will be confirmed by the shop.'}</p>
          <div className="product-detail-price">{formatPrice(currentPrice)} <small>/ {selectedWeight}</small></div>
          <p className="product-detail-note">{product.freshness || product.shelfLife ? <>Freshness: {product.freshness || 'Not provided'} · Shelf life: {product.shelfLife || 'Not provided'}.</> : 'Freshness and shelf-life details are being confirmed by the shop.'}</p>
          <div className="weight-options">{(product.weights || [product.weight]).map((weight) => <button key={weight} type="button" className={selectedWeight === weight ? 'weight-option active' : 'weight-option'} onClick={() => setSelectedWeight(weight)}>{weight}</button>)}</div>
          <div className="product-detail-actions">
            <div className="quantity-control" aria-label="Quantity">
              <button onClick={() => setQuantity((value) => Math.max(1, value - 1))} aria-label="Decrease quantity"><Minus size={14} /></button>
              <span>{quantity}</span>
              <button onClick={() => setQuantity((value) => Math.min(20, value + 1))} aria-label="Increase quantity"><Plus size={14} /></button>
            </div>
            <button className="button button-dark" onClick={() => onAdd(product, quantity, { price: currentPrice, weight: selectedWeight })}><ShoppingBag size={16} /> Add to bag</button>
            <button className={isFavorite ? 'icon-button liked' : 'icon-button'} onClick={() => onFavorite(product.id)} aria-label={isFavorite ? 'Remove from favourites' : 'Save to favourites'}><Heart size={20} fill={isFavorite ? 'currentColor' : 'none'} /></button>
          </div>
          <div className="product-detail-cta-row">
            <button className="button button-light-inline" onClick={() => { onAdd(product, quantity, { price: currentPrice, weight: selectedWeight }); if (onBuyNow) onBuyNow(product, quantity, { price: currentPrice, weight: selectedWeight }) }}>Buy now</button>
          </div>
          <div className="detail-spec-grid">
            <div><strong>Ingredients</strong><span>{product.ingredients || 'To be confirmed by the shop.'}</span></div>
            <div><strong>Allergens</strong><span>{product.allergens || 'To be confirmed by the shop.'}</span></div>
            <div><strong>Delivery</strong><span>{product.deliveryTime || 'Delivery timing to be confirmed.'}</span></div>
            <div><strong>Best before</strong><span>{product.shelfLife || 'To be confirmed by the shop.'}</span></div>
          </div>
          <form className="delivery-check" onSubmit={checkDelivery}>
            <label htmlFor="delivery-pincode"><MapPin size={15} /> Check delivery availability</label>
            <div><input id="delivery-pincode" inputMode="numeric" pattern="[0-9]{6}" maxLength="6" value={pincode} onChange={(event) => setPincode(event.target.value)} placeholder="6-digit pincode" required /><button className="button button-dark" disabled={deliveryCheck.status === 'loading'}>{deliveryCheck.status === 'loading' ? 'Checking...' : 'Check'}</button></div>
            {deliveryCheck.message && <p className={deliveryCheck.status === 'error' ? 'form-error' : 'delivery-check-result'} role="status">{deliveryCheck.message}</p>}
          </form>
        </div>
      </section>
      {relatedProducts.length > 0 && <section className="related-products"><div className="section-heading"><div><p className="eyebrow">MORE TO LOVE</p><h2>More to <em>enjoy.</em></h2></div><Link className="text-link" to="/">Shop all <ArrowRight size={15} /></Link></div><div className="related-product-list">{relatedProducts.map((item) => <Link className="related-product" to={`/product/${item.id}`} key={item.id}><img src={item.image} alt="" loading="lazy" /><span><strong>{item.name}</strong><small>{formatPrice(item.price)} / {item.weight}</small></span><ArrowRight size={15} /></Link>)}</div></section>}
    </>
  )
}

export default ProductDetails
