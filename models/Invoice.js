const mongoose = require("mongoose");

const invoiceItemSchema = new mongoose.Schema(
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

const invoiceSchema = new mongoose.Schema(
    {
        factory: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Factory",
            required: true
        },

        invoiceNumber: {
            type: String,
            required: true,
            trim: true
        },

        customerName: {
            type: String,
            required: true,
            trim: true
        },

        customerGST: {
            type: String,
            trim: true,
            default: ""
        },

        customerAddress: {
            type: String,
            trim: true,
            default: ""
        },

        items: {
            type: [invoiceItemSchema],
            required: true,
            validate: {
                validator: items => items.length > 0,
                message: "Invoice must contain at least one item."
            }
        },

        gstRate: {
            type: Number,
            required: true,
            min: 0,
            max: 100
        },

        subtotal: {
            type: Number,
            required: true,
            min: 0
        },

        gstAmount: {
            type: Number,
            required: true,
            min: 0
        },

        total: {
            type: Number,
            required: true,
            min: 0
        },

        status: {
            type: String,
            enum: ["unpaid", "paid", "cancelled"],
            default: "unpaid"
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

invoiceSchema.index(
    { factory: 1, invoiceNumber: 1 },
    { unique: true }
);

module.exports = mongoose.model("Invoice", invoiceSchema);