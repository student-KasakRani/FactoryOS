
document.addEventListener("DOMContentLoaded", () => {
    const API_URL = "https://factoryos-backend-4lrw.onrender.com/api/orders";
    const tableBody = document.getElementById("ordersTableBody");
    const searchInput = document.getElementById("orderSearch");

    let orders = [];

    function getToken() {
        return (
            localStorage.getItem("token") ||
            localStorage.getItem("accessToken")
        );
    }

    function formatCurrency(amount) {
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 2
        }).format(amount || 0);
    }

    function statusBadge(status) {
        const styles = {
            paid: "bg-emerald-50 text-emerald-700",
            pending: "bg-amber-50 text-amber-700",
            overdue: "bg-red-50 text-red-700",
            delivered: "bg-emerald-50 text-emerald-700",
            dispatched: "bg-cyan-50 text-cyan-700",
            "in-production": "bg-orange-50 text-orange-700",
            cancelled: "bg-red-50 text-red-700"
        };

        const label = (status || "pending")
            .replaceAll("-", " ")
            .replace(/\b\w/g, char => char.toUpperCase());

        const className =
            styles[(status || "pending").toLowerCase()] ||
            "bg-slate-100 text-slate-700";

        return `<span class="whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${className}">${label}</span>`;
    }

    function renderOrders(list) {
        if (!list.length) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="7" class="px-6 py-10 text-center text-slate-500">
                        No orders found. Click "+ New Order" to create your first order.
                    </td>
                </tr>`;
            return;
        }

        tableBody.innerHTML = list.map(order => {
            const productNames = (order.items || [])
                .map(item => item.productName)
                .join(", ");

            return `
                <tr class="transition hover:bg-slate-50">
                    <td class="whitespace-nowrap px-6 py-4 font-medium text-slate-900">
                        ${escapeHTML(order.orderNumber)}
                    </td>
                    <td class="whitespace-nowrap px-6 py-4">
                        ${escapeHTML(order.customerName)}
                    </td>
                    <td class="px-6 py-4">${escapeHTML(productNames || "—")}</td>
                    <td class="whitespace-nowrap px-6 py-4 text-center">
                        ${formatCurrency(order.total)}
                    </td>
                    <td class="px-6 py-4 text-center">
                        ${statusBadge(order.paymentStatus)}
                    </td>
                    <td class="px-6 py-4 text-center">
                        ${statusBadge(order.deliveryStatus)}
                    </td>
                    <td class="px-6 py-4 text-center">
                        <button type="button"
                            data-action="view" data-id="${order._id}"
                            class="mr-3 text-cyan-600 hover:text-cyan-800"
                            aria-label="View order">
                            <i class="fas fa-eye"></i>
                        </button>
                        <button type="button"
                            data-action="edit" data-id="${order._id}"
                            class="mr-3 text-amber-500 hover:text-amber-700"
                            aria-label="Edit order">
                            <i class="fas fa-pen"></i>
                        </button>
                        <button type="button"
                            data-action="delete" data-id="${order._id}"
                            class="text-red-500 hover:text-red-700"
                            aria-label="Delete order">
                            <i class="fas fa-trash"></i>
                        </button>
                    </td>
                </tr>`;
        }).join("");
    }

    function viewOrder(orderId) {
    const order = orders.find(item => item._id === orderId);

    if (!order) {
        alert("Order not found.");
        return;
    }

    alert(
        `Order: ${order.orderNumber}\n` +
        `Customer: ${order.customerName}\n` +
        `Product: ${(order.items || []).map(item => item.productName).join(", ")}\n` +
        `Amount: ${formatCurrency(order.total)}\n` +
        `Payment: ${order.paymentStatus}\n` +
        `Delivery: ${order.deliveryStatus}`
    );
}

function editOrder(orderId) {
    const order = orders.find(item => item._id === orderId);

    if (!order) {
        alert("Order not found.");
        return;
    }

    const newCustomerName = prompt(
        "Customer Name:",
        order.customerName
    );

    if (newCustomerName === null) return;

    const newPaymentStatus = prompt(
        "Payment Status (pending / paid / overdue):",
        order.paymentStatus
    );

    if (newPaymentStatus === null) return;

    const newDeliveryStatus = prompt(
        "Delivery Status (pending / in-production / dispatched / delivered / cancelled):",
        order.deliveryStatus
    );

    if (newDeliveryStatus === null) return;

    updateOrder(orderId, {
        customerName: newCustomerName.trim(),
        paymentStatus: newPaymentStatus.trim().toLowerCase(),
        deliveryStatus: newDeliveryStatus.trim().toLowerCase()
    });
}

async function updateOrder(orderId, updatedData) {
    const token = getToken();

    if (!token) {
        alert("Login required. Please login first.");
        return;
    }

    try {
        const response = await fetch(
            `https://factoryos-backend-4lrw.onrender.com/api/orders/${orderId}`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify(updatedData)
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to update order.");
        }

        alert("Order updated successfully!");

        await loadOrders();

    } catch (error) {
        console.error("Update Order Error:", error);
        alert(error.message);
    }
}

async function deleteOrder(orderId) {
    const order = orders.find(item => item._id === orderId);

    if (!order) {
        alert("Order not found.");
        return;
    }

    const confirmed = confirm(
        `Are you sure you want to delete order ${order.orderNumber}?`
    );

    if (!confirmed) return;

    const token = getToken();

    if (!token) {
        alert("Login required. Please login first.");
        return;
    }

    try {
        const response = await fetch(
            `https://factoryos-backend-4lrw.onrender.com/api/orders/${orderId}`,
            {
                method: "DELETE",
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to delete order.");
        }

        alert("Order deleted successfully!");

        await loadOrders();

    } catch (error) {
        console.error("Delete Order Error:", error);
        alert(error.message);
    }
}


// ========================================
// EXPORT ORDERS TO CSV
// ========================================

function exportOrders() {

    if (!orders.length) {
        alert("No orders available to export.");
        return;
    }

    const headers = [
        "Order ID",
        "Customer Name",
        "Products",
        "Total Amount",
        "Payment Status",
        "Delivery Status",
        "Order Date"
    ];

    const rows = orders.map(order => [
        order.orderNumber,
        order.customerName,
        (order.items || [])
            .map(item => item.productName)
            .join(", "),
        order.total,
        order.paymentStatus,
        order.deliveryStatus,
        order.createdAt
            ? new Date(order.createdAt).toLocaleDateString("en-IN")
            : ""
    ]);

    const csvContent = [headers, ...rows]
        .map(row =>
            row.map(value =>
                `"${String(value ?? "").replace(/"/g, '""')}"`
            ).join(",")
        )
        .join("\n");

    const blob = new Blob(
        ["\uFEFF" + csvContent],
        { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = "FactoryOS_Orders.csv";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);

    alert("Orders exported successfully!");
}


    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }

    async function loadOrders() {
        try {
            const token = getToken();

            if (!token) {
                tableBody.innerHTML = `
                    <tr><td colspan="7" class="px-6 py-8 text-center text-red-600">
                        Please log in to view orders.
                    </td></tr>`;
                return;
            }

            const response = await fetch(API_URL, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            const data = await response.json();

            if (!response.ok || data.success === false) {
                throw new Error(data.message || "Unable to load orders.");
            }

           orders = data.orders || [];
renderOrders(orders);
updateOrderKPIs();
renderOrdersRevenueChart(orders);
renderDeliveryTimeline(orders);
        } catch (error) {
            console.error("Orders loading error:", error);
            tableBody.innerHTML = `
                <tr><td colspan="7" class="px-6 py-8 text-center text-red-600">
                    Could not load orders. Check the backend and login.
                </td></tr>`;
        }
    }

    function updateOrderKPIs() {
    const total = orders.length;

    const pending = orders.filter(order =>
        ["pending", "overdue"].includes(
            (order.paymentStatus || "").toLowerCase()
        ) ||
        ["pending", "in-production"].includes(
            (order.deliveryStatus || "").toLowerCase()
        )
    ).length;

    const delivered = orders.filter(order =>
        (order.deliveryStatus || "").toLowerCase() === "delivered"
    ).length;

    const revenue = orders.reduce(
        (sum, order) => sum + Number(order.total || 0),
        0
    );

    document.getElementById("totalOrders").textContent = total;
    document.getElementById("pendingOrders").textContent = pending;
    document.getElementById("deliveredOrders").textContent = delivered;

    document.getElementById("ordersRevenue").textContent =
        new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 0
        }).format(revenue);
}

    searchInput?.addEventListener("input", () => {
        const query = searchInput.value.trim().toLowerCase();

        const filtered = orders.filter(order => {
            const products = (order.items || [])
                .map(item => item.productName)
                .join(" ");

            return [
                order.orderNumber,
                order.customerName,
                products,
                order.paymentStatus,
                order.deliveryStatus
            ].some(value => String(value || "").toLowerCase().includes(query));
        });

        renderOrders(filtered);
    });

tableBody?.addEventListener("click", (event) => {
    const button = event.target.closest("button");

    if (!button) return;

    const action = button.dataset.action;
    const orderId = button.dataset.id;

    if (action === "view") {
        viewOrder(orderId);
    }

    if (action === "edit") {
    editOrder(orderId);
}

if (action === "delete") {
    deleteOrder(orderId);
}

});

    loadOrders();

    // Export Orders Button
const exportOrdersBtn = document.getElementById("exportOrdersBtn");

exportOrdersBtn?.addEventListener("click", exportOrders);

    // ========================================
// MONTHLY REVENUE CHART
// ========================================

function renderOrdersRevenueChart(orders) {

    const chartCanvas = document.getElementById("ordersChart");

    if (!chartCanvas) return;

    const monthlyRevenue = {};

    orders.forEach(order => {

        const date = new Date(order.createdAt);

        if (Number.isNaN(date.getTime())) return;

        const month = date.toLocaleString("en-US", {
            month: "short"
        });

        monthlyRevenue[month] =
            (monthlyRevenue[month] || 0) +
            Number(order.total || 0);

    });

    const labels = [];
    const values = [];

    for (let i = 5; i >= 0; i--) {

        const date = new Date();

        date.setMonth(date.getMonth() - i);

        const month = date.toLocaleString("en-US", {
            month: "short"
        });

        labels.push(month);
        values.push(monthlyRevenue[month] || 0);
    }

    if (window.ordersRevenueChart) {
        window.ordersRevenueChart.destroy();
    }

    window.ordersRevenueChart = new Chart(
        chartCanvas,
        {
            type: "bar",

            data: {
                labels: labels,

                datasets: [{
                    label: "Revenue",
                    data: values,
                    borderWidth: 1
                }]
            },

            options: {
                responsive: true,

                scales: {
                    y: {
                        beginAtZero: true,

                        ticks: {
                            callback: function (value) {
                                return "₹" + Number(value).toLocaleString("en-IN");
                            }
                        }
                    }
                },

                plugins: {
                    tooltip: {
                        callbacks: {
                            label: function (context) {
                                return "₹" +
                                    Number(context.raw).toLocaleString("en-IN");
                            }
                        }
                    }
                }
            }
        }
    );
  }

  // ========================================
// DELIVERY TIMELINE
// ========================================

function renderDeliveryTimeline(orders) {

    const container = document.getElementById("deliveryTimelineContent");

    if (!container) return;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const timeline = [];

    for (let i = 0; i < 4; i++) {

        const date = new Date(today);
        date.setDate(today.getDate() + i);

        let label;

        if (i === 0) {
            label = "Today";
        } else if (i === 1) {
            label = "Tomorrow";
        } else {
            label = date.toLocaleDateString("en-US", {
                weekday: "long"
            });
        }

        const count = orders.filter(order => {

            if (!order.expectedDeliveryDate) return false;

            const deliveryDate =
                new Date(order.expectedDeliveryDate);

            deliveryDate.setHours(0, 0, 0, 0);

            return deliveryDate.getTime() === date.getTime();

        }).length;

        timeline.push({
            label,
            count
        });
    }

    container.innerHTML = timeline.map(item => `
        <div>
            <p class="font-semibold text-slate-800">
                ${item.label}
            </p>

            <p class="mt-1 text-sm text-slate-500">
                ${item.count} ${item.count === 1 ? "Order" : "Orders"} Delivery
            </p>
        </div>
    `).join("");
}

});
