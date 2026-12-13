
const express = require("express");
const router = express.Router();

const {
    createInvoice,
    getInvoices
} = require("../controllers/invoiceController");

const { protect } = require("../middleware/authMiddleware");

// All invoice routes require login
router.use(protect);

// Create a new invoice
router.post("/", createInvoice);

// Get all invoices for the logged-in user's factory
router.get("/", getInvoices);

module.exports = router;
