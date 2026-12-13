
const express = require("express");
const router = express.Router();

const {
    createOrder,
    getOrders,
    updateOrder,
    deleteOrder
} = require("../controllers/orderController");

const { protect } = require("../middleware/authMiddleware");

// GET all orders
router.get("/", protect, getOrders);

// CREATE order
router.post("/", protect, createOrder);

// UPDATE order
router.put("/:id", protect, updateOrder);

// DELETE order
router.delete("/:id", protect, deleteOrder);

module.exports = router;
