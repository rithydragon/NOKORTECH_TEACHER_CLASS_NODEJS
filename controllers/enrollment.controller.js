import Enrollment from "../models/enrollment.models.js";
import { successResponse, errorResponse } from "../utils/response.utils.js";
import mergeObjDeep from '../utils/mergeObjDeep.js'

const codePrefix = "ENR";

const generateCode = () => `${codePrefix}-${Date.now()}`;

const toDate = (value) => {
  if (value) return String(value).slice(0, 10);
  return new Date().toISOString().slice(0, 10);
};

export const list = async (req, res) => {
  try {
    const page = Number(req.body.page || req.query.page || 1);
    const limit = Number(
      req.body.size ||
      req.body.pageSize ||
      req.query.size ||
      req.query.pageSize ||
      10
    );

    const search = req.body.search || req.query.search || "";
    const status = req.body.status || req.query.status || "";

    const { rows, total } = await Enrollment.getAll({
    // const rows = await Enrollment.getAll({
      page,
      limit,
      search,
      status,
    });
    return res.json(rows);
  } catch (error) {
    return errorResponse(res, 500, error.message);
  }
};

// GET /api/enrollment/info?Id=  |  POST /api/enrollment/info { Id }
export const info = async (req, res) => {
  try {
    const id = req.body.Id || req.body.id || req.query.Id || req.query.id;
    if (!id) {
      return res.status(400).json({ success: false, message: "Enrollment ID is required" });
    }
    const enrollment = await Enrollment.getById(id);
    if (!enrollment) {
      return res.status(404).json({ success: false, message: "Enrollment not found" });
    }
    return res.status(200).json(enrollment)
  } catch (error) {
    console.error("Error fetching enrollment:", error);
    return errorResponse(res, 500, error.message);
  }
};

// POST /api/enrollment/options
export const options = async (req, res) => {
  try {
    const [Students, Classes, Courses] = await Promise.all([
      Enrollment.getStudentOptions(),
      Enrollment.getClassOptions(),
      Enrollment.getCourseOptions(),
    ]);
    return res.json({ success: true, Students, Classes, Courses });
  } catch (error) {
    console.error("Error loading enrollment options:", error);
    return errorResponse(res, 500, error.message);
  }
};

// POST /api/enrollment/create  { StudentId, ClassId, CourseId, EnrolledDate?, Status?, Note? }
export const create = async (req, res) => {
  const createdBy = req.user?.UserId || req.user?.id;
  try {
    const { StudentId, ClassId, CourseId } = req.body;

    if (!StudentId || !ClassId || !CourseId) {
      return res.status(400).json({ success: false, Message: "Student, Class and Course are required" });
    }

    const duplicate = await Enrollment.findDuplicate({ StudentId, ClassId, CourseId });
    if (duplicate) {
      return res.status(400).json({ success: false, Message: "Enrollment already exists for this student-class-course" });
    }

    const enrollmentId = await Enrollment.create({
      Code: generateCode(),
      StudentId,
      ClassId,
      CourseId,
      EnrolledDate: toDate(req.body.EnrolledDate),
      Status: req.body.Status || "Enrolled",
      Note: req.body.Note || null,
      CreatedBy: createdBy,
    });

    return res.status(201).json({ success: true, Message: "Enrollment created successfully", id: enrollmentId });
  } catch (error) {
    return errorResponse(res, 500, error.message);
  }
};

// POST /api/enrollment/update  { Id, StudentId, ClassId, CourseId, EnrolledDate?, Status?, Note? }
export const update = async (req, res) => {
  const updatedBy = req.user?.UserId
  const dataReq = req.body
  try {
    const id = req.body.Id || req.query.Id;
    if (!id) {
      return res.status(400).json({ success: false, Message: "Enrollment ID is required" });
    }

    const existing = await Enrollment.getById(id);
    if (!existing) {
      return res.status(404).json({ success: false, Message: "Enrollment not found" });
    }

    const { StudentId, ClassId, CourseId } = req.body;
    if (!StudentId || !ClassId || !CourseId) {
      return res.status(400).json({ success: false, Message: "Student, Class and Course are required" });
    }

    const duplicate = await Enrollment.findDuplicate({ StudentId, ClassId, CourseId, excludeId: id });
    if (duplicate) {
      return res.status(400).json({ success: false, Message: "Enrollment already exists for this student-class-course" });
    }

    await Enrollment.update(id, {
      StudentId,
      ClassId,
      CourseId,
      EnrolledDate: toDate(req.body.EnrolledDate),
      Status: dataReq.Status || existing.Status || "Enrolled",
      Description: dataReq.Description || null,
      UpdatedBy: updatedBy,
    });

    return res.json({ success: true, Message: "Enrollment updated successfully" });
  } catch (error) {
    console.error("Error updating enrollment:", error);
    return errorResponse(res, 500, error.message);
  }
};

// GET /api/enrollment/delete?Id=  |  POST /api/enrollment/delete { Id }
export const remove = async (req, res) => {
  try {
    const id = req.body?.Id || req.body?.id || req.query.Id || req.query.id;
    if (!id) {
      return res.status(400).json({ success: false, Message: "Enrollment ID is required" });
    }

    const existing = await Enrollment.getById(id);
    if (!existing) {
      return res.status(404).json({ success: false, Message: "Enrollment not found" });
    }

    await Enrollment.delete(id);
    return res.json({ success: true, Message: "Enrollment deleted successfully" });
  } catch (error) {
    console.error("Error deleting enrollment:", error);
    return errorResponse(res, 500, error.message);
  }
};