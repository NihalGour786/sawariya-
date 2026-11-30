import { useState } from 'react'
import { ArrowRight, PackageCheck, Phone, Search, Truck } from 'lucide-react'
import { useLocation } from 'react-router-dom'

const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

function savedReceipt() {
  try { return JSON.parse(localStorage.getItem('sawariya-last-receipt') || 'null') } catch { return null }
}

function DeliveryTracking() {
  const location = useLocation()
  const receipt = savedReceipt()
  const [orderNumber, setOrderNumber] = useState(location.state?.orderNumber || receipt?.orderNumber || '')
  const [phone, setPhone] = useState(location.state?.phone || receipt?.customer?.phone || '')
  const [tracking, setTracking] = useState({ status: 'idle', order: null, message: '' })
  const [cancelReason, setCancelReason] = useState('')
  const [cancelBusy, setCancelBusy] = useState(false)
  const [courierMode, setCourierMode] = useState(false)
  const [waybill, setWaybill] = useState('')
  const [courierTracking, setCourierTracking] = useState({ status: 'idle', shipment: null, message: '' })

  async function trackOrder(event) {
    event.preventDefault()
    setTracking({ status: 'loading', order: null, message: '' })
    try {
      const response = await fetch(apiUrl + '/orders/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderNumber: orderNumber.trim(), phone: phone.trim() }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Order tracking could not be loaded.')
      setTracking({ status: 'done', order: data.order, message: '' })
    } catch (error) {
      setTracking({ status: 'error', order: null, message: error.message || 'Could not connect to order tracking.' })
    }
  }

  async function trackCourier(event) {
    event.preventDefault()
    setCourierTracking({ status: 'loading', shipment: null, message: '' })
    try {
      const response = await fetch(apiUrl + '/delivery/track/' + encodeURIComponent(waybill.trim()))
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Courier tracking could not be loaded.')
      if (!data.shipment) throw new Error('No shipment was found for this waybill.')
      setCourierTracking({ status: 'done', shipment: data.shipment, message: '' })
    } catch (error) {
      setCourierTracking({ status: 'error', shipment: null, message: error.message || 'Could not connect to courier tracking.' })
    }
  }

  async function cancelTrackedOrder(event) {
    event.preventDefault()
    if (!order) return
    setCancelBusy(true)
    try {
      const response = await fetch(`${apiUrl}/orders/${encodeURIComponent(order.orderNumber)}/cancel`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: cancelReason, phone }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Could not cancel this order.')
      setTracking((current) => ({ ...current, order: data.order, message: data.message }))
      setCancelReason('')
    } catch (error) {
      setTracking((current) => ({ ...current, message: error.message || 'Could not send the cancellation request.' }))
    } finally {
      setCancelBusy(false)
    }
  }

  const order = tracking.order
  const shipmentStatus = courierTracking.shipment?.Status
  const scans = Array.isArray(courierTracking.shipment?.Scans)
    ? courierTracking.shipment.Scans.map((scan) => scan.ScanDetail).filter(Boolean)
    : []

  return (
    <section className="tracking-page">
      <p className="eyebrow">SAWARIYA ORDER UPDATES</p>
      <h1>Track your <em>order.</em></h1>
      <p className="tracking-intro">Your order number is on your receipt and starts with <strong>SS</strong>. Enter it with the phone number used at checkout.</p>
      <form className="tracking-form" onSubmit={trackOrder}>
        <label htmlFor="order-number">Order number</label>
        <div><input id="order-number" value={orderNumber} onChange={(event) => setOrderNumber(event.target.value.toUpperCase())} placeholder="Example: SS12345678" required minLength="10" maxLength="10" autoCapitalize="characters" /><button className="button button-dark" disabled={tracking.status === 'loading'}>{tracking.status === 'loading' ? 'Checking...' : 'Track order'} <Search size={15} /></button></div>
        <label htmlFor="tracking-phone">Phone number used at checkout</label>
        <div className="tracking-phone-input"><Phone size={15} /><input id="tracking-phone" type="tel" inputMode="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="10-digit mobile number" required minLength="10" maxLength="18" /></div>
      </form>
      <p className="tracking-hint"><PackageCheck size={14} /> Find the order number at the top of your order receipt.</p>
      {tracking.message && <p className="tracking-message" role="status">{tracking.message}</p>}
      {order && <div className="tracking-result">
        <div className="tracking-order-heading"><div><small>ORDER NUMBER</small><strong>{order.orderNumber}</strong></div><span>{order.createdAt ? new Date(order.createdAt).toLocaleString() : 'Order date unavailable'}</span></div>
        <div className="tracking-status"><PackageCheck size={23} /><span><small>Current order status</small><strong>{order.status || 'Received'}</strong></span></div>
        <div className="tracking-order-meta"><span>{order.paymentMethod} · {order.paymentStatus}</span>{Number.isFinite(order.total) && <strong>₹{order.total.toLocaleString('en-IN')}</strong>}</div>
        {order.paymentMethod === 'Razorpay' && order.paymentStatus !== 'Paid' && <p className="tracking-payment-warning"><strong>Payment is not confirmed yet.</strong> This is a payment attempt, not a confirmed order. If your bank shows a debit, wait and check again before paying a second time.</p>}
        {!!order.items?.length && <div className="tracking-order-items"><strong>In your order</strong>{order.items.map((item, index) => <span key={item.name + index}>{item.quantity} × {item.name}</span>)}</div>}
        <h2 className="tracking-updates-title">Status updates</h2>
        <ol className="tracking-timeline">{(order.statusHistory?.length ? [...order.statusHistory].reverse() : [{ status: order.status || 'Received', note: 'Order placed' }]).map((entry, index) => <li key={entry.status + (entry.at || index)}><span className="tracking-dot"></span><div><strong>{entry.status}</strong><small>{[entry.note, entry.at ? new Date(entry.at).toLocaleString() : ''].filter(Boolean).join(' · ')}</small></div><ArrowRight size={14} /></li>)}</ol>
        {['Received', 'Confirmed'].includes(order.status) && <form className="tracking-cancel-form" onSubmit={cancelTrackedOrder}><label htmlFor="track-cancel-reason">Cancel this order · tell us why</label><textarea id="track-cancel-reason" required minLength="5" maxLength="300" rows="2" value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} placeholder="For example: ordered by mistake" /><button className="button button-dark" disabled={cancelBusy || cancelReason.trim().length < 5}>{cancelBusy ? 'Sending…' : order.paymentMethod === 'Razorpay' && order.paymentStatus !== 'Failed' ? 'Request cancellation' : 'Cancel order'}</button>{order.paymentMethod === 'Razorpay' && order.paymentStatus !== 'Failed' && <small>Online payments need shop review; any refund is handled after checking the payment.</small>}</form>}
      </div>}
      <div className="courier-tracking-toggle"><Truck size={15} /><span>Already received a Delhivery waybill?</span><button type="button" onClick={() => setCourierMode((value) => !value)}>{courierMode ? 'Hide courier tracking' : 'Track courier shipment'}</button></div>
      {courierMode && <><p className="tracking-intro courier-intro">A waybill is a separate courier number. It is shared after dispatch; use the SS order number above before then.</p><form className="tracking-form courier-form" onSubmit={trackCourier}><label htmlFor="waybill-number">Delhivery waybill number</label><div><input id="waybill-number" value={waybill} onChange={(event) => setWaybill(event.target.value)} placeholder="Enter courier waybill" required minLength="5" maxLength="32" /><button className="button button-dark" disabled={courierTracking.status === 'loading'}>{courierTracking.status === 'loading' ? 'Checking...' : 'Track courier'} <Search size={15} /></button></div></form>{courierTracking.message && <p className="tracking-message" role="status">{courierTracking.message}</p>}{courierTracking.shipment && <div className="tracking-result"><div className="tracking-status"><Truck size={23} /><span><small>Courier status</small><strong>{shipmentStatus?.Status || 'Shipment found'}</strong></span></div>{shipmentStatus?.StatusLocation && <p className="tracking-location">{shipmentStatus.StatusLocation}</p>}{scans.length > 0 && <ol className="tracking-timeline">{scans.map((scan, index) => <li key={(scan.ScanDateTime || '') + index}><span className="tracking-dot"></span><div><strong>{scan.Scan || 'Shipment update'}</strong><small>{[scan.ScanDateTime, scan.ScannedLocation].filter(Boolean).join(' · ')}</small></div><ArrowRight size={14} /></li>)}</ol>}</div>}</>}
    </section>
  )
}

export default DeliveryTracking
