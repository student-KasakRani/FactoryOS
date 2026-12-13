
const Order = require("../models/Order");

// CREATE ORDER
const createOrder = async (req, res) => {
    try {
       const {
    orderNumber,
    customerName,
    customerAddress,
    items,
    gstRate,
    paymentStatus,
    deliveryStatus,
    expectedDeliveryDate,
    notes
} = req.body;

        if (!req.user.factoryId) {
            return res.status(400).json({
                success: false,
                message: "Your account is not linked to a factory."
            });
        }

        if (
            !orderNumber ||
            !customerName ||
            !Array.isArray(items) ||
            items.length === 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide order number, customer name and items."
            });
        }

        const calculatedItems = items.map(item => {
            const quantity = Number(item.quantity);
            const rate = Number(item.rate);

            if (
                typeof item.productName !== "string" ||
                !item.productName.trim() ||
                !Number.isFinite(quantity) ||
                quantity <= 0 ||
                !Number.isFinite(rate) ||
                rate < 0
            ) {
                throw new Error("Invalid product name, quantity or rate.");
            }

            return {
                productName: item.productName.trim(),
                quantity,
                rate,
                amount: Math.round(quantity * rate * 100) / 100
            };
        });

        const taxRate = gstRate === undefined ? 0 : Number(gstRate);

        if (
            !Number.isFinite(taxRate) ||
            taxRate < 0 ||
            taxRate > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "GST rate must be between 0 and 100."
            });
        }

        const subtotal = Math.round(
            calculatedItems.reduce((sum, item) => sum + item.amount, 0) * 100
        ) / 100;

        const gstAmount = Math.round(subtotal * taxRate) / 100;

        const total = Math.round(
            (subtotal + gstAmount) * 100
        ) / 100;

        let deliveryDate = null;

        if (expectedDeliveryDate) {
            deliveryDate = new Date(expectedDeliveryDate);

            if (Number.isNaN(deliveryDate.getTime())) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid expected delivery date."
                });
            }
        }

        const order = await Order.create({
            factory: req.user.factoryId,
            orderNumber: orderNumber.trim(),
            customerName: customerName.trim(),
            customerAddress,
            items: calculatedItems,
            gstRate: taxRate,
subtotal,
gstAmount,
total,
paymentStatus: paymentStatus || "pending",
deliveryStatus: deliveryStatus || "pending",
expectedDeliveryDate: deliveryDate,
            notes,
            createdBy: req.user._id
        });

        return res.status(201).json({
            success: true,
            message: "Order created successfully.",
            order
        });

    } catch (error) {
        console.error("Create Order Error:", error.message);

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "This order number already exists for your factory."
            });
        }

        if (
            error.name === "ValidationError" ||
            error.message.startsWith("Invalid product")
        ) {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to create order."
        });
    }
};

// GET ALL ORDERS
const getOrders = async (req, res) => {
    try {
        if (!req.user.factoryId) {
            return res.status(400).json({
                success: false,
                message: "Your account is not linked to a factory."
            });
        }

        const orders = await Order.find({
            factory: req.user.factoryId
        })
            .populate("createdBy", "name email")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: orders.length,
            orders
        });

    } catch (error) {
        console.error("Get Orders Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch orders."
        });
    }
};

// UPDATE ORDER
const updateOrder = async (req, res) => {
    try {
        if (!req.user.factoryId) {
            return res.status(400).json({
                success: false,
                message: "Your account is not linked to a factory."
            });
        }

        const order = await Order.findOne({
            _id: req.params.id,
            factory: req.user.factoryId
        });

        if (!order) {
            return res.status(404).json({
                success: false,
                message: "Order not found."
            });
        }

        const {
            customerName,
            customerAddress,
            items,
            gstRate,
            paymentStatus,
            deliveryStatus,
            expectedDeliveryDate,
            notes
        } = req.body;

        if (customerName !== undefined) {
            if (typeof customerName !== "string" || !customerName.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Customer name cannot be empty."
                });
            }

            order.customerName = customerName.trim();
        }

        if (customerAddress !== undefined) {
            order.customerAddress = customerAddress;
        }

        if (notes !== undefined) {
            order.notes = notes;
        }

        if (paymentStatus !== undefined) {
            if (!["pending", "paid", "overdue"].includes(paymentStatus)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid payment status."
                });
            }

            order.paymentStatus = paymentStatus;
        }

        if (deliveryStatus !== undefined) {
            if (
                ![
                    "pending",
                    "in-production",
                    "dispatched",
                    "delivered",
                    "cancelled"
                ].includes(deliveryStatus)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid delivery status."
                });
            }

            order.deliveryStatus = deliveryStatus;
        }

        if (expectedDeliveryDate !== undefined) {
            if (expectedDeliveryDate === null || expectedDeliveryDate === "") {
                order.expectedDeliveryDate = null;
            } else {
                const date = new Date(expectedDeliveryDate);

                if (Number.isNaN(date.getTime())) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid expected delivery date."
                    });
                }

                order.expectedDeliveryDate = date;
            }
        }

        if (items !== undefined || gstRate !== undefined) {
            const updatedItems = items === undefined
                ? order.items.map(item => ({
                    productName: item.productName,
                    quantity: item.quantity,
                    rate: item.rate
                }))
                : items;

            if (!Array.isArray(updatedItems) || updatedItems.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: "An order must contain at least one item."
                });
            }

            const calculatedItems = updatedItems.map(item => {
                const quantity = Number(item.quantity);
                const rate = Number(item.rate);

                if (
                    typeof item.productName !== "string" ||
                    !item.productName.trim() ||
                    !Number.isFinite(quantity) ||
                    quantity <= 0 ||
                    !Number.isFinite(rate) ||
                    rate < 0
                ) {
                    throw new Error("Invalid product name, quantity or rate.");
                }

                return {
                    productName: item.productName.trim(),
                    quantity,
                    rate,
                    amount: Math.round(quantity * rate * 100) / 100
                };
            });

            const taxRate = gstRate === undefined
                ? order.gstRate
                : Number(gstRate);

            if (
                !Number.isFinite(taxRate) ||
                taxRate < 0 ||
                taxRate > 100
            ) {
                return res.status(400).json({
                    success: false,
                    message: "GST rate must be between 0 and 100."
                });
            }

            const subtotal = Math.round(
                calculatedItems.reduce((sum, item) => sum + item.amount, 0) * 100
            ) / 100;

            order.items = calculatedItems;
            order.gstRate = taxRate;
            order.subtotal = subtotal;
            order.gstAmount = Math.round(subtotal * taxRate) / 100;
            order.total = Math.round(
                (order.subtotal + order.gstAmount) * 100
            ) / 100;
        }

        await order.save();

        return res.status(200).json({
            success: true,
            message: "Order updated successfully.",
            order
        });

    } catch (error) {
        console.error("Update Order Error:", error.message);

        if (
            error.name === "ValidationError" ||
            error.message.startsWith("Invalid product")
        ) {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to update order."
        });
    }
};

// DELETE ORDER
const deleteOrder = async (req, res) => {
    try {
        if (!req.user.factoryId) {
            return res.status(400).json({
                success: false,
                message: "Your account is not linked to a factory."
            });
        }

        const order = await Order.findOneAndDelete({
            _id: req.params.id,
            factory: req.user.factoryId
        });

        if (!order) {
            return res.status(404).json({
                success: false,
                message: "Order not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Order deleted successfully."
        });

    } catch (error) {
        console.error("Delete Order Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to delete order."
        });
    }
};

module.exports = {
    createOrder,
    getOrders,
    updateOrder,
    deleteOrder
};
