import db from "../config/db.js";

class Class {
    // Create a new class
    static async create(classData) {
        const [result] = await db.execute(
            `INSERT INTO CLASS (
                CODE, COURSE_ID, INSTRUCTOR_ID, ROOM, SEMESTER, YEAR, TIME, 
                SCHEDULE, MAX_ENROLLMENT, STATUS, CREATED_BY
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                classData.code,
                classData.courseId,
                classData.instructorId,
                classData.room,
                classData.semester,
                classData.year,
                classData.time,
                classData.schedule,
                classData.maxEnrollment,
                classData.status,
                classData.createdBy,
            ]
        );
        return result.insertId;
    }

    // Get all classes
    static async findAll() {
        const queryJoinAtClass = `
            SELECT 
                cl.ID AS Id,
                cl.CODE AS Code ,
                cl.NAME AS Name ,
                cl.ROOM AS Room,
                cl.SEMESTER AS Semester,
                cl.YEAR AS Year,
                cl.TIME AS Time,
                cl.SCHEDULE AS Schedule,
                cl.MAX_ENROLLMENT AS MaxEnrollment,
                cl.STATUS AS Status,
                cl.START_DATE AS StartDate,
                cl.END_DATE AS EndDate,
                cl.CREATED_DATE AS CreatedAt,
                cl.UPDATED_DATE AS UpdatedAt,

                -- Course Details
                c.CODE AS CourseCode,
                c.TITLE AS CourseTitle,
                c.TITLE AS CourseTitleEnglish,
                c.STATUS AS CourseStatus,

                -- Instructor Details
                creator.NAME AS InstructorName,
                creator.NAME_ENGLISH AS InstructorNameEnglish,
                creator.CODE AS InstructorCode,

                -- Created By (User who created the class)
                creator.USERNAME AS CreatedBy,
                creator.USERNAME AS UpdatedBy

            FROM CLASS cl
            -- Join with Courses Table
            LEFT JOIN COURSES c ON cl.COURSE_ID = c.ID

            -- Join with Users Table for Created By
            LEFT JOIN USERS creator ON cl.CREATED_BY = creator.ID;

        `
        const [rows] = await db.execute(queryJoinAtClass);
        return rows;
    }

    // Get a class by ID
    static async findById(id) {
        const [rows] = await db.execute("SELECT * FROM CLASS WHERE ID = ?", [id]);
        return rows[0];
    }
    static async update(id, classData) {
        await db.execute(
            `UPDATE CLASS SET 
                CODE = ?, COURSE_ID = ?, INSTRUCTOR_ID = ?, ROOM = ?, SEMESTER = ?, 
                YEAR = ?, TIME = ?, SCHEDULE = ?, MAX_ENROLLMENT = ?, STATUS = ?, 
                UPDATED_BY = ?
             WHERE ID = ?`,
            [
                classData.code,
                classData.courseId,
                classData.instructorId,
                classData.room,
                classData.semester,
                classData.year,
                classData.time,
                classData.schedule,
                classData.maxEnrollment,
                classData.status,
                classData.updatedBy, // UpdatedBy field
                id,
            ]
        );
    }

    // Delete a class
    static async delete(id) {
        await db.execute("DELETE FROM CLASS WHERE ID = ?", [id]);
    }
}

export default Class;