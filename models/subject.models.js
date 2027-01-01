import db from '../config/db.js';

class Subject {
    // Find all subjects
    static async findAll() {
        let query = `
            SELECT 
            S.ID AS Id,
            S.CODE AS Code,
            S.NAME AS Name,
            S.NAME_ENGLISH AS NameEnglish,
            S.DESCRIPTION AS Description,
            S.STATUS AS Status,
            UC.USERNAME AS CreatedBy,
            UU.USERNAME AS UpdatedBy,
            S.CREATED_DATE AS CreatedAt,
            S.UPDATED_DATE AS UpdatedAt
        FROM 
            SUBJECTS S
        LEFT JOIN USERS UU ON S.UPDATED_BY = UU.ID
        LEFT JOIN USERS UC ON S.CREATED_BY = UC.ID
        `
        const [rows] = await db.query(query);
        return rows;
    }

    // Find a subject by ID
    static async findById(id) {
        const [rows] = await db.query('SELECT * FROM SUBJECTS WHERE ID = ?', [id]);
        return rows[0];
    }

    // Create a new subject
    static async create(data) {
        const [result] = await db.query(
            'INSERT INTO SUBJECTS (CODE, NAME, NAME_ENGLISH,STATUS, DESCRIPTION, CREATED_BY) VALUES (?, ?, ?, ?, ?, ?)',
            [data.Code,data.Name,data.NameEnglish,data.Status,data.Description,data.CreatedBy]
        );
        return result.insertId;
    }

    // Update an existing subject
    static async update(id, data) {
        console.log("data ------------- ", data)
        console.log("id ------------- ", id)
        const [result] = await db.query(
            'UPDATE SUBJECTS SET CODE = ?, NAME = ?, NAME_ENGLISH = ?,STATUS = ?, DESCRIPTION = ?, UPDATED_BY = ?, UPDATED_DATE = CURRENT_TIMESTAMP WHERE ID = ?',
            [data.Code,data.Name,data.NameEnglish,data.Status,data.Description,data.UpdatedBy, id]
        );
        return result.affectedRows > 0;
    }

    // Delete a subject by ID
    static async delete(id) {
        const [result] = await db.query('DELETE FROM SUBJECTS WHERE ID = ?', [id]);
        return result.affectedRows > 0;
    }

    // Search subjects by name or code
    static async search(query) {
        const [rows] = await db.query(
            'SELECT * FROM SUBJECTS WHERE NAME LIKE ? OR CODE LIKE ?',
            [`%${query}%`, `%${query}%`]
        );
        return rows;
    }
}

export default Subject;