import pool from '../config/db.js';

class Department {
  static async create(data) {
    const dataSent = data.body
    const createdBy = data.audit.CreatedBy
    const [result] = await pool.query('INSERT INTO DEPARTMENTS (CODE, NAME, NAME_ENGLISH, DESCRIPTION, CREATED_BY) VALUES (?,?,?,?,?) ', [
      dataSent.Code,dataSent.Name, dataSent.NameEnglish, dataSent.Description, createdBy
    ]);
    return result.insertId;
  }

  static async findById(id) {
    const [rows] = await pool.query('SELECT * FROM DEPARTMENTS WHERE ID = ?', [id]);
    return rows[0];
  }

  static async update(id, data) {
    const dataSent = data.body
    const updatedBy = data.audit.UpdatedBy
    const [rows] = await pool.query('UPDATE DEPARTMENTS SET CODE=?, NAME=?, NAME_ENGLISH=?, DESCRIPTION=?, UPDATED_BY=? WHERE ID = ?', [
      dataSent.Code, dataSent.Name,dataSent.NameEnglish,dataSent.Description,updatedBy , id]);
    return rows.insertId;
  }

  static async delete(id) {
    await pool.query('DELETE FROM DEPARTMENTS WHERE ID = ?', [id]);
  }

  static async findAll() {
    const query = `
      SELECT
        d.ID as Id,
        d.CODE as Code,
          d.NAME as Name,
          d.NAME_ENGLISH as NameEnglish,
          d.DESCRIPTION as Description,
          d.CREATED_DATE as CreatedAt,
          d.UPDATED_DATE as UpdatedAt,
          uc.USERNAME as CreatedBy,
          uu.USERNAME as UpdatedBy
      FROM DEPARTMENTS d
      LEFT JOIN USERS uc ON d.CREATED_BY = uc.ID
      LEFT JOIN USERS uu ON d.UPDATED_BY = uu.ID
    `
    const [rows] = await pool.query(query);
    return rows;
  }
}

export default Department;