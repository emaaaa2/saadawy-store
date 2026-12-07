// Orders placed on this device (number + phone), so "Track order" can fill itself in.
// Kept only in the customer's own browser; the server still checks number and phone together.

const KEY = 'saadawy-my-orders'
const MAX = 10

export type MyOrder = { orderNumber: string; phone: string; placedAt: string }

export function myOrders(): MyOrder[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(list)
      ? list.filter((o) => o && typeof o.orderNumber === 'string' && typeof o.phone === 'string')
      : []
  } catch {
    return []
  }
}

export function rememberMyOrder(orderNumber: string, phone: string) {
  try {
    const list = myOrders().filter((o) => o.orderNumber !== orderNumber)
    list.unshift({ orderNumber, phone, placedAt: new Date().toISOString() })
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)))
  } catch {
    // private mode etc.: tracking still works by typing
  }
}
