
const mongoose = require("mongoose");

const orderItemSchema = new mongoose.Schema(
    {
        productName: {
            type: String,
            required: true,
            trim: true
        },

        quantity: {
            type: Number,
            required: true,
            min: 0.01
        },

        rate: {
            type: Number,
            required: true,
            min: 0
        },

        amount: {
            type: Number,
            required: true,
            min: 0
        }
    },
    { _id: false }
);

const orderSchema = new mongoose.Schema(
    {
        factory: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Factory",
            required: true
        },

        orderNumber: {
            type: String,
            required: true,
            trim: true
        },

        customerName: {
            type: String,
            required: true,
            trim: true
        },

        customerAddress: {
            type: String,
            trim: true,
            default: ""
        },

        items: {
            type: [orderItemSchema],
            required: true,
            validate: {
                validator: items => items.length > 0,
                message: "Order must contain at least one item."
            }
        },

        subtotal: {
            type: Number,
            required: true,
            min: 0
        },

        gstRate: {
            type: Number,
            default: 0,
            min: 0,
            max: 100
        },

        gstAmount: {
            type: Number,
            default: 0,
            min: 0
        },

        total: {
            type: Number,
            required: true,
            min: 0
        },

        paymentStatus: {
            type: String,
            enum: ["pending", "paid", "overdue"],
            default: "pending"
        },

        deliveryStatus: {
            type: String,
            enum: [
                "pending",
                "in-production",
                "dispatched",
                "delivered",
                "cancelled"
            ],
            default: "pending"
        },

        expectedDeliveryDate: {
            type: Date,
            default: null
        },

        notes: {
            type: String,
            trim: true,
            default: ""
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        }
    },
    {
        timestamps: true
    }
);

orderSchema.index(
    { factory: 1, orderNumber: 1 },
    { unique: true }
);

module.exports = mongoose.model("Order", orderSchema);
