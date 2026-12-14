import { useCallback, useEffect, useState } from 'react';
import { Plus, Search, Eye, Trash2, ArrowUpDown, Download } from 'lucide-react';
import { ordersApi, usersApi, productsApi, reportsApi } from '../api/client.js';
import { Badge } from '../components/ui/Badge.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { ConfirmDialog } from '../components/ui/ConfirmDialog.jsx';
import { Pagination } from '../components/ui/Pagination.jsx';
import { formatCurrency, formatDate } from '../utils/formatters.js';

export function OrdersPage({ currentUser, onToast, refreshKey }) {
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 8, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');
  const [sortBy, setSortBy] = useState('orderedAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [orderForm, setOrderForm] = useState({
    customerId: '',
    paymentMethod: 'card',
    status: 'pending',
    notes: '',
    items: [{ productId: '', quantity: 1 }],
  });
  const [saving, setSaving] = useState(false);

  const [viewOrder, setViewOrder] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await ordersApi.list({
        page,
        limit: 8,
        search,
        status: statusFilter,
        paymentMethod: paymentFilter,
        sortBy,
        sortOrder,
      });
      setOrders(res.items);
      setPagination(res.pagination);
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, paymentFilter, sortBy, sortOrder, onToast]);

  useEffect(() => {
    const t = setTimeout(loadOrders, 180);
    return () => clearTimeout(t);
  }, [loadOrders, refreshKey]);

  async function openCreateModal() {
    setCreateOpen(true);
    try {
      const [uRes, pRes] = await Promise.all([
        usersApi.list({ limit: 50 }),
        productsApi.list({ limit: 50, status: 'active' }),
      ]);
      setCustomers(uRes.items);
      setCatalog(pRes.items);
      setOrderForm({
        customerId: uRes.items[0]?._id || '',
        paymentMethod: 'card',
        status: 'pending',
        notes: '',
        items: [{ productId: pRes.items[0]?._id || '', quantity: 1 }],
      });
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  function addLineItem() {
    setOrderForm((prev) => ({
      ...prev,
      items: [...prev.items, { productId: catalog[0]?._id || '', quantity: 1 }],
    }));
  }

  function removeLineItem(idx) {
    setOrderForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx),
    }));
  }

  function updateLineItem(idx, patch) {
    setOrderForm((prev) => ({
      ...prev,
      items: prev.items.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    }));
  }

  const estimatedTotal = orderForm.items.reduce((sum, item) => {
    const prod = catalog.find((p) => p._id === item.productId);
    return sum + (prod ? prod.price * Math.max(1, Number(item.quantity || 1)) : 0);
  }, 0);

  async function handleCreateOrder(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await ordersApi.create(orderForm);
      onToast('Order created successfully');
      setCreateOpen(false);
      loadOrders();
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(orderId, nextStatus) {
    try {
      await ordersApi.update(orderId, { status: nextStatus });
      onToast(`Order status updated to ${nextStatus}`);
      loadOrders();
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await ordersApi.remove(deleteTarget._id);
      onToast(`Deleted order ${deleteTarget.orderNumber}`);
      setDeleteTarget(null);
      loadOrders();
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  }

  function toggleSort(col) {
    if (sortBy === col) {
      setSortOrder((p) => (p === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortOrder('desc');
    }
    setPage(1);
  }

  const canEdit = ['admin', 'manager', 'editor'].includes(currentUser?.role);
  const canDelete = ['admin', 'manager'].includes(currentUser?.role);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-64">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search order # or customer..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm outline-none focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="processing">Processing</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>

            <select
              value={paymentFilter}
              onChange={(e) => {
                setPaymentFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">All Payments</option>
              <option value="card">Card</option>
              <option value="invoice">Invoice</option>
              <option value="wire">Wire</option>
              <option value="paypal">PayPal</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                reportsApi.downloadExport('orders', 'csv').catch((e) => onToast(e.message, 'error'))
              }
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="h-4 w-4" />
              CSV
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                Create Order
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Order #</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('totalAmount')}
                    className="inline-flex items-center gap-1"
                  >
                    Total <ArrowUpDown className="h-3.5 w-3.5" />
                  </button>
                </th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('orderedAt')}
                    className="inline-flex items-center gap-1"
                  >
                    Date <ArrowUpDown className="h-3.5 w-3.5" />
                  </button>
                </th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    Loading orders...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    No orders found.
                  </td>
                </tr>
              ) : (
                orders.map((o) => (
                  <tr key={o._id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3.5 font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                      {o.orderNumber}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {o.customerName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {o.customerEmail}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">
                      {o.items.length} item(s)
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-slate-900 dark:text-slate-100">
                      {formatCurrency(o.totalAmount)}
                    </td>
                    <td className="px-4 py-3.5 capitalize text-slate-600 dark:text-slate-300">
                      {o.paymentMethod}
                    </td>
                    <td className="px-4 py-3.5">
                      {canEdit ? (
                        <select
                          value={o.status}
                          onChange={(e) => handleStatusChange(o._id, e.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold capitalize outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                        >
                          <option value="pending">pending</option>
                          <option value="processing">processing</option>
                          <option value="completed">completed</option>
                          <option value="cancelled">cancelled</option>
                        </select>
                      ) : (
                        <Badge value={o.status} />
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                      {formatDate(o.orderedAt)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewOrder(o)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                          title="View order details"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(o)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                            title="Delete order"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          limit={pagination.limit}
          onPageChange={setPage}
        />
      </div>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New Order"
        subtitle="Select customer and line items; totals are verified server-side"
        size="lg"
      >
        <form onSubmit={handleCreateOrder} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Customer *
              </label>
              <select
                required
                value={orderForm.customerId}
                onChange={(e) => setOrderForm({ ...orderForm, customerId: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
              >
                {customers.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name} ({c.email})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Payment Method
              </label>
              <select
                value={orderForm.paymentMethod}
                onChange={(e) => setOrderForm({ ...orderForm, paymentMethod: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="card">Card</option>
                <option value="invoice">Invoice</option>
                <option value="wire">Wire</option>
                <option value="paypal">PayPal</option>
              </select>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Line Items *
              </label>
              <button
                type="button"
                onClick={addLineItem}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
              >
                + Add Item
              </button>
            </div>

            {orderForm.items.map((item, idx) => (
              <div key={idx} className="flex items-center gap-2.5">
                <select
                  required
                  value={item.productId}
                  onChange={(e) => updateLineItem(idx, { productId: e.target.value })}
                  className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                >
                  {catalog.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} ({formatCurrency(p.price)})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  required
                  value={item.quantity}
                  onChange={(e) => updateLineItem(idx, { quantity: Number(e.target.value) })}
                  className="w-20 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                />
                {orderForm.items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeLineItem(idx)}
                    className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Notes
            </label>
            <input
              type="text"
              value={orderForm.notes}
              onChange={(e) => setOrderForm({ ...orderForm, notes: e.target.value })}
              placeholder="Optional provisioning or billing note"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 dark:bg-slate-800/60">
            <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
              Estimated Total
            </span>
            <span className="text-lg font-bold text-slate-900 dark:text-white">
              {formatCurrency(estimatedTotal)}
            </span>
          </div>

          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                saving ||
                !orderForm.customerId ||
                orderForm.items.length === 0 ||
                orderForm.items.some((i) => !i.productId)
              }
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? 'Creating...' : 'Create Order'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(viewOrder)}
        onClose={() => setViewOrder(null)}
        title={`Order ${viewOrder?.orderNumber || ''}`}
        subtitle={
          viewOrder
            ? `${viewOrder.customerName} · ${formatDate(viewOrder.orderedAt)}`
            : ''
        }
      >
        {viewOrder && (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 dark:bg-slate-800/60">
              <div>
                <div className="text-xs text-slate-500">Status</div>
                <div className="mt-1">
                  <Badge value={viewOrder.status} />
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-slate-500">Total Amount</div>
                <div className="mt-0.5 text-lg font-bold">
                  {formatCurrency(viewOrder.totalAmount)}
                </div>
              </div>
            </div>

            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {viewOrder.items.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between px-4 py-3 text-sm">
                  <div>
                    <div className="font-semibold">{item.productName}</div>
                    <div className="text-xs text-slate-500">
                      {item.category} · {item.quantity} × {formatCurrency(item.unitPrice)}
                    </div>
                  </div>
                  <div className="font-semibold">
                    {formatCurrency(item.quantity * item.unitPrice)}
                  </div>
                </div>
              ))}
            </div>

            {viewOrder.notes && (
              <div className="text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold">Notes:</span> {viewOrder.notes}
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Order"
        message={`Delete order ${deleteTarget?.orderNumber} (${formatCurrency(deleteTarget?.totalAmount)})?`}
      />
    </div>
  );
}
