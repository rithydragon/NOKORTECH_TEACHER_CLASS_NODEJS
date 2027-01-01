import db from "../config/db.js";

class Course {
    static async getCourseData() {
        const query = `
        SELECT 
            C.ID AS Id,
            C.CODE AS Code,
            C.TITLE AS Title,
            C.TITLE_ENGLISH AS TitleEnglish,
            C.DESCRIPTION AS Description,
            C.COST AS Cost,
            C.STATUS AS Status,
            C.PAY_STATUS AS PayStatus,
            C.LEVEL AS Level,
            C.START_DATE AS StartDate,
            C.END_DATE AS EndDate,
            UC.USERNAME AS CreatedBy,
            UU.USERNAME AS UpdatedBy,
            C.CREATED_DATE AS CreatedAt,
            C.UPDATED_DATE AS UpdatedAt
        FROM COURSES C
        LEFT JOIN USERS UU ON C.UPDATED_BY = UU.ID
        LEFT JOIN USERS UC ON C.CREATED_BY = UC.ID
        `
        try {
            const [rows] = await db.execute(query);
            return rows;
        } catch (error) {
            console.error("Error fetching courses:", error);
            throw new Error("Failed to fetch course data.");
        }
    }
    
    static async getCourseDatabyId(Id) {
        const query = `SELECT * FROM COURSES WHERE ID = ?`;
    
        try {
            const [rows] = await db.execute(query, [Id]); // Pass [Id] as a parameter
            return rows.length > 0 ? rows[0] : null; // Return the first row if found, otherwise null
        } catch (error) {
            console.error("Error fetching course by ID:", error);
            throw new Error("Failed to fetch course data.");
        }
    }

    static async create(course) {
        const sql = `
            INSERT INTO COURSES 
                (CODE, TITLE, TITLE_ENGLISH, DESCRIPTION, COST, STATUS, LEVEL, START_DATE, END_DATE, CREATED_BY) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
        
        const values = [
            course.Code, 
            course.Title, 
            course.TitleEnglish, 
            course.Description, 
            course.Cost, 
            course.Status, 
            course.Level, 
            course.StartDate, 
            course.EndDate, 
            course.CreatedBy
        ];

        try {
            const [result] = await db.query(sql, values);
            return result.insertId;
        } catch (error) {
            throw new Error(error.message);
        }
    }

    
    static async update(id,course) {
        const sql = `UPDATE COURSES SET CODE = ?, TITLE = ?, TITLE_ENGLISH = ?,COST = ?, STATUS = ?,LEVEL=?,START_DATE =? , END_DATE = ?, DESCRIPTION = ?, UPDATED_BY = ?, UPDATED_DATE = CURRENT_TIMESTAMP WHERE ID = ?`;
        const values = [
            course.Code, 
            course.Title, 
            course.TitleEnglish, 
            course.Cost, 
            course.Status, 
            course.Level, 
            course.StartDate, 
            course.EndDate, 
            course.Description, 
            course.UpdatedBy,
            id
        ];

        try {
            const [result] = await db.query(sql, values);
            return result.insertId;
        } catch (error) {
            throw new Error(error.message);
        }
    }

    static async delete (id) {
        const [result] = await db.execute(`DELETE FROM COURSES WHERE ID = ?`,[id])
        return result.affectedRows > 0;
    }
}

export default Course;
