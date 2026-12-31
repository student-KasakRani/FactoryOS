
const mongoose = require("mongoose");

const InventoryMovement = require("../models/InventoryMovement");
const RawMaterial = require("../models/RawMaterial");
const Machine = require("../models/Machine");
const Production = require("../models/Production");

const VALID_MOVEMENT_TYPES = [
    "purchase_in",
    "production_out",
    "wastage_out",
    "manual_in",
    "manual_out",
    "adjustment"
];

const VALID_REFERENCE_TYPES = [
    "purchase",
    "production",
    "manual",
    "adjustment"
];

// ===============================
// CREATE INVENTORY MOVEMENT
// ===============================
const createInventoryMovement = async (req, res) => {
    const session = await mongoose.startSession();

    try {
        const {
            rawMaterialId,
            movementType,
            quantity,
            referenceType,
            referenceId,
            machineId,
            productionId,
            reason,
            notes
        } = req.body;

        const factoryId = req.user.factoryId;

        if (!factoryId) {
            return res.status(400).json({
                success: false,
                message: "User is not assigned to a factory."
            });
        }

        if (
            !rawMaterialId ||
            !movementType ||
            quantity === undefined ||
            quantity === null ||
            quantity === "" ||
            !referenceType
        ) {
            return res.status(400).json({
                success: false,
                message: "Raw material, movement type, quantity and reference type are required."
            });
        }

        if (!mongoose.isValidObjectId(rawMaterialId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid raw material ID."
            });
        }

        if (!VALID_MOVEMENT_TYPES.includes(movementType)) {
            return res.status(400).json({
                success: false,
                message: "Invalid movement type."
            });
        }

        if (!VALID_REFERENCE_TYPES.includes(referenceType)) {
            return res.status(400).json({
                success: false,
                message: "Invalid reference type."
            });
        }

      if (movementType === "production_out") {
    return res.status(400).json({
        success: false,
        message:
            "Production stock deduction is automatic. Complete production to deduct stock."
    });
}

        const numericQuantity = Number(quantity);

        if (!Number.isFinite(numericQuantity)) {
            return res.status(400).json({
                success: false,
                message: "Quantity must be a valid number."
            });
        }

        if (movementType === "adjustment") {
            if (numericQuantity === 0) {
                return res.status(400).json({
                    success: false,
                    message: "Adjustment quantity cannot be zero."
                });
            }
        } else if (numericQuantity <= 0) {
            return res.status(400).json({
                success: false,
                message: "Quantity must be greater than zero."
            });
        }

        if (referenceId && !mongoose.isValidObjectId(referenceId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid reference ID."
            });
        }

        if (machineId && !mongoose.isValidObjectId(machineId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid machine ID."
            });
        }

        if (productionId && !mongoose.isValidObjectId(productionId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid production ID."
            });
        }

        let movementId = null;

        await session.withTransaction(async () => {

            const rawMaterial = await RawMaterial.findOne({
                _id: rawMaterialId,
                factory: factoryId,
                isActive: true
            }).session(session);

            if (!rawMaterial) {
                const error = new Error("RAW_MATERIAL_NOT_FOUND");
                throw error;
            }

            let machine = null;

            if (machineId) {
                machine = await Machine.findOne({
                    _id: machineId,
                    factory: factoryId,
                    isActive: true
                }).session(session);

                if (!machine) {
                    throw new Error("MACHINE_NOT_FOUND");
                }
            }

            let production = null;

            if (productionId) {
                production = await Production.findOne({
                    _id: productionId,
                    factory: factoryId
                }).session(session);

                if (!production) {
                    throw new Error("PRODUCTION_NOT_FOUND");
                }
            }

            const previousStock = rawMaterial.currentStock;

            let stockChange = 0;

            if (
                movementType === "purchase_in" ||
                movementType === "manual_in"
            ) {
                stockChange = numericQuantity;
            } else if (
                movementType === "production_out" ||
                movementType === "wastage_out" ||
                movementType === "manual_out"
            ) {
                stockChange = -numericQuantity;
            } else if (movementType === "adjustment") {
                stockChange = numericQuantity;
            }

            const currentStock = previousStock + stockChange;

            if (currentStock < 0) {
                throw new Error("INSUFFICIENT_STOCK");
            }

            // Atomic stock update with concurrency protection
            const updatedMaterial = await RawMaterial.findOneAndUpdate(
                {
                    _id: rawMaterialId,
                    factory: factoryId,
                    isActive: true,
                    currentStock: previousStock
                },
                {
                    $inc: {
                        currentStock: stockChange
                    }
                },
                {
                    new: true,
                    runValidators: true,
                    session
                }
            );

            if (!updatedMaterial) {
                throw new Error("STOCK_CONFLICT");
            }

            // Create movement history in the same transaction
            const [movement] = await InventoryMovement.create(
                [
                    {
                        factory: factoryId,
                        rawMaterial: rawMaterial._id,
                        machine: machine ? machine._id : undefined,
                        production: production ? production._id : undefined,
                        movementType,
                        quantity:
                            movementType === "adjustment"
                                ? numericQuantity
                                : Math.abs(numericQuantity),
                        previousStock,
                        currentStock,
                        referenceType,
                        referenceId,
                        reason,
                        notes,
                        createdBy: req.user.id
                    }
                ],
                { session }
            );

            movementId = movement._id;
        });

        const movement = await InventoryMovement.findOne({
            _id: movementId,
            factory: factoryId
        }).populate([
            {
                path: "rawMaterial",
                select: "name materialCode unit currentStock unitCost"
            },
            {
                path: "machine",
                select: "name machineCode status"
            },
            {
                path: "production",
                select: "productName productionDate shift"
            },
            {
                path: "createdBy",
                select: "name email role"
            }
        ]);

        return res.status(201).json({
            success: true,
            message: "Inventory movement created successfully.",
            movement
        });

    } catch (error) {
        console.error("Create Inventory Movement Error:", error);

        const errorMessages = {
            RAW_MATERIAL_NOT_FOUND: [404, "Raw material not found."],
            MACHINE_NOT_FOUND: [404, "Machine not found."],
            PRODUCTION_NOT_FOUND: [404, "Production record not found."],
            INSUFFICIENT_STOCK: [400, "Insufficient stock."],
            STOCK_CONFLICT: [409, "Stock was updated by another request. Please retry."]
        };

        if (errorMessages[error.message]) {
            const [status, message] = errorMessages[error.message];

            return res.status(status).json({
                success: false,
                message
            });
        }

        return res.status(500).json({
            success: false,
            message: "Server error while creating inventory movement."
        });

    } finally {
        await session.endSession();
    }
};


// ===============================
// GET INVENTORY MOVEMENTS
// ===============================
const getInventoryMovements = async (req, res) => {
    try {
        const factoryId = req.user.factoryId;

        if (!factoryId) {
            return res.status(400).json({
                success: false,
                message: "User is not assigned to a factory."
            });
        }

        const { rawMaterialId, movementType } = req.query;

        const filter = {
            factory: factoryId
        };

        if (rawMaterialId) {
            if (!mongoose.isValidObjectId(rawMaterialId)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid raw material ID."
                });
            }

            filter.rawMaterial = rawMaterialId;
        }

        if (movementType) {
            if (!VALID_MOVEMENT_TYPES.includes(movementType)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid movement type."
                });
            }

            filter.movementType = movementType;
        }

        const movements = await InventoryMovement.find(filter)
            .populate(
                "rawMaterial",
                "name materialCode unit currentStock"
            )
            .populate(
                "createdBy",
                "name email role"
            )

            .populate(
    "machine",
    "name machineCode status"
)
.populate(
    "production",
    "productName productionDate shift"
)
            .sort({ createdAt: -1 });

        return res.json({
            success: true,
            count: movements.length,
            movements
        });

    } catch (error) {
        console.error("Get Inventory Movements Error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error while fetching inventory movements."
        });
    }
};


// ===============================
// GET MOVEMENT BY ID
// ===============================
const getInventoryMovementById = async (req, res) => {
    try {
        const factoryId = req.user.factoryId;

        if (!factoryId) {
            return res.status(400).json({
                success: false,
                message: "User is not assigned to a factory."
            });
        }

        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid movement ID."
            });
        }

        const movement = await InventoryMovement.findOne({
            _id: req.params.id,
            factory: factoryId
        })
            .populate(
                "rawMaterial",
                "name materialCode unit currentStock"
            )
            .populate(
                "createdBy",
                "name email role"
            );

        if (!movement) {
            return res.status(404).json({
                success: false,
                message: "Inventory movement not found."
            });
        }

        return res.json({
            success: true,
            movement
        });

    } catch (error) {
        console.error("Get Inventory Movement Error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error while fetching inventory movement."
        });
    }
};


module.exports = {
    createInventoryMovement,
    getInventoryMovements,
    getInventoryMovementById
};
