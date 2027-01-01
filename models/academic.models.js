import db from "../config/db.js";

class Academic {
    static async create(classData) {
        const [result] = await db.execute(
            `INSERT INTO ACADEMIC_SETTING (
                CODE,ACADEMIC_CODE, NAME, ENGLISH_NAME,DESCRIPTION ,CREATED_BY
            ) VALUES (?, ?, ?, ?,?,?)`,
            [
                classData.Code,
                classData.AcademicCode,
                classData.Name,
                classData.NameEnglish,
                classData.Description,
                classData.CreatedBy,
            ]
        );
        return result.insertId;
    }

    static async findAll() {
        const queryJoinAtClass = `
            SELECT 
                ac.ID AS Id,
                ac.CODE AS Code ,
                ac.ACADEMIC_CODE AS AcademicCode ,
                ac.NAME AS Name,
                ac.ENGLISH_NAME AS NameEnglish,
                ac.DESCRIPTION AS Description,
                ac.CREATED_DATE AS CreatedAt,
                ac.UPDATED_DATE AS UpdatedAt,

                creator.USERNAME AS CreatedBy,
                updator.USERNAME AS UpdatedBy

            FROM ACADEMIC_SETTING ac

            -- Join with Users Table for Created By
            LEFT JOIN USERS creator ON ac.CREATED_BY = creator.ID
            LEFT JOIN USERS updator ON ac.UPDATED_BY = updator.ID
        `
        const [rows] = await db.execute(queryJoinAtClass);
        return rows;
    }

    // Get a class by ID
    static async findById(id) {
        const [rows] = await db.execute("SELECT * FROM CLASS WHERE ID = ?", [id]);
        return rows[0];
    }
    static async update(updatedBy,data) {
        await db.execute(
            `UPDATE ACADEMIC_SETTING SET 
                CODE = ?, ACADEMIC_CODE = ?, NAME = ?, ENGLISH_NAME = ?, DESCRIPTION = ? ,UPDATED_BY = ?
            WHERE ID = ?`,
            [
                data.Code,
                data.AcademicCode,
                data.Name,
                data.NameEnglish,
                data.Description,
                updatedBy,
                data.Id,
            ]
        );
    }

    // Delete a class
    static async delete(id) {
        await db.execute("DELETE FROM ACADEMIC_SETTING WHERE ID = ?", [id]);
    }
}

export default Academic;