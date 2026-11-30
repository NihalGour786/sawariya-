import { useEffect, useState } from 'react'
import { ArrowRight, Boxes, ClipboardList, Pencil, Plus, RefreshCw, Save, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import './admin.css'

const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
const orderStatuses = ['Received', 'Confirmed', 'Cancellation Requested', 'Preparing', 'Ready', 'Dispatched', 'Delivered', 'Cancelled']
const blankProduct = { name: '', category: '', description: '', price250: '', price500: '', price1kg: '', image: '', gallery: '', stock: 'In stock', isAvailable: true }
const formatPrice = (price = 0) => `₹${Number(price).toLocaleString('en-IN')}`

function AdminPage({ account }) {
  const [activeTab, setActiveTab] = useState('orders')
  const [products, setProducts] = useState([])
  const [orders, setOrders] = useState([])
  const [database, setDatabase] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [editingId, setEditingId] = useState('')
  const [editorOpen, setEditorOpen] = useState(false)
  const [form, setForm] = useState(blankProduct)
  const [message, setMessage] = useState({ text: '', type: '' })

  useEffect(() => {
    if (account?.role !== 'admin') return
    let active = true
    async function loadDashboard() {
      setLoading(true)
      try {
        const [productsResponse, ordersResponse, healthResponse] = await Promise.all([
          fetch(`${apiUrl}/admin/products`, { credentials: 'include' }),
          fetch(`${apiUrl}/admin/orders`, { credentials: 'include' }),
          fetch(`${apiUrl}/health`),
        ])
        const [productsData, ordersData, healthData] = await Promise.all([productsResponse.json(), ordersResponse.json(), healthResponse.json()])
        if (!productsResponse.ok) throw new Error(productsData.message || 'Could not load products.')
        if (!ordersResponse.ok) throw new Error(ordersData.message || 'Could not load orders.')
        if (!active) return
        setProducts(productsData.products || [])
        setOrders(ordersData.orders || [])
        setDatabase(healthData.database || 'unknown')
        setMessage({ text: '', type: '' })
      } catch (error) {
        if (active) setMessage({ text: error.message, type: 'error' })
      } finally {
        if (active) setLoading(false)
      }
    }
    loadDashboard()
    return () => { active = false }
  }, [account?.role])

  async function saveProduct(event) {
    event.preventDefault()
    setBusy(true)
    setMessage({ text: '', type: '' })
    const price250 = Number(form.price250)
    const product = {
      name: form.name,
      category: form.category,
      description: form.description,
      price: price250,
      weight: '250 g',
      weights: ['250 g', '500 g', '1 kg'],
      weightPrices: { '250 g': price250, '500 g': Number(form.price500), '1 kg': Number(form.price1kg) },
      image: form.image.trim() || form.gallery.split('\n').map((url) => url.trim()).find(Boolean) || '',
      gallery: form.gallery.split('\n').map((url) => url.trim()).filter(Boolean),
      stock: form.stock,
      isAvailable: form.isAvailable,
    }
    try {
      const response = await fetch(`${apiUrl}/admin/products${editingId ? `/${encodeURIComponent(editingId)}` : ''}`, {
        method: editingId ? 'PATCH' : 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(product),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Could not save product.')
      setProducts((current) => editingId ? current.map((item) => item.id === editingId ? data.product : item) : [data.product, ...current])
      setForm(blankProduct)
      setEditingId('')
      setEditorOpen(false)
      setMessage({ text: editingId ? 'Product changes saved.' : 'Product added to the catalog.', type: 'success' })
    } catch (error) {
      setMessage({ text: error.message, type: 'error' })
    } finally {
      setBusy(false)
    }
  }

  function editProduct(product) {
    setEditingId(product.id)
    setForm({
      name: product.name || '',
      category: product.category || '',
      description: product.description || '',
      price250: String(product.weightPrices?.['250 g'] ?? product.price ?? ''),
      price500: String(product.weightPrices?.['500 g'] ?? ''),
      price1kg: String(product.weightPrices?.['1 kg'] ?? ''),
      image: product.image || '',
      gallery: (product.gallery || []).join('\n'),
      stock: product.stock || 'In stock',
      isAvailable: product.isAvailable !== false,
    })
    setEditorOpen(true)
    setActiveTab('products')
  }

  async function deleteProduct(product) {
    if (!window.confirm(`Delete ${product.name} from the catalog?`)) return
    setBusy(true)
    try {
      const response = await fetch(`${apiUrl}/admin/products/${encodeURIComponent(product.id)}`, { method: 'DELETE', credentials: 'include' })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Could not delete product.')
      setProducts((current) => current.filter((item) => item.id !== product.id))
      setMessage({ text: `${product.name} deleted.`, type: 'success' })
    } catch (error) {
      setMessage({ text: error.message, type: 'error' })
    } finally {
      setBusy(false)
    }
  }

  async function updateOrderStatus(orderNumber, status) {
    try {
      const response = await fetch(`${apiUrl}/admin/orders/${encodeURIComponent(orderNumber)}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Could not update order.')
      setOrders((current) => current.map((order) => order.orderNumber === orderNumber ? data.order : order))
      setMessage({ text: `${orderNumber} updated to ${status}.`, type: 'success' })
    } catch (error) {
      setMessage({ text: error.message, type: 'error' })
    }
  }

  if (!account) {
    return <section className="admin-access"><p className="eyebrow">OWNER ACCESS</p><h1>Sign in to <em>admin.</em></h1><p>Use the shop owner account to manage products and orders.</p><Link className="button button-dark" to="/account">Go to sign in <ArrowRight size={16} /></Link></section>
  }
  if (account.role !== 'admin') {
    return <section className="admin-access"><p className="eyebrow">RESTRICTED AREA</p><h1>Owner access <em>only.</em></h1><p>This account does not have shop administrator permissions.</p><Link className="button button-dark" to="/">Back to store <ArrowRight size={16} /></Link></section>
  }

  return (
    <section className="admin-page">
      <header className="admin-heading"><div><p className="eyebrow">SAWARIYA STORE OPERATIONS</p><h1>Admin <em>dashboard.</em></h1><p>Signed in as {account.name} · Owner</p></div><Link className="admin-store-link" to="/">View storefront <ArrowRight size={15} /></Link></header>
      {database !== 'connected' && !loading && <div className="admin-demo-warning" role="status">Local demo storage is active. Product and order changes will be lost when the server restarts. Connect MongoDB for persistent operations.</div>}
      {message.text && <p className={`admin-message ${message.type}`} role="status">{message.text}</p>}
       <div className="admin-metrics"><div><span>Catalog products</span><strong>{products.length}</strong></div><div><span>Total orders</span><strong>{orders.length}</strong></div><div><span>Needs attention</span><strong>{orders.filter((order) => ['Received', 'Confirmed', 'Cancellation Requested'].includes(order.status)).length}</strong></div></div>
      <div className="admin-toolbar"><div className="admin-tabs" role="tablist" aria-label="Admin sections"><button className={activeTab === 'orders' ? 'active' : ''} role="tab" aria-selected={activeTab === 'orders'} onClick={() => setActiveTab('orders')}><ClipboardList size={16} /> Orders</button><button className={activeTab === 'products' ? 'active' : ''} role="tab" aria-selected={activeTab === 'products'} onClick={() => setActiveTab('products')}><Boxes size={16} /> Products</button></div><button className="admin-refresh" type="button" onClick={() => window.location.reload()} aria-label="Refresh dashboard"><RefreshCw size={16} /></button></div>
      {loading ? <div className="admin-empty">Loading shop data...</div> : activeTab === 'orders' ? <div className="admin-order-list">{orders.length ? orders.map((order) => <article className="admin-order" key={order.orderNumber}><div className="admin-order-main"><div><strong>{order.orderNumber}</strong><small>{new Date(order.createdAt).toLocaleString()}</small></div><span className="admin-order-total">{formatPrice(order.total)}</span></div><div className="admin-order-customer"><strong>{order.customer?.name}</strong><span>{order.customer?.phone}</span><span>{order.customer?.address}{order.pincode ? ` · ${order.pincode}` : ''}</span></div><ul>{order.items?.map((item, index) => <li key={`${item.productId}-${index}`}>{item.quantity} × {item.name}{item.weight ? ` · ${item.weight}` : ''}</li>)}</ul>{order.cancellationReason && <p className="admin-cancellation-reason"><strong>Cancellation reason:</strong> {order.cancellationReason}</p>}<div className="admin-order-footer"><span>{order.paymentMethod} · {order.paymentStatus}</span><label>Status<select value={order.status} onChange={(event) => updateOrderStatus(order.orderNumber, event.target.value)}>{orderStatuses.map((status) => <option key={status}>{status}</option>)}</select></label></div></article>) : <div className="admin-empty">No orders yet.</div>}</div> : <div className="admin-products-layout">
        {editorOpen && <form className="admin-product-form" onSubmit={saveProduct}><div className="admin-product-form-heading"><h2>{editingId ? 'Edit product' : 'Add product'}</h2><button type="button" onClick={() => { setEditorOpen(false); setEditingId(''); setForm(blankProduct) }}>Close</button></div><div className="admin-form-grid"><label>Product name<input required maxLength="120" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label><label>Category<input required maxLength="80" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} placeholder="Mithai, Namkeen, Cakes..." /></label><label>250 g price<input required min="0" step="0.01" type="number" value={form.price250} onChange={(event) => setForm({ ...form, price250: event.target.value })} /></label><label>500 g price<input required min="0" step="0.01" type="number" value={form.price500} onChange={(event) => setForm({ ...form, price500: event.target.value })} /></label><label>1 kg price<input required min="0" step="0.01" type="number" value={form.price1kg} onChange={(event) => setForm({ ...form, price1kg: event.target.value })} /></label><label>Availability<select value={form.isAvailable ? 'available' : 'unavailable'} onChange={(event) => setForm({ ...form, isAvailable: event.target.value === 'available', stock: event.target.value === 'available' ? 'In stock' : 'Out of stock' })}><option value="available">Available</option><option value="unavailable">Out of stock</option></select></label><label className="admin-form-wide">Description<textarea rows="2" maxLength="2000" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label><label className="admin-form-wide">Primary image URL<input value={form.image} onChange={(event) => setForm({ ...form, image: event.target.value })} placeholder="https://..." /></label><label className="admin-form-wide">Gallery image URLs, one per line<textarea rows="3" value={form.gallery} onChange={(event) => setForm({ ...form, gallery: event.target.value })} placeholder="https://..." /></label></div><button className="button button-dark" disabled={busy}>{busy ? 'Saving...' : 'Save product'} <Save size={15} /></button></form>}
        <div className="admin-product-toolbar"><p>{products.length} catalog products</p><button className="button button-dark" onClick={() => { setEditingId(''); setForm(blankProduct); setEditorOpen(true) }}><Plus size={16} /> Add product</button></div>
        <div className="admin-product-list">{products.map((product) => <article className="admin-product-row" key={product.id}><img src={product.image} alt="" /><div className="admin-product-copy"><strong>{product.name}</strong><span>{product.category} · {product.stock || 'In stock'}{product.isAvailable === false ? ' · Unavailable' : ''}</span><small>{formatPrice(product.price)} / {product.weight}</small></div><div className="admin-product-actions"><button type="button" onClick={() => editProduct(product)} aria-label={`Edit ${product.name}`}><Pencil size={15} /></button><button type="button" onClick={() => deleteProduct(product)} disabled={busy} aria-label={`Delete ${product.name}`}><Trash2 size={15} /></button></div></article>)}</div>
      </div>}
    </section>
  )
}

export default AdminPage
