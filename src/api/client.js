async function request(path, options) {
  const res = await fetch(path, options)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || `Request failed with status ${res.status}`)
  }
  return res.json()
}

function post(path, payload) {
  return request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload ?? {}),
  })
}

export const getProducts = () => request('/api/products')
export const getProduct = (id) => request(`/api/products/${encodeURIComponent(id)}`)
export const createOrder = (payload) => post('/api/orders', payload)
export const getMyOrders = () => request('/api/orders/mine')
