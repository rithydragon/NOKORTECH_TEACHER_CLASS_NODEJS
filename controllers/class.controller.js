import Class from "../models/class.models.js";
import { successResponse, errorResponse } from "../utils/response.utils.js";

// Create a new class
export const createClass = async (req, res) => {
    const createdBy = req.user.UserId; // Get the authenticated user's ID
    try {
        const classData = req.body;
        const classId = await Class.create(classData);
        successResponse(res, "Class created successfully", { classId });

    } catch (error) {
        errorResponse(res, error.message);
    }
};

export const getAll = async (req, res) => {
    try {
        const assignments = await Class.findAll();
        res.json(assignments);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Get a class by ID
export const getClassById = async (req, res) => {
    try {
        const classId = req.query.Id ?? req.body.Id;
        const classData = await Class.findById(classId);
        if (!classData) {
            return errorResponse(res, "Class not found", 404);
        }
        successResponse(res, "Class fetched successfully", classData);
    } catch (error) {
        errorResponse(res, error.message);
    }
};

// Update a class
export const updateClass = async (req, res) => {
    try {
        const classId = req.query.Id ?? req.body.Id;
        const classData = req.body;
        await Class.update(classId, classData);
        successResponse(res, "Class updated successfully");
    } catch (error) {
        errorResponse(res, error.message);
    }
};

// Delete a class
export const deleteClass = async (req, res) => {
    try {
        const classId = req.query.Id ?? req.body.Id;
        await Class.delete(classId);
        successResponse(res, "Class deleted successfully");
    } catch (error) {
        errorResponse(res, error.message);
    }
};