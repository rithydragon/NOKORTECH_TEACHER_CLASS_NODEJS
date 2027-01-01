import Academic from "../models/academic.models.js";
import { successResponse, errorResponse } from "../utils/response.utils.js";

// Create a new class
export const createAcademic = async (req, res) => {
    const createdBy = req.user.UserId; // Get the authenticated user's ID
    try {
        const classData = req.body;
        const classId = await Academic.create({...classData,CreatedBy:createdBy});
        successResponse(res, "Academic created successfully", { classId });

    } catch (error) {
        errorResponse(res, error.message);
    }
};

export const getAll = async (req, res) => {
    try {
        const assignments = await Academic.findAll();
        res.json(assignments);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Get a class by ID
export const getClassById = async (req, res) => {
    try {
        const classId = req.query.Id ?? req.body.Id;
        const classData = await Academic.findById(classId);
        if (!classData) {
            return errorResponse(res, "Academic not found", 404);
        }
        successResponse(res, "Academic fetched successfully", classData);
    } catch (error) {
        errorResponse(res, error.message);
    }
};

// Update a class
export const updateAcademic = async (req, res) => {
    try {
        const updatedBy = req.user.UserId
        const classId = req.query.Id ?? req.body.Id;
        await Academic.update(updatedBy,{Id: classId, ...(req.body)});
        successResponse(res, "Academic updated successfully");
    } catch (error) {
        errorResponse(res, error.message);
    }
};

// Delete a class
export const deleteAcademic = async (req, res) => {
    try {
        const id = req.query.Id ?? req.body.Id;
        await Academic.delete(id);
        successResponse(res, "Academic deleted successfully");
    } catch (error) {
        errorResponse(res, error.message);
    }
};