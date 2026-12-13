document.addEventListener("DOMContentLoaded", () => {
    // LOCAL DEVELOPMENT API
    const API_BASE = "https://factoryos-backend-4lrw.onrender.com/api";

    // HTML ELEMENTS
    const tableBody = document.getElementById("employeesTableBody");
    const searchInput = document.getElementById("employeeSearch");
    const addEmployeeBtn = document.getElementById("addEmployeeBtn");

    const totalEmployeesEl = document.getElementById("totalEmployees");
    const presentCountEl = document.getElementById("presentCount");
    const onLeaveCountEl = document.getElementById("onLeaveCount");
    const absentCountEl = document.getElementById("absentCount");

    const chartCanvas = document.getElementById("attendanceChart");

    let employees = [];
    let attendanceChart = null;

    // -----------------------------
    // AUTHENTICATION & API
    // -----------------------------

    function getToken() {
        return (
            localStorage.getItem("token") ||
            localStorage.getItem("accessToken")
        );
    }

    async function apiRequest(endpoint, options = {}) {
        const token = getToken();

        if (!token) {
            throw new Error(
                "Login session nahi mili. Pehle FactoryOS mein login karo."
            );
        }

        const headers = {
            Accept: "application/json",
            ...(options.headers || {}),
            Authorization: `Bearer ${token}`
        };

        if (options.body) {
            headers["Content-Type"] = "application/json";
        }

        let response;

        try {
            response = await fetch(`${API_BASE}${endpoint}`, {
                ...options,
                headers
            });
        } catch (error) {
            throw new Error(
                "Backend se connection nahi ho raha. Check karo ki server.js chal raha hai."
            );
        }

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            if (response.status === 401 || response.status === 403) {
                throw new Error(
                    data.message ||
                    "Session expire hai ya tumhare account ko permission nahi hai."
                );
            }

            throw new Error(
                data.message || `Request failed (${response.status}).`
            );
        }

        return data;
    }

    function showMessage(message) {
        window.alert(message);
    }

    function titleCase(value) {
        if (!value) return "—";

        return String(value)
            .replaceAll("_", " ")
            .replace(/\b\w/g, letter => letter.toUpperCase());
    }

    function createCell(text, className = "px-6 py-4") {
        const cell = document.createElement("td");
        cell.className = className;
        cell.textContent = text ?? "—";
        return cell;
    }

    function getStatusClasses(status) {
        switch (status) {
            case "active":
                return "bg-green-100 text-green-700";

            case "inactive":
                return "bg-red-100 text-red-700";

            case "on_leave":
                return "bg-yellow-100 text-yellow-700";

            default:
                return "bg-slate-100 text-slate-700";
        }
    }

    // -----------------------------
    // LOAD EMPLOYEES
    // -----------------------------

    async function loadEmployees() {
        if (tableBody) {
            tableBody.replaceChildren();

            const row = document.createElement("tr");
            const cell = createCell(
                "Loading employees...",
                "px-6 py-8 text-center text-slate-500"
            );

            cell.colSpan = 4;
            row.appendChild(cell);
            tableBody.appendChild(row);
        }

        try {
            const data = await apiRequest("/employees");

            employees = Array.isArray(data.employees)
                ? data.employees
                : [];

            renderEmployees();
            updateTotalEmployees();
        } catch (error) {
            console.error("Load employees error:", error);

            if (tableBody) {
                tableBody.replaceChildren();

                const row = document.createElement("tr");
                const cell = createCell(
                    error.message,
                    "px-6 py-8 text-center text-red-600"
                );

                cell.colSpan = 4;
                row.appendChild(cell);
                tableBody.appendChild(row);
            }

            if (totalEmployeesEl) {
                totalEmployeesEl.textContent = "—";
            }
        }
    }

    // -----------------------------
    // RENDER EMPLOYEE TABLE
    // -----------------------------

    function renderEmployees() {
        if (!tableBody) return;

        const query = searchInput?.value.trim().toLowerCase() || "";

        const filteredEmployees = employees.filter(employee => {
            const searchableText = [
                employee.name,
                employee.employeeId,
                employee.email,
                employee.department,
                employee.designation,
                employee.currentShift,
                employee.status
            ]
                .filter(Boolean)
                .join(" ")
                .toLowerCase();

            return searchableText.includes(query);
        });

        tableBody.replaceChildren();

        if (filteredEmployees.length === 0) {
            const row = document.createElement("tr");

            const cell = createCell(
                query
                    ? "No matching employees found."
                    : "No employees found. Click Add Employee to create one.",
                "px-6 py-8 text-center text-slate-500"
            );

            cell.colSpan = 4;
            row.appendChild(cell);
            tableBody.appendChild(row);
            return;
        }

        filteredEmployees.forEach(employee => {
            const row = document.createElement("tr");

            row.className =
                "border-t border-slate-200 transition hover:bg-slate-50";

            // EMPLOYEE NAME AND ID
            const employeeCell = document.createElement("td");
            employeeCell.className = "px-6 py-4";

            const name = document.createElement("p");
            name.className = "font-medium text-slate-900";
            name.textContent = employee.name || "Unnamed Employee";

            const id = document.createElement("p");
            id.className = "mt-1 text-xs text-slate-500";
            id.textContent = employee.employeeId || "No employee ID";

            employeeCell.append(name, id);

            // DEPARTMENT
            const departmentCell = createCell(
                employee.department || "Other",
                "px-6 py-4 text-slate-700"
            );

            // SHIFT
            const shiftCell = createCell(
                titleCase(employee.currentShift),
                "px-6 py-4 text-center text-slate-700"
            );

            // ACCOUNT STATUS
            const statusCell = document.createElement("td");
            statusCell.className = "px-6 py-4 text-center";

            const badge = document.createElement("span");
            badge.className =
                `inline-block rounded-full px-3 py-1 text-xs font-medium ${
                    getStatusClasses(employee.status)
                }`;

            badge.textContent = titleCase(employee.status);
            statusCell.appendChild(badge);

            row.append(
                employeeCell,
                departmentCell,
                shiftCell,
                statusCell
            );

            tableBody.appendChild(row);
        });
    }

    function updateTotalEmployees() {
        if (totalEmployeesEl) {
            totalEmployeesEl.textContent = employees.length;
        }
    }
        // -----------------------------
    // ATTENDANCE ANALYTICS
    // -----------------------------

    async function loadAttendanceAnalytics() {
        try {
            const data = await apiRequest(
                "/employees/attendance/analytics"
            );

            const summary = data.summary || {};

            if (presentCountEl) {
                presentCountEl.textContent = summary.present ?? 0;
            }

            if (onLeaveCountEl) {
                onLeaveCountEl.textContent = summary.onLeave ?? 0;
            }

            if (absentCountEl) {
                absentCountEl.textContent = summary.absent ?? 0;
            }

            renderAttendanceChart(summary);
        } catch (error) {
            console.error("Attendance analytics error:", error);

            if (presentCountEl) presentCountEl.textContent = "—";
            if (onLeaveCountEl) onLeaveCountEl.textContent = "—";
            if (absentCountEl) absentCountEl.textContent = "—";

            if (attendanceChart) {
                attendanceChart.destroy();
                attendanceChart = null;
            }
        }
    }

    // -----------------------------
    // LIGHT-THEME ATTENDANCE CHART
    // -----------------------------

    function renderAttendanceChart(summary) {
        if (!chartCanvas || typeof Chart === "undefined") {
            console.error("Attendance chart canvas ya Chart.js nahi mila.");
            return;
        }

        if (attendanceChart) {
            attendanceChart.destroy();
        }

        attendanceChart = new Chart(chartCanvas, {
            type: "bar",

            data: {
                labels: ["Present", "Absent", "On Leave"],

                datasets: [{
                    label: "Attendance records (last 7 days)",

                    data: [
                        summary.present ?? 0,
                        summary.absent ?? 0,
                        summary.onLeave ?? 0
                    ],

                    backgroundColor: [
                        "rgba(34, 197, 94, 0.75)",
                        "rgba(239, 68, 68, 0.75)",
                        "rgba(234, 179, 8, 0.75)"
                    ],

                    borderColor: [
                        "#16a34a",
                        "#dc2626",
                        "#ca8a04"
                    ],

                    borderWidth: 1,
                    borderRadius: 8
                }]
            },

            options: {
                responsive: true,
                maintainAspectRatio: false,

                plugins: {
                    legend: {
                        labels: {
                            color: "#475569"
                        }
                    }
                },

                scales: {
                    x: {
                        ticks: {
                            color: "#475569"
                        },
                        grid: {
                            color: "rgba(148, 163, 184, 0.15)"
                        }
                    },

                    y: {
                        beginAtZero: true,

                        ticks: {
                            color: "#475569",
                            precision: 0
                        },

                        grid: {
                            color: "rgba(148, 163, 184, 0.2)"
                        }
                    }
                }
            }
        });
    }

    // -----------------------------
    // ADD EMPLOYEE MODAL
    // -----------------------------

    function openAddEmployeeModal() {
        if (document.getElementById("employeeModal")) return;

        const modal = document.createElement("div");

        modal.id = "employeeModal";
        modal.className =
            "fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4";

        // Static HTML only. Employee input is rendered using textContent.
        modal.innerHTML = `
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="employeeModalTitle"
                class="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-xl">

                <div class="mb-6 flex items-center justify-between">
                    <h2 id="employeeModalTitle" class="text-2xl font-bold">
                        Add Employee
                    </h2>

                    <button
                        type="button"
                        id="closeEmployeeModal"
                        class="rounded-lg px-3 py-1 text-2xl text-slate-500 hover:bg-slate-100"
                        aria-label="Close">&times;</button>
                </div>

                <form id="employeeForm" class="grid grid-cols-1 gap-4 md:grid-cols-2">

                    <div>
                        <label for="employeeName" class="mb-2 block text-sm font-medium">
                            Full Name *
                        </label>
                        <input
                            id="employeeName"
                            name="name"
                            required
                            maxlength="100"
                            autocomplete="name"
                            class="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
                            placeholder="Employee name">
                    </div>

                    <div>
                        <label for="employeeIdInput" class="mb-2 block text-sm font-medium">
                            Employee ID *
                        </label>
                        <input
                            id="employeeIdInput"
                            name="employeeId"
                            required
                            maxlength="50"
                            class="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
                            placeholder="EMP004">
                    </div>

                    <div>
                        <label for="employeeEmail" class="mb-2 block text-sm font-medium">
                            Email *
                        </label>
                        <input
                            id="employeeEmail"
                            name="email"
                            type="email"
                            required
                            maxlength="254"
                            autocomplete="email"
                            class="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
                            placeholder="employee@example.com">
                    </div>

                    <div>
                        <label for="employeePassword" class="mb-2 block text-sm font-medium">
                            Temporary Password *
                        </label>
                        <input
                            id="employeePassword"
                            name="password"
                            type="password"
                            required
                            minlength="8"
                            maxlength="128"
                            autocomplete="new-password"
                            class="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
                            placeholder="At least 8 characters">
                    </div>

                    <div>
                        <label for="employeeDepartment" class="mb-2 block text-sm font-medium">
                            Department
                        </label>
                        <select
                            id="employeeDepartment"
                            name="department"
                            class="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-cyan-500">
                            <option value="Production">Production</option>
                            <option value="Inventory">Inventory</option>
                            <option value="Maintenance">Maintenance</option>
                            <option value="Accounts">Accounts</option>
                            <option value="Management">Management</option>
                            <option value="Quality">Quality</option>
                            <option value="Other">Other</option>
                        </select>
                    </div>

                    <div>
                        <label for="employeeDesignation" class="mb-2 block text-sm font-medium">
                            Designation
                        </label>
                        <input
                            id="employeeDesignation"
                            name="designation"
                            maxlength="100"
                            class="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-cyan-500"
                            placeholder="Production Operator">
                    </div>

                    <div>
                        <label for="employeePhone" class="mb-2 block text-sm font-medium">
                            Phone
                        </label>
                        <input
                            id="employeePhone"
                            name="phone"
                            type="tel"
                            maxlength="20"
                            autocomplete="tel"
                            class="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-cyan-500"
                            placeholder="Phone number">
                    </div>

                    <div>
                        <label for="employeeShift" class="mb-2 block text-sm font-medium">
                            Shift
                        </label>
                        <select
                            id="employeeShift"
                            name="currentShift"
                            class="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-cyan-500">
                            <option value="morning">Morning</option>
                            <option value="evening">Evening</option>
                            <option value="night">Night</option>
                        </select>
                    </div>

                    <div class="flex justify-end gap-3 pt-4 md:col-span-2">
                        <button
                            type="button"
                            id="cancelEmployeeModal"
                            class="rounded-xl border border-slate-300 px-5 py-3 text-slate-700 hover:bg-slate-100">
                            Cancel
                        </button>

                        <button
                            type="submit"
                            id="saveEmployeeBtn"
                            class="rounded-xl bg-cyan-600 px-5 py-3 font-semibold text-white hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-60">
                            Save Employee
                        </button>
                    </div>

                </form>
            </div>
        `;

        document.body.appendChild(modal);

        function closeModal() {
            document.removeEventListener("keydown", handleEscape);
            modal.remove();
        }

        function handleEscape(event) {
            if (event.key === "Escape" && document.body.contains(modal)) {
                closeModal();
            }
        }

        modal.querySelector("#closeEmployeeModal")
            .addEventListener("click", closeModal);

        modal.querySelector("#cancelEmployeeModal")
            .addEventListener("click", closeModal);

        modal.addEventListener("click", event => {
            if (event.target === modal) closeModal();
        });

        document.addEventListener("keydown", handleEscape);

        modal.querySelector("#employeeForm")
            .addEventListener("submit", async event => {
                event.preventDefault();

                const form = event.currentTarget;
                const saveButton = modal.querySelector("#saveEmployeeBtn");
                const formData = new FormData(form);

                const employeeData = Object.fromEntries(formData.entries());

                // Trim text fields, but do not change the password.
                Object.keys(employeeData).forEach(key => {
                    if (
                        key !== "password" &&
                        typeof employeeData[key] === "string"
                    ) {
                        employeeData[key] = employeeData[key].trim();
                    }
                });

                if (
                    !employeeData.name ||
                    !employeeData.employeeId ||
                    !employeeData.email ||
                    !employeeData.password
                ) {
                    showMessage("Please fill all required fields.");
                    return;
                }

                saveButton.disabled = true;
                saveButton.textContent = "Saving...";

                try {
                    const result = await apiRequest("/employees", {
                        method: "POST",
                        body: JSON.stringify(employeeData)
                    });

                    if (result.success === false) {
                        throw new Error(
                            result.message || "Employee create nahi hua."
                        );
                    }

                    closeModal();
                    showMessage("Employee created successfully.");

                    await Promise.all([
                        loadEmployees(),
                        loadAttendanceAnalytics()
                    ]);
                } catch (error) {
                    console.error("Create employee error:", error);

                    showMessage(error.message);

                    saveButton.disabled = false;
                    saveButton.textContent = "Save Employee";
                }
            });
    }

    // -----------------------------
    // EVENT LISTENERS
    // -----------------------------

    if (searchInput) {
        searchInput.addEventListener("input", renderEmployees);
    }

    if (addEmployeeBtn) {
        addEmployeeBtn.addEventListener("click", openAddEmployeeModal);
    }

    // -----------------------------
    // INITIAL LOAD
    // -----------------------------

    loadEmployees();
    loadAttendanceAnalytics();

    console.log("FactoryOS Employee module loaded.");
});