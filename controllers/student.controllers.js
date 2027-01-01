
import Student from "../models/student.models.js";
import {
  getAuditFields,
  getCurrentUserId
} from "../middlewares/auth.middlewares.js";
// ==========================================
// COMMON HELPERS
// ==========================================

const getAuthenticatedUserId = (req) => {
  return req.user?.ID ?? req.user?.Id ?? req.user?.id ?? null;
};

const parseId = (value) => {
  const Id = Number(value);

  if (!Number.isSafeInteger(Id) || Id <= 0) {
    return null;
  }

  return Id;
};

const sendError = (res, error, message = "Internal server error") => {
  console.error(message, error);

  return res.status(500).json({
    Success: false,
    Message: message,
  });
};

// ==========================================
// POST /list
// GET ALL STUDENTS
// ==========================================

export const getAllStudents = async (req, res) => {
  try {
    const students = await Student.getAll(req.body || {});

    // Required response: array with TotalRecord in every row.
    return res.status(200).json(students);

  } catch (error) {
    return sendError(res, error, "Failed to retrieve students.");
  }
};

// ==========================================
// POST /get
// GET ONE STUDENT
// Returns [] when missing
// ==========================================

export const getStudentById = async (req, res) => {
  try {
    const Id = parseId(req.body?.Id);

    if (!Id) {
      return res.status(200).json([]);
    }

    const students = await Student.getById(Id);

    return res.status(200).json(students);

  } catch (error) {
    return sendError(res, error, "Failed to retrieve student.");
  }
};

// ==========================================
// POST /create
// CREATE STUDENT
// ==========================================

export const createStudent = async (req, res) => {
  try {
    const studentData = {
      ...req.audit.CreatedBy,
      ...req.audit.UpdatedBy,
      ...req.body,
      ...req.user.UserId
    };

    delete studentData.Id;

    const Id = await Student.create(studentData);

    return res.status(201).json({
      Success: true,
      Message: "Student created successfully.",
      Id,
    });

  } catch (error) {
    console.error(error);

    return res.status(500).json({
      Success: false,
      Message: error.message,
    });
  }
};

// ==========================================
// POST /update
// UPDATE STUDENT
// ==========================================

export const updateStudent = async (req, res) => {
  try {
    const Id = Number(req.body.Id);

    if (!Number.isSafeInteger(Id) || Id <= 0) {
      return res.status(400).json({
        Success: false,
        Message: "Valid student Id is required.",
      });
    }

    const audit = getAuditFields(req);

    const {
      Id: ignoredId,
      CreatedBy: ignoredCreatedBy,
      CreatedAt: ignoredCreatedAt,
      UpdatedBy: ignoredUpdatedBy,
      UpdatedAt: ignoredUpdatedAt,
      ...studentData
    } = req.body;

    await Student.update(Id, {
      ...studentData,
      ...audit,
    });

    return res.status(200).json({
      Success: true,
      Message: "Student updated successfully.",
      Id,
    });

  } catch (error) {
    console.error(error);

    return res.status(500).json({
      Success: false,
      Message: error.message,
    });
  }
};

// ==========================================
// POST /assign
// ASSIGN CLASS / COURSE / ACADEMIC / SEMESTER
// ==========================================

export const assignStudent = async (req, res) => {
  try {
    const Id = parseId(req.body?.Id);
    const UpdatedBy = getAuthenticatedUserId(req);

    if (!Id) {
      return res.status(400).json({
        Success: false,
        Message: "Valid student Id is required.",
      });
    }

    if (!UpdatedBy) {
      return res.status(401).json({
        Success: false,
        Message: "Authentication user not found.",
      });
    }

    const result = await Student.assign(Id, {
      ClassId: req.body.ClassId,
      CourseId: req.body.CourseId,
      DepartmentId: req.body.DepartmentId,
      AcademicId: req.body.AcademicId,
      SemesterId: req.body.SemesterId,
      UpdatedBy,
    });

    if (!result.affectedRows) {
      return res.status(404).json({
        Success: false,
        Message: "Student not found or no changes made.",
      });
    }

    return res.status(200).json({
      Success: true,
      Message: "Student assignment updated successfully.",
      Id,
    });

  } catch (error) {
    return sendError(res, error, "Failed to assign student.");
  }
};

// ==========================================
// GET /delete?Id=10
// DELETE ONE STUDENT
// Also supports Id=10,11,12
// ==========================================

export const deleteStudent = async (req, res) => {
  try {
    const rawId = req.query.Id;

    if (!rawId) {
      return res.status(400).json({
        Success: false,
        Message: "Student Id is required.",
      });
    }

    const ids = Array.isArray(rawId)
      ? rawId
      : String(rawId).split(",");

    const parsedIds = ids.map((value) => parseId(value.trim()));

    if (parsedIds.some((Id) => !Id)) {
      return res.status(400).json({
        Success: false,
        Message: "Invalid student Id.",
      });
    }

    if (parsedIds.length > 1) {
      const result = await Student.bulkDelete(parsedIds);

      return res.status(200).json({
        Success: true,
        Message: "Students deleted successfully.",
        DeletedCount: result.affectedRows,
      });
    }

    const result = await Student.delete(parsedIds[0]);

    return res.status(200).json({
      Success: true,
      Message: result.affectedRows
        ? "Student deleted successfully."
        : "Student not found.",
      DeletedCount: result.affectedRows,
    });

  } catch (error) {
    return sendError(res, error, "Failed to delete student.");
  }
};

// ==========================================
// GET /remove?Id=10,11,12
// BULK DELETE STUDENTS
// ==========================================

export const bulkDeleteStudents = async (req, res) => {
  try {
    const rawId = req.query.Id;

    if (!rawId) {
      return res.status(400).json({
        Success: false,
        Message: "Student Id list is required.",
      });
    }

    const ids = Array.isArray(rawId)
      ? rawId
      : String(rawId).split(",");

    const parsedIds = ids.map((value) => parseId(value.trim()));

    if (
      parsedIds.length === 0 ||
      parsedIds.some((Id) => !Id)
    ) {
      return res.status(400).json({
        Success: false,
        Message: "Invalid student Id list.",
      });
    }

    const result = await Student.bulkDelete(parsedIds);

    return res.status(200).json({
      Success: true,
      Message: "Students removed successfully.",
      DeletedCount: result.affectedRows,
    });

  } catch (error) {
    return sendError(res, error, "Failed to remove students.");
  }
};

// ==========================================
// POST /count
// COUNT STUDENTS
// ==========================================

export const countStudents = async (req, res) => {
  try {
    const TotalRecord = await Student.count(req.body || {});

    return res.status(200).json({
      TotalRecord,
    });

  } catch (error) {
    return sendError(res, error, "Failed to count students.");
  }
};

// ==========================================
// BACKWARD COMPATIBILITY ALIASES
// ==========================================

export const create = createStudent;
export const update = updateStudent;
export const getById = getStudentById;
export const deleteStudents = deleteStudent;
export const getAllStudents11 = getAllStudents;
