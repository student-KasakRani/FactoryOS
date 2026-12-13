
 // ========================================
 // FACTORYOS - INVOICE MANAGEMENT
 // ========================================

document.addEventListener("DOMContentLoaded", function () {
    const apiBase = "https://factoryos-backend-4lrw.onrender.com/api";

    function getToken() {
        return (
            localStorage.getItem("token") ||
            localStorage.getItem("accessToken")
        );
    }

    function getHeaders() {
        const token = getToken();

        return {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {})
        };
    }

    async function apiRequest(endpoint, options = {}) {
        const response = await fetch(`${apiBase}${endpoint}`, {
            ...options,
            headers: {
                ...getHeaders(),
                ...(options.headers || {})
            }
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Invoice API request failed.");
        }

        return data;
    }

   
    async function loadInvoices() {
        try {
            const data = await apiRequest("/invoices");
            const invoices = data.invoices || [];

            const viewAllBtn = document.getElementById("viewAllInvoicesBtn");
const visibleInvoices = viewAllBtn?.dataset.showAll === "true"
    ? invoices
    : invoices.slice(0, 5);

            const tbody = document.getElementById("recentInvoicesBody");

            if (!tbody) {
                console.error("Recent Invoices table body not found.");
                return;
            }

            tbody.replaceChildren();

            if (invoices.length === 0) {
                const row = document.createElement("tr");
                const cell = document.createElement("td");

                cell.colSpan = 5;
                cell.className = "px-6 py-6 text-center text-slate-500";
                cell.textContent = "No invoices found.";

                row.appendChild(cell);
                tbody.appendChild(row);
                return;
            }

            visibleInvoices.forEach(function (invoice) {
                const row = document.createElement("tr");
                row.className = "transition hover:bg-slate-50";

                const invoiceCell = document.createElement("td");
                invoiceCell.className = "whitespace-nowrap px-6 py-4";
                invoiceCell.textContent = invoice.invoiceNumber || "—";

                const customerCell = document.createElement("td");
                customerCell.className = "whitespace-nowrap px-6 py-4";
                customerCell.textContent = invoice.customerName || "—";

                const amountCell = document.createElement("td");
                amountCell.className = "whitespace-nowrap px-6 py-4 text-center";
                amountCell.textContent =
                    "₹" + Number(invoice.total || 0).toLocaleString("en-IN");

                const statusCell = document.createElement("td");
                statusCell.className = "px-6 py-4 text-center";

                const badge = document.createElement("span");
                badge.className =
                    invoice.status === "paid"
                        ? "whitespace-nowrap rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700"
                        : "whitespace-nowrap rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700";

                badge.textContent = invoice.status || "unpaid";
                statusCell.appendChild(badge);

                const actionCell = document.createElement("td");
                actionCell.className = "px-6 py-4 text-center text-slate-400";
                actionCell.textContent = "—";

                row.append(
                    invoiceCell,
                    customerCell,
                    amountCell,
                    statusCell,
                    actionCell
                );
               
              row.style.cursor = "pointer";

row.addEventListener("click", function () {
    renderInvoicePreview(invoice);
});

                tbody.appendChild(row);
            });

            console.log("FactoryOS invoices rendered:", invoices.length);

        } catch (error) {
            console.error("Invoice loading error:", error.message);
        }
    }

    
const viewAllBtn = document.getElementById("viewAllInvoicesBtn");

if (viewAllBtn) {
    viewAllBtn.addEventListener("click", function () {
        const showAll = viewAllBtn.dataset.showAll === "true";

        viewAllBtn.dataset.showAll = showAll ? "false" : "true";
        viewAllBtn.textContent = showAll ? "View All" : "Show Less";

        loadInvoices();
    });
}


    function renderInvoicePreview(invoice) {
    document.getElementById("previewInvoiceNumber").textContent =
        invoice.invoiceNumber || "—";

    document.getElementById("previewInvoiceDate").textContent =
        "Date : " + new Date(invoice.createdAt).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "long",
            year: "numeric"
        });

    document.getElementById("previewCustomerName").textContent =
        invoice.customerName || "—";

    document.getElementById("previewCustomerAddress").textContent =
        invoice.customerAddress || "—";

    document.getElementById("previewCustomerGST").textContent =
        "GST : " + (invoice.customerGST || "—");

    const itemsBody = document.getElementById("previewInvoiceItems");
    itemsBody.replaceChildren();

    (invoice.items || []).forEach(function(item) {
        const row = document.createElement("tr");

        const values = [
            item.productName || "—",
            item.quantity ?? 0,
            "₹" + Number(item.rate || 0).toLocaleString("en-IN"),
            "₹" + Number(item.amount ?? (item.quantity * item.rate) ?? 0)
                .toLocaleString("en-IN")
        ];

        values.forEach(function(value) {
            const cell = document.createElement("td");
            cell.className = "whitespace-nowrap px-6 py-4";
            cell.textContent = value;
            row.appendChild(cell);
        });

        itemsBody.appendChild(row);
    });

    document.getElementById("previewSubtotal").textContent =
        "₹" + Number(invoice.subtotal || 0).toLocaleString("en-IN");

    document.getElementById("previewGSTAmount").textContent =
        "₹" + Number(invoice.gstAmount || 0).toLocaleString("en-IN");

    document.getElementById("previewTotal").textContent =
        "₹" + Number(invoice.total || 0).toLocaleString("en-IN");
}


    function shareInvoiceOnWhatsApp() {
        const invoiceNumber =
            document.getElementById("previewInvoiceNumber").textContent;

        const customerName =
            document.getElementById("previewCustomerName").textContent;

        const subtotal =
            document.getElementById("previewSubtotal").textContent;

        const gst =
            document.getElementById("previewGSTAmount").textContent;

        const total =
            document.getElementById("previewTotal").textContent;

        const message =
            `Hello ${customerName},\n\n` +
            `Here are your FactoryOS invoice details:\n` +
            `Invoice: ${invoiceNumber}\n` +
            `Subtotal: ${subtotal}\n` +
            `GST: ${gst}\n` +
            `Total: ${total}\n\n` +
            `Thank you for your business!`;

        const whatsappURL =
            "https://wa.me/?text=" + encodeURIComponent(message);

        window.open(whatsappURL, "_blank", "noopener,noreferrer");
    }

    document.querySelectorAll("button").forEach(function (button) {
        if (button.textContent.includes("WhatsApp")) {
            button.addEventListener("click", shareInvoiceOnWhatsApp);
        }
    });
   
    
    // ========================================
    // INVOICE - EMAIL FUNCTION
    // ========================================

    const sendInvoiceEmailBtn =
        document.getElementById("sendInvoiceEmailBtn");

    if (sendInvoiceEmailBtn) {
        sendInvoiceEmailBtn.addEventListener("click", function () {
            const invoiceNumber =
                document.getElementById("previewInvoiceNumber").textContent;

            const customerName =
                document.getElementById("previewCustomerName").textContent;

            const subtotal =
                document.getElementById("previewSubtotal").textContent;

            const gst =
                document.getElementById("previewGSTAmount").textContent;

            const total =
                document.getElementById("previewTotal").textContent;

            const subject = `FactoryOS Invoice ${invoiceNumber}`;

            const body =
                `Hello ${customerName},\n\n` +
                `Please find your invoice details below:\n\n` +
                `Invoice Number: ${invoiceNumber}\n` +
                `Subtotal: ${subtotal}\n` +
                `GST: ${gst}\n` +
                `Total: ${total}\n\n` +
                `Thank you for your business!\n\n` +
                `Regards,\nFactoryOS`;

           const emailURL =
    "https://mail.google.com/mail/?view=cm&fs=1" +
    "&su=" + encodeURIComponent(subject) +
    "&body=" + encodeURIComponent(body);

window.open(emailURL, "_blank");
        });
    }


    loadInvoices();

    window.addEventListener("factoryos:invoices-updated", function () {
    loadInvoices();
});

});
