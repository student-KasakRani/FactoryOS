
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

    function formatCurrency(amount) {
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 0
        }).format(Number(amount) || 0);
    }


function renderRevenueChart(invoices) {

    const canvas = document.getElementById("revenueChart");

    if (!canvas || typeof Chart === "undefined") {
        console.error("Revenue chart or Chart.js not found.");
        return;
    }

    const months = [];

    for (let i = 5; i >= 0; i--) {
        const date = new Date();
        date.setDate(1);
        date.setMonth(date.getMonth() - i);

        months.push({
            key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`,
            label: date.toLocaleString("en-IN", { month: "short" })
        });
    }

    const revenue = months.map(month => {
        return (invoices || [])
            .filter(invoice => {
                if (invoice.status !== "paid" || !invoice.createdAt) {
                    return false;
                }

                const date = new Date(invoice.createdAt);
                const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

                return key === month.key;
            })
            .reduce((total, invoice) => {
                return total + Number(invoice.total || 0);
            }, 0);
    });

    new Chart(canvas, {
        type: "bar",
        data: {
            labels: months.map(month => month.label),
            datasets: [{
                label: "Paid Revenue",
                data: revenue,
                backgroundColor: "#06b6d4",
                borderRadius: 7,
                barThickness: 35
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    callbacks: {
                        label: context => formatCurrency(context.raw)
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: value => formatCurrency(value)
                    }
                }
            }
        }
    });
}



function renderProductionChart(productions) {

    const chart = document.getElementById("productionChart");

    if (!chart) return;

    const months = [];

    for (let i = 5; i >= 0; i--) {
        const date = new Date();
        date.setDate(1);
        date.setMonth(date.getMonth() - i);

        months.push({
            key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`,
            label: date.toLocaleString("en-IN", { month: "short" })
        });
    }

    const production = months.map(month => {
        return (productions || [])
            .filter(record => {
                if (!record.productionDate) return false;

                const date = new Date(record.productionDate);

                const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

                return key === month.key;
            })
            .reduce((total, record) => {
                return total + Number(record.producedQuantity || 0);
            }, 0);
    });

    console.log("Monthly Production:", months.map((month, index) => ({
        month: month.label,
        quantity: production[index]
    })));

    const maxProduction = Math.max(...production, 1);

    chart.innerHTML = months.map((month, index) => {

        const barHeight = production[index] > 0
            ? Math.max((production[index] / maxProduction) * 145, 5)
            : 0;

        return `
            <div class="flex h-full flex-1 flex-col
                items-center justify-end gap-2">

                <div class="w-full max-w-12 rounded-t-md bg-cyan-500"
                    style="height:${barHeight}px"
                    title="${production[index]} units">
                </div>

                <span class="text-xs text-slate-500">
                    ${month.label}
                </span>

            </div>
        `;
    }).join("");
}



function renderMaterialUsage(productions) {

    const container = document.getElementById(
        "materialUsageContainer"
    );

    if (!container) return;

    const materials = {};

    (productions || []).forEach(record => {

        (record.materialUsageAnalysis || []).forEach(item => {

            const material = item.rawMaterial;

            if (!material || !material._id) return;

            const id = material._id;

            if (!materials[id]) {
                materials[id] = {
                    name: material.name || "Unknown Material",
                    unit: item.unit || material.unit || "units",
                    expected: 0,
                    actual: 0
                };
            }

            materials[id].expected += Number(
                item.expectedQuantity || 0
            );

            materials[id].actual += Number(
                item.actualQuantity || 0
            );
        });
    });

    const materialList = Object.values(materials);

    if (materialList.length === 0) {
        container.innerHTML = `
            <p class="text-sm text-slate-400">
                No actual material usage data available yet.
            </p>
        `;
        return;
    }

    container.innerHTML = materialList.map(item => {

        const percentage = item.expected > 0
            ? (item.actual / item.expected) * 100
            : 0;

        const barWidth = Math.min(percentage, 100);

        const extra = Math.max(item.actual - item.expected, 0);

        const excessPercentage = Math.max(percentage - 100, 0);

        const isExcess = percentage > 100;

        const barColor = isExcess
            ? "bg-red-500"
            : "bg-cyan-600";

        return `
            <div class="mb-4">

                <div class="mb-2 flex justify-between gap-3 text-sm">
                    <span class="font-medium text-slate-700">
                        ${item.name}
                    </span>

                    <span class="font-semibold ${isExcess ? "text-red-600" : "text-slate-800"}">
                        ${item.actual.toFixed(2)} ${item.unit}
                    </span>
                </div>

                <div class="h-3 overflow-hidden rounded-full bg-slate-100">
                    <div
                        class="h-full rounded-full ${barColor}"
                        style="width:${barWidth}%">
                    </div>
                </div>

                <p class="mt-1 text-xs text-slate-400">
                    Expected: ${item.expected.toFixed(2)} ${item.unit}
                    | Usage: ${percentage.toFixed(1)}%
                </p>

                ${isExcess ? `
                    <p class="mt-1 text-xs font-semibold text-red-600">
                        ⚠ Extra Usage: ${extra.toFixed(2)} ${item.unit}
                        (${excessPercentage.toFixed(1)}% above standard)
                    </p>
                ` : `
                    <p class="mt-1 text-xs font-medium text-green-600">
                        ✓ Within expected material usage
                    </p>
                `}

            </div>
        `;

    }).join("");
}



