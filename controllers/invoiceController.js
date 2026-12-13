
const Invoice = require("../models/Invoice");

// CREATE INVOICE
const createInvoice = async (req, res) => {
    try {
        const {
            invoiceNumber,
            customerName,
            customerGST,
            customerAddress,
            items,
            gstRate
        } = req.body;

        // Check factory
        if (!req.user.factoryId) {
            return res.status(400).json({
                success: false,
                message: "Your account is not linked to a factory."
            });
        }

        // Validate required details
        if (
            !invoiceNumber ||
            !customerName ||
            !Array.isArray(items) ||
            items.length === 0 ||
            gstRate === undefined
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide invoice number, customer name, items and GST rate."
            });
        }

        // Calculate item amounts on the server
        const calculatedItems = items.map(item => {
            const quantity = Number(item.quantity);
            const rate = Number(item.rate);

            if (
                !item.productName ||
                !Number.isFinite(quantity) ||
                quantity <= 0 ||
                !Number.isFinite(rate) ||
                rate < 0
            ) {
                throw new Error("Invalid product name, quantity or rate.");
            }

            return {
                productName: item.productName,
                quantity,
                rate,
                amount: Math.round(quantity * rate * 100) / 100
            };
        });

        const taxRate = Number(gstRate);

        if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) {
            return res.status(400).json({
                success: false,
                message: "GST rate must be between 0 and 100."
            });
        }

        const subtotal = Math.round(
            calculatedItems.reduce((sum, item) => sum + item.amount, 0) * 100
        ) / 100;

        const gstAmount = Math.round(
            subtotal * taxRate
        ) / 100;

        const total = Math.round(
            (subtotal + gstAmount) * 100
        ) / 100;

        const invoice = await Invoice.create({
            factory: req.user.factoryId,
            invoiceNumber,
            customerName,
            customerGST,
            customerAddress,
            items: calculatedItems,
            gstRate: taxRate,
            subtotal,
            gstAmount,
            total,
            createdBy: req.user._id
        });

        return res.status(201).json({
            success: true,
            message: "Invoice created successfully.",
            invoice
        });

    } catch (error) {
        console.error("Create Invoice Error:", error.message);

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "This invoice number already exists for your factory."
            });
        }

        if (error.name === "ValidationError" || error.message.startsWith("Invalid product")) {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to create invoice."
        });
    }
};

// GET ALL INVOICES
const getInvoices = async (req, res) => {
    try {
        if (!req.user.factoryId) {
            return res.status(400).json({
                success: false,
                message: "Your account is not linked to a factory."
            });
        }

        const invoices = await Invoice.find({
            factory: req.user.factoryId
        })
            .populate("createdBy", "name email")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: invoices.length,
            invoices
        });

    } catch (error) {
        console.error("Get Invoices Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch invoices."
        });
    }
};

module.exports = {
    createInvoice,
    getInvoices
};
