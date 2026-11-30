import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Plus, Trash2, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import './account.css'

const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''
const formatPrice = (price = 0) => `₹${Number(price).toLocaleString('en-IN')}`

function AccountPage({ account, onAccountChange, orderReceipt }) {
  const [savedReceipt] = useState(() => {
    try { return JSON.parse(localStorage.getItem('sawariya-last-receipt') || 'null') } catch { return null }
  })
  const recentReceipt = orderReceipt || savedReceipt
  const [savedOrderItems] = useState(() => {
    try { return JSON.parse(localStorage.getItem('sawariya-last-order') || '[]') } catch { return [] }
  })
  const latestOrderItems = recentReceipt?.items?.length ? recentReceipt.items : savedOrderItems
  const [mode, setMode] = useState('login')
  const [authMethod, setAuthMethod] = useState('phone')
  const [recovery, setRecovery] = useState({ stage: 'phone', code: '', resetToken: '' })
  const [form, setForm] = useState({ name: '', phone: '', email: '', password: '' })
  const googleButton = useRef(null)
  const googleNonce = useRef(crypto.randomUUID())
  const [otp, setOtp] = useState({ sent: false, verified: false, code: '', verificationToken: '' })
  const [profile, setProfile] = useState(() => ({ name: account?.name || '', addresses: account?.addresses || [] }))
  const [status, setStatus] = useState({ busy: false, message: '', type: '' })
  const [expandedOrder, setExpandedOrder] = useState('')
  const [orderHistory, setOrderHistory] = useState({ loading: true, error: '', orders: [] })
  const [cancelFormOrder, setCancelFormOrder] = useState('')
  const [cancelReason, setCancelReason] = useState('')
  const [cancelState, setCancelState] = useState({ busy: false, orderNumber: '', message: '', error: false })
  const pendingPaymentOrders = orderHistory.orders.filter((order) => order.paymentMethod === 'Razorpay' && order.paymentStatus !== 'Paid')
  const completedOrderHistory = orderHistory.orders.filter((order) => order.paymentMethod !== 'Razorpay' || order.paymentStatus === 'Paid')

  useEffect(() => {
    if (orderReceipt) localStorage.setItem('sawariya-last-receipt', JSON.stringify(orderReceipt))
  }, [orderReceipt])

  useEffect(() => {
    if (!googleClientId || account) return
    const render = () => {
      if (!googleButton.current || !window.google?.accounts?.id) return
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        nonce: googleNonce.current,
        callback: async ({ credential }) => {
          setStatus({ busy: true, message: '', type: '' })
          try {
            const response = await fetch(`${apiUrl}/auth/google`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ credential, nonce: googleNonce.current }) })
            const data = await response.json()
            if (!response.ok) throw new Error(data.message || 'Google sign-in failed.')
            onAccountChange(data.user)
          } catch (error) { setStatus({ busy: false, message: error.message, type: 'error' }) }
        },
      })
      window.google.accounts.id.renderButton(googleButton.current, { theme: 'outline', size: 'large', shape: 'pill', text: mode === 'signup' ? 'signup_with' : 'signin_with', width: 360 })
    }
    if (window.google?.accounts?.id) { render(); return }
    let script = document.querySelector('script[data-google-identity]')
    if (!script) {
      script = document.createElement('script')
      script.src = 'https://accounts.google.com/gsi/client'
      script.async = true
      script.defer = true
      script.dataset.googleIdentity = 'true'
      document.head.appendChild(script)
    }
    script.addEventListener('load', render)
    return () => script.removeEventListener('load', render)
  }, [mode, account, onAccountChange])

  useEffect(() => {
    if (!account?.id) return
    let active = true
    fetch(`${apiUrl}/account/orders`, { credentials: 'include' })
      .then(async (response) => {
        const data = await response.json()
        if (!response.ok) throw new Error(response.status === 401 ? 'Your sign-in session expired. Sign in again to load account orders.' : data.message || 'Could not load order history.')
        if (active) setOrderHistory({ loading: false, error: '', orders: data.orders || [] })
      })
      .catch((error) => {
        if (active) setOrderHistory({ loading: false, error: error.message, orders: [] })
      })
    return () => { active = false }
  }, [account?.id])

  async function refreshOrderHistory() {
    if (!account?.id) return
    setOrderHistory((current) => ({ ...current, loading: true, error: '' }))
    try {
      const response = await fetch(apiUrl + '/account/orders', { credentials: 'include' })
      const data = await response.json()
      if (!response.ok) throw new Error(response.status === 401 ? 'Your sign-in session expired. Sign in again to load account orders.' : data.message || 'Could not load order history.')
      setOrderHistory({ loading: false, error: '', orders: data.orders || [] })
    } catch (error) {
      setOrderHistory({ loading: false, error: error.message, orders: [] })
    }
  }

  async function cancelOrder(order) {
    setCancelState({ busy: true, orderNumber: order.orderNumber, message: '', error: false })
    try {
      const response = await fetch(`${apiUrl}/orders/${encodeURIComponent(order.orderNumber)}/cancel`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: cancelReason }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Could not cancel this order.')
      setOrderHistory((current) => ({ ...current, orders: current.orders.map((entry) => entry.orderNumber === order.orderNumber ? data.order : entry) }))
      setCancelFormOrder('')
      setCancelReason('')
      setCancelState({ busy: false, orderNumber: order.orderNumber, message: data.message, error: false })
    } catch (error) {
      setCancelState({ busy: false, orderNumber: order.orderNumber, message: error.message, error: true })
    }
  }

  async function sendVerificationCode() {
    setStatus({ busy: true, message: '', type: '' })
    try {
      const response = await fetch(`${apiUrl}/auth/otp/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: form.phone }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Could not send a verification code.')
      setOtp({ sent: true, verified: false, code: '', verificationToken: '' })
      setStatus({ busy: false, message: data.message, type: 'success' })
    } catch (error) {
      setStatus({ busy: false, message: error.message, type: 'error' })
    }
  }

  async function submitAuth(event) {
    event.preventDefault()
    if (authMethod === 'email') return submitEmailAuth()
    if (mode === 'signup' && !otp.sent) return sendVerificationCode()
    setStatus({ busy: true, message: '', type: '' })
    try {
      if (mode === 'signup' && !otp.verified) {
        const verificationResponse = await fetch(`${apiUrl}/auth/otp/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: form.phone, code: otp.code }),
        })
        const verification = await verificationResponse.json()
        if (!verificationResponse.ok) throw new Error(verification.message || 'Could not verify the code.')
        setOtp((current) => ({ ...current, verified: true, verificationToken: verification.verificationToken }))
        setStatus({ busy: false, message: 'Mobile number verified. Finish creating your account.', type: 'success' })
        return
      }
      const response = await fetch(`${apiUrl}/auth/${mode === 'signup' ? 'signup' : 'login'}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mode === 'signup' ? { ...form, verificationToken: otp.verificationToken } : form),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Account request failed. Please try again.')
      onAccountChange(data.user)
      setForm({ name: '', phone: '', password: '' })
      setStatus({ busy: false, message: mode === 'signup' ? 'Your account is ready.' : 'You are signed in.', type: 'success' })
    } catch (error) {
      setStatus({ busy: false, message: error.message, type: 'error' })
    }
  }

  async function submitEmailAuth() {
    setStatus({ busy: true, message: '', type: '' })
    try {
      const response = await fetch(`${apiUrl}/auth/email`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode, name: form.name, email: form.email, password: form.password }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Account request failed.')
      onAccountChange(data.user)
      setStatus({ busy: false, message: mode === 'signup' ? 'Your account is ready.' : 'You are signed in.', type: 'success' })
    } catch (error) { setStatus({ busy: false, message: error.message, type: 'error' }) }
  }

  function switchMode(nextMode) {
    setMode(nextMode)
    if (nextMode === 'reset') setAuthMethod('phone')
    setOtp({ sent: false, verified: false, code: '', verificationToken: '' })
    setRecovery({ stage: 'phone', code: '', resetToken: '' })
    setStatus({ busy: false, message: '', type: '' })
  }

  function switchAuthMethod(nextMethod) {
    setAuthMethod(nextMethod)
    setOtp({ sent: false, verified: false, code: '', verificationToken: '' })
    setStatus({ busy: false, message: '', type: '' })
  }

  async function resendRecoveryCode() {
    setStatus({ busy: true, message: '', type: '' })
    try {
      const response = await fetch(apiUrl + '/auth/password/otp/send', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone: form.phone }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Could not send a verification code.')
      setRecovery((current) => ({ ...current, code: '' }))
      setStatus({ busy: false, message: data.message, type: 'success' })
    } catch (error) {
      setStatus({ busy: false, message: error.message || 'Could not resend the code.', type: 'error' })
    }
  }

  async function submitPasswordRecovery(event) {
    event.preventDefault()
    setStatus({ busy: true, message: '', type: '' })
    try {
      if (recovery.stage === 'phone') {
        const response = await fetch(apiUrl + '/auth/password/otp/send', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone: form.phone }),
        })
        const data = await response.json()
        if (!response.ok) throw new Error(data.message || 'Could not send a verification code.')
        setRecovery((current) => ({ ...current, stage: 'code' }))
        setStatus({ busy: false, message: data.message, type: 'success' })
        return
      }
      if (recovery.stage === 'code') {
        const response = await fetch(apiUrl + '/auth/password/otp/verify', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone: form.phone, code: recovery.code }),
        })
        const data = await response.json()
        if (!response.ok) throw new Error(data.message || 'Could not verify the code.')
        setRecovery((current) => ({ ...current, stage: 'password', resetToken: data.resetToken }))
        setStatus({ busy: false, message: 'Mobile number verified. Choose a new password.', type: 'success' })
        return
      }
      const response = await fetch(apiUrl + '/auth/password/reset', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: form.phone, password: form.password, resetToken: recovery.resetToken }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Could not update your password.')
      switchMode('login')
      setForm((current) => ({ ...current, password: '' }))
      setStatus({ busy: false, message: data.message, type: 'success' })
    } catch (error) {
      setStatus({ busy: false, message: error.message || 'Password recovery failed. Please try again.', type: 'error' })
    }
  }

  async function saveProfile(event) {
    event.preventDefault()
    setStatus({ busy: true, message: '', type: '' })
    try {
      const response = await fetch(`${apiUrl}/auth/me`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profile),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Could not save your profile.')
      onAccountChange(data.user)
      setStatus({ busy: false, message: 'Profile and addresses saved.', type: 'success' })
    } catch (error) {
      setStatus({ busy: false, message: error.message, type: 'error' })
    }
  }

  async function signOut() {
    await fetch(`${apiUrl}/auth/logout`, { method: 'POST', credentials: 'include' }).catch(() => {})
    onAccountChange(null)
    setStatus({ busy: false, message: 'You are signed out.', type: 'success' })
  }

  const receiptPaymentPending = recentReceipt?.paymentMethod === 'Razorpay' && recentReceipt?.paymentStatus !== 'Paid'
  const recentReceiptCard = latestOrderItems.length && !receiptPaymentPending ? <article className="account-order account-local-receipt" id="account-order-receipt">
    <header><div><strong>{recentReceipt?.orderNumber ? 'Latest order · ' + recentReceipt.orderNumber : 'Latest order on this device'}</strong><small>{recentReceipt?.createdAt ? new Date(recentReceipt.createdAt).toLocaleString() : 'Placed recently'}</small></div>{recentReceipt?.total != null && <span>{formatPrice(recentReceipt.total)}</span>}</header>
    <div className="account-order-status"><strong>{recentReceipt?.status || 'Received'}</strong><span>{recentReceipt?.paymentMethod === 'COD' ? 'Cash on delivery' : recentReceipt?.paymentMethod || 'Order placed'}</span></div>
    <button type="button" className="account-order-toggle" aria-expanded={expandedOrder === (recentReceipt?.orderNumber || 'local-latest')} onClick={() => setExpandedOrder((current) => current === (recentReceipt?.orderNumber || 'local-latest') ? '' : (recentReceipt?.orderNumber || 'local-latest'))}>{expandedOrder === (recentReceipt?.orderNumber || 'local-latest') ? 'Close order details' : 'Open order & track status'} <ArrowRight size={14} /></button>
    {expandedOrder === (recentReceipt?.orderNumber || 'local-latest') && <div className="account-order-details"><h3>Items in this order</h3><ul>{latestOrderItems.map((item, index) => <li key={(item.productId || item.id || item.name) + '-' + index}>{item.quantity} × {item.name}{item.weight ? ' · ' + item.weight : ''}{item.price != null ? ' — ' + formatPrice(item.price * item.quantity) : ''}</li>)}</ul>{recentReceipt?.customer && <div className="account-local-delivery"><strong>Delivery address</strong><span>{recentReceipt.customer.name} · {recentReceipt.customer.phone}</span><span>{recentReceipt.customer.address}{recentReceipt.pincode ? ', PIN ' + recentReceipt.pincode : ''}</span></div>}<h3>Tracking updates</h3><ol className="account-tracking-timeline">{(recentReceipt?.statusHistory?.length ? recentReceipt.statusHistory : [{ status: recentReceipt?.status || 'Received', note: 'Order placed', at: recentReceipt?.createdAt }]).map((entry, index) => <li key={entry.status + '-' + index}><span className="tracking-status-dot" /><div><strong>{entry.status}</strong><small>{entry.note || 'Order update'}{entry.at ? ' · ' + new Date(entry.at).toLocaleString() : ''}</small></div></li>)}</ol><p className="account-track-note">Status updates appear here when the shop updates your order.</p></div>}
    {recentReceipt && <button type="button" className="account-receipt-print" onClick={() => window.print()}>Print / Save receipt</button>}
  </article> : null

  if (account) {
    return (
      <section className="account-page">
        <div className="account-heading"><span className="account-icon"><UserRound size={20} /></span><p className="eyebrow">YOUR SAWARIYA ACCOUNT</p><h1>Your profile.</h1><p>Keep your contact details and delivery addresses up to date.</p></div>
        <div className="account-content">
        <form className="account-panel account-profile-form" onSubmit={saveProfile}>
          <div className="account-panel-heading"><div><h2>Personal details</h2><p>Your mobile number is used to sign in.</p></div><button className="account-signout" type="button" onClick={signOut}>Sign out</button></div>
          <label>Full name<input required minLength="2" maxLength="80" value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })} autoComplete="name" /></label>
          {account.email && <label>Email address<input value={account.email} readOnly /></label>}
          <label>Mobile number<input value={account.phone || 'Add your number at checkout'} readOnly /></label>
          <div className="account-address-heading"><div><h2>Saved addresses</h2><p>Add delivery addresses for quicker checkout.</p></div><button className="account-add-address" type="button" onClick={() => setProfile({ ...profile, addresses: [...profile.addresses, { label: '', address: '', pincode: '' }] })}><Plus size={15} /> Add address</button></div>
          {profile.addresses.length ? profile.addresses.map((address, index) => <fieldset className="account-address" key={address._id || `address-${index}`}>
            <div className="account-address-top"><strong>Address {index + 1}</strong><button type="button" className="account-remove-address" aria-label={`Remove address ${index + 1}`} onClick={() => setProfile({ ...profile, addresses: profile.addresses.filter((_, addressIndex) => addressIndex !== index) })}><Trash2 size={15} /></button></div>
            <label>Label<input required maxLength="30" placeholder="Home, Office..." value={address.label || ''} onChange={(event) => setProfile({ ...profile, addresses: profile.addresses.map((item, addressIndex) => addressIndex === index ? { ...item, label: event.target.value } : item) })} /></label>
            <label>Address<textarea required minLength="5" maxLength="220" rows="2" placeholder="House, street, area & city" value={address.address || ''} onChange={(event) => setProfile({ ...profile, addresses: profile.addresses.map((item, addressIndex) => addressIndex === index ? { ...item, address: event.target.value } : item) })} /></label>
            <label>PIN code<input required inputMode="numeric" pattern="[0-9]{6}" maxLength="6" placeholder="6-digit PIN code" value={address.pincode || ''} onChange={(event) => setProfile({ ...profile, addresses: profile.addresses.map((item, addressIndex) => addressIndex === index ? { ...item, pincode: event.target.value } : item) })} /></label>
          </fieldset>) : <p className="account-empty-address">No saved addresses yet.</p>}
          {status.message && <p className={`account-status ${status.type}`} role="status">{status.message}</p>}
          <button className="button button-dark account-save-button" disabled={status.busy}>{status.busy ? 'Saving...' : 'Save profile'} <ArrowRight size={16} /></button>
        </form>
        <section className="account-history" aria-label="Order history">
          <div className="account-history-heading"><div><h2>Recent orders</h2><p>Your confirmed orders and their latest updates.</p></div><div className="account-history-actions"><span>{completedOrderHistory.length + (recentReceiptCard && !completedOrderHistory.some((order) => order.orderNumber === recentReceipt?.orderNumber) ? 1 : 0)}</span><button type="button" onClick={refreshOrderHistory} disabled={orderHistory.loading}>Refresh</button></div></div>
          {recentReceiptCard}
          {!orderHistory.loading && !orderHistory.error && pendingPaymentOrders.length > 0 && <div className="account-pending-payments"><h3>Payment not confirmed</h3><p>These are unfinished online payment attempts. They are not confirmed orders yet. If money was debited, check the payment status before trying again.</p>{pendingPaymentOrders.map((order) => <article key={order.orderNumber}><div><strong>{order.orderNumber}</strong><small>{order.createdAt ? new Date(order.createdAt).toLocaleDateString() : 'Recent payment attempt'}</small></div><span>{formatPrice(order.total)}</span><strong className="pending-payment-label">{order.paymentStatus === 'Authorized' ? 'Authorized · awaiting capture' : order.paymentStatus === 'Failed' ? 'Payment failed' : 'Payment pending'}</strong><Link to="/track" state={{ orderNumber: order.orderNumber, phone: order.customer?.phone }}>Check payment status <ArrowRight size={13} /></Link></article>)}</div>}
          {orderHistory.loading ? <p className="account-empty-address">Loading your orders...</p> : orderHistory.error ? <><p className="account-status error" role="status">{orderHistory.error}</p>{orderHistory.error.includes('session expired') && <button type="button" className="account-receipt-print" onClick={() => onAccountChange(null)}>Sign in again</button>}</> : completedOrderHistory.length ? <div className="account-order-list">{completedOrderHistory.map((order) => {
            const isExpanded = expandedOrder === order.orderNumber
            return <article className="account-order" key={order.orderNumber}>
              <header><div><strong>{order.orderNumber}</strong><small>{order.createdAt ? new Date(order.createdAt).toLocaleDateString() : 'Order date unavailable'}</small></div><span>{formatPrice(order.total)}</span></header>
              <div className="account-order-status"><strong>{order.status}</strong><span>{order.paymentMethod} · {order.paymentStatus}</span></div>
              <button type="button" className="account-order-toggle" aria-expanded={isExpanded} onClick={() => setExpandedOrder((current) => current === order.orderNumber ? '' : order.orderNumber)}>{isExpanded ? 'Close order details' : 'Open order & track status'} <ArrowRight size={14} /></button>
              {isExpanded && <div className="account-order-details"><h3>Items in this order</h3><ul>{order.items?.map((item, index) => <li key={item.productId + '-' + index}>{item.quantity} × {item.name}{item.weight ? ' · ' + item.weight : ''} — {formatPrice(item.price * item.quantity)}</li>)}</ul><div className="account-local-delivery"><strong>Delivery address</strong><span>{order.customer?.name} · {order.customer?.phone}</span><span>{order.customer?.address}{order.pincode ? ', PIN ' + order.pincode : ''}</span></div><h3>Tracking updates</h3><ol className="account-tracking-timeline">{(order.statusHistory?.length ? order.statusHistory : [{ status: order.status, note: 'Order placed' }]).map((entry, index) => <li key={entry.status + '-' + index}><span className="tracking-status-dot" /><div><strong>{entry.status}</strong><small>{entry.note || 'Order update'}{entry.at ? ' · ' + new Date(entry.at).toLocaleString() : ''}</small></div></li>)}</ol>{['Received', 'Confirmed'].includes(order.status) && <div className="account-cancel-order">{cancelFormOrder === order.orderNumber ? <><label htmlFor={`cancel-reason-${order.orderNumber}`}>Why do you want to cancel?<textarea id={`cancel-reason-${order.orderNumber}`} required minLength="5" maxLength="300" rows="2" value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} placeholder="For example: ordered by mistake" /></label><div><button type="button" onClick={() => { setCancelFormOrder(''); setCancelReason('') }}>Keep order</button><button type="button" disabled={cancelState.busy || cancelReason.trim().length < 5} onClick={() => cancelOrder(order)}>{cancelState.busy && cancelState.orderNumber === order.orderNumber ? 'Sending…' : order.paymentMethod === 'Razorpay' && order.paymentStatus !== 'Failed' ? 'Request cancellation' : 'Confirm cancellation'}</button></div></> : <button type="button" className="account-cancel-trigger" onClick={() => { setCancelFormOrder(order.orderNumber); setCancelReason(''); setCancelState({ busy: false, orderNumber: '', message: '', error: false }) }}>Cancel order</button>}{cancelState.orderNumber === order.orderNumber && cancelState.message && <p className={cancelState.error ? 'error' : 'success'} role="status">{cancelState.message}</p>}</div>}</div>}
            </article>
          })}</div> : <p className="account-empty-address">{pendingPaymentOrders.length ? 'No confirmed orders yet.' : 'No orders linked to this account yet.'}</p>}
        </section>
        </div>
      </section>
    )
  }

  return (
    <section className="account-page">
      <div className="account-heading"><span className="account-icon"><UserRound size={20} /></span><p className="eyebrow">WELCOME TO SAWARIYA</p><h1>{mode === 'signup' ? <>Create your <em>account.</em></> : mode === 'reset' ? <>Reset your <em>password.</em></> : <>Good to see <em>you.</em></>}</h1><p>{mode === 'signup' ? 'Create an account to save your details and track every order.' : mode === 'reset' ? 'Verify your mobile number and set a new password.' : 'Sign in to reorder favourites, manage your addresses and track orders.'}</p></div>
      <form className="account-panel account-auth-form" onSubmit={mode === 'reset' ? submitPasswordRecovery : submitAuth}>
        <div className="account-tabs" role="tablist" aria-label="Account access"><button type="button" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'active' : ''} onClick={() => switchMode('login')}>Sign in</button><button type="button" role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'active' : ''} onClick={() => switchMode('signup')}>Create account</button></div>
        {mode !== 'reset' && <div className="account-tabs account-method-tabs" role="tablist" aria-label="Sign in method"><button type="button" role="tab" aria-selected={authMethod === 'phone'} className={authMethod === 'phone' ? 'active' : ''} onClick={() => switchAuthMethod('phone')}>Mobile number</button><button type="button" role="tab" aria-selected={authMethod === 'email'} className={authMethod === 'email' ? 'active' : ''} onClick={() => switchAuthMethod('email')}>Email</button></div>}
        {authMethod === 'phone' && <>
          {mode === 'signup' && otp.verified && <label>Full name<input required minLength="2" maxLength="80" autoComplete="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Your name" /></label>}
          <label>Mobile number<input required minLength="10" maxLength="18" inputMode="tel" autoComplete="tel" value={form.phone} readOnly={mode === 'signup' && otp.sent} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="10-digit mobile number" /></label>
          {mode === 'signup' && otp.sent && !otp.verified && <label>SMS verification code<input required inputMode="numeric" pattern="[0-9]{4,10}" autoComplete="one-time-code" value={otp.code} onChange={(event) => setOtp((current) => ({ ...current, code: event.target.value }))} placeholder="Enter the code sent to your mobile" /></label>}
        </>}
        {authMethod === 'email' && <>
          {mode === 'signup' && <label>Full name<input required minLength="2" maxLength="80" autoComplete="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Your name" /></label>}
          <label>Email address<input required type="email" maxLength="254" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="you@example.com" /></label>
        </>}
        {mode === 'reset' && recovery.stage === 'code' && <label>SMS verification code<input required inputMode="numeric" pattern="[0-9]{4,10}" autoComplete="one-time-code" value={recovery.code} onChange={(event) => setRecovery((current) => ({ ...current, code: event.target.value }))} placeholder="Enter the code sent to your mobile" /></label>}
        {mode === 'signup' && otp.verified && <p className="account-status success" role="status">Mobile number verified.</p>}
        {(mode === 'login' || (mode === 'signup' && (authMethod === 'email' || otp.verified)) || (mode === 'reset' && recovery.stage === 'password')) && <label>Password<input required minLength="8" maxLength="128" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="At least 8 characters" /></label>}
        {mode === 'reset' && recovery.stage === 'code' && <div className="otp-actions"><button type="button" onClick={() => setRecovery({ stage: 'phone', code: '', resetToken: '' })}>Change number</button><button type="button" disabled={status.busy} onClick={resendRecoveryCode}>Resend code</button></div>}
        {authMethod === 'phone' && mode === 'signup' && otp.sent && !otp.verified && <div className="otp-actions"><button type="button" onClick={() => { setOtp({ sent: false, verified: false, code: '', verificationToken: '' }); setStatus({ busy: false, message: '', type: '' }) }}>Change number</button><button type="button" disabled={status.busy} onClick={sendVerificationCode}>Resend code</button></div>}
        {status.message && <p className={`account-status ${status.type}`} role="status">{status.message}</p>}
        <button className="button button-dark account-save-button" disabled={status.busy}>{status.busy ? 'Please wait...' : mode === 'reset' ? recovery.stage === 'phone' ? 'Send reset code' : recovery.stage === 'code' ? 'Verify code' : 'Update password' : authMethod === 'email' ? mode === 'login' ? 'Sign in with email' : 'Create account' : mode === 'login' ? 'Sign in' : !otp.sent ? 'Send verification code' : !otp.verified ? 'Verify code' : 'Create account'} <ArrowRight size={16} /></button>
        {googleClientId && mode !== 'reset' && <><div className="account-or-divider"><span>or continue with Google</span></div><div className="account-google-button" ref={googleButton} /></>}
        {mode === 'reset' && recovery.stage === 'password' && <p className="account-privacy-note">Choose a new password with at least 8 characters.</p>}
        {mode === 'signup' && otp.verified && <p className="account-privacy-note">Your password is securely hashed and never stored as plain text.</p>}
        {mode === 'login' && <><p className="account-privacy-note">Your password is securely hashed and never stored as plain text.</p><button type="button" className="account-forgot-link" onClick={() => switchMode('reset')}>Forgot password?</button></>}
      </form>
    </section>
  )
}

export default AccountPage