function renderMachineStatus(machines) {

    const container = document.getElementById(
        "machineStatusContainer"
    );

    if (!container) return;

    if (!machines || machines.length === 0) {
        container.innerHTML = `
            <p class="text-sm text-slate-400">
                No active machines found.
            </p>
        `;
        return;
    }

    container.innerHTML = machines.map(machine => {

        const status = (machine.status || "unknown").toLowerCase();

        const styles = {
            running: {
                color: "text-emerald-600",
                bg: "bg-emerald-500",
                label: "Running"
            },
            maintenance: {
                color: "text-amber-600",
                bg: "bg-amber-500",
                label: "Maintenance"
            },
            stopped: {
                color: "text-red-600",
                bg: "bg-red-500",
                label: "Stopped"
            }
        };

        const style = styles[status] || {
            color: "text-slate-500",
            bg: "bg-slate-400",
            label: status
        };

        const name = String(machine.name || "Unknown Machine")
            .replace(/[&<>"']/g, char => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            })[char]);

        return `
            <div class="flex items-center justify-between gap-3">

                <div class="flex items-center gap-3 min-w-0">
                    <span class="h-3 w-3 shrink-0 rounded-full ${style.bg}">
                    </span>

                    <span class="truncate text-sm font-medium text-slate-700">
                        ${name}
                    </span>
                </div>

                <span class="shrink-0 text-sm font-semibold ${style.color}">
                    ${style.label}
                </span>

            </div>
        `;

    }).join("");
}


    async function fetchReport(endpoint) {
        const response = await fetch(`${apiBase}${endpoint}`, {
            headers: getHeaders()
        });

        const data = await response.json();

        if (!response.ok || data.success === false) {
            throw new Error(data.message || "Report loading failed");
        }

        return data;
    }

    async function loadKpis() {
        try {
            const [
                invoicesData,
                ordersData,
                productionData,
                wastageData,
                machinesData
            ] = await Promise.all([
                fetchReport("/invoices"),
                fetchReport("/orders"),
                fetchReport("/reports/production"),
                fetchReport("/reports/wastage"),
                fetchReport("/reports/machines")
            ]);

            // Revenue: only paid invoices
            const paidRevenue = (invoicesData.invoices || [])
                .filter(invoice => invoice.status === "paid")
                .reduce((total, invoice) => {
                    return total + Number(invoice.total || 0);
                }, 0);

                renderRevenueChart(invoicesData.invoices || []);

            document.getElementById("revenueKpi").textContent =
                formatCurrency(paidRevenue);

            // Total orders
            document.getElementById("ordersKpi").textContent =
                ordersData.count ?? (ordersData.orders || []).length;

            // Production efficiency
renderProductionChart(productionData.report?.productions || []);

renderMaterialUsage(productionData.report?.productions || []);

renderMachineStatus(
    machinesData.report?.machines || []
);

            const efficiency =
                productionData.report?.summary?.productionEfficiency || 0;

            document.getElementById("productionKpi").textContent =
                `${efficiency}%`;

            // Estimated wastage loss
            const wastageLoss =
                wastageData.report?.summary?.estimatedWastageLoss || 0;

            document.getElementById("profitKpi").textContent =
    "—";

        } catch (error) {
            console.error("Reports KPI Error:", error);
        }
    }

    loadKpis();

});
