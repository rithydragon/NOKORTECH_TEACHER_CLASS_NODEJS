
import db from "../config/db.js";
class Student {
  // ==========================================
  // CONFIGURATION
  // ==========================================

  static get sortFields() {
    return {
      Id: "s.ID",
      Code: "s.CODE",
      Code: "s.STUDENT_CODE",
      Name: "s.NAME",
      NameEnglish: "s.NAME_ENGLISH",
      Email: "s.EMAIL",
      Gender: "s.GENDER",
      DOB: "s.DOB",
      Status: "s.STATUS",
      CreatedAt: "s.CREATED_DATE",
      UpdatedAt: "s.UPDATED_DATE",
    };
  }

  static get searchableFields() {
    return [
      "s.NAME",
      "s.NAME_ENGLISH",
      "s.NAME_KH",
      "s.NAME_EN",
      "s.EMAIL",
      "s.CODE",
      "s.STUDENT_CODE",
      "s.FIRST_NAME",
      "s.LAST_NAME",
      "s.PHONE_NUMBER",
    ];
  }

  static get filterFields() {
    return {
      Gender: "s.GENDER",
      Status: "s.STATUS",
      ClassId: "s.CLASS_ID",
      CourseId: "s.COURSE_ID",
      DepartmentId: "s.DEPARTMENT_ID",
      AcademicId: "s.ACADEMIC_ID",
      SemesterId: "s.SEMESTER_ID",
    };
  }

  // ==========================================
  // DATA SENDER
  // ==========================================

  static normalizeDataSender(payload = {}) {
    const Pages = Math.max(
      1,
      Number.parseInt(
        payload.Pages ?? payload.Page ?? 1,
        10
      ) || 1
    );

    let Records = Number.parseInt(
      payload.Records ?? payload.PageSize ?? 10,
      10
    );

    const allowedRecords = [10, 20, 50, 100];

    if (!allowedRecords.includes(Records)) {
      Records = 10;
    }

    const OrderBy = String(
      payload.OrderBy || "CreatedAt"
    );

    const OrderDir =
      String(payload.OrderDir || "DESC").toUpperCase() === "ASC"
        ? "ASC"
        : "DESC";

    return {
      Pages,
      Records,
      Search: String(payload.Search || "").trim(),
      OrderBy,
      OrderDir,
      Offset: (Pages - 1) * Records,
    };
  }

  // ==========================================
  // BUILD WHERE CONDITIONS
  // ==========================================

  static buildWhere(payload = {}) {
    const conditions = [];
    const values = [];

    // Search
    const Search = String(payload.Search || "").trim();

    if (Search) {
      const searchConditions = this.searchableFields.map(
        (field) => `${field} LIKE ?`
      );

      conditions.push(`(${searchConditions.join(" OR ")})`);

      const searchValue = `%${Search}%`;

      values.push(
        ...this.searchableFields.map(() => searchValue)
      );
    }

    // Exact filters
    for (const [key, column] of Object.entries(this.filterFields)) {
      const value = payload[key];

      if (
        value !== undefined &&
        value !== null &&
        value !== ""
      ) {
        conditions.push(`${column} = ?`);
        values.push(value);
      }
    }

    // Date range
    if (payload.DateFrom) {
      conditions.push("DATE(s.CREATED_DATE) >= ?");
      values.push(payload.DateFrom);
    }

    if (payload.DateTo) {
      conditions.push("DATE(s.CREATED_DATE) <= ?");
      values.push(payload.DateTo);
    }

    // Student ID
    if (payload.Id !== undefined && payload.Id !== null) {
      conditions.push("s.ID = ?");
      values.push(payload.Id);
    }

    return {
      WhereSQL: conditions.length
        ? `WHERE ${conditions.join(" AND ")}`
        : "",
      Values: values,
    };
  }

  // ==========================================
  // SHARED SELECT QUERY
  // ==========================================

  static get baseSelect() {
    return `
      SELECT
        s.ID AS Id,
        s.CODE AS Code,
        -- s.STUDENT_CODE AS Code,

        s.NAME AS Name,
        s.NAME_ENGLISH AS NameEnglish,
        s.NAME_KH AS NameKhmer,
        s.NAME_EN AS NameEn,

        s.FIRST_NAME AS FirstName,
        s.LAST_NAME AS LastName,

        s.EMAIL AS Email,
        s.GENDER AS Gender,

        s.DOB AS DOB,
        s.POB AS POB,
        s.POD AS POD,
        s.ADDRESS AS Address,

        s.PHONE_NUMBER AS PhoneNumber,
        s.PHONE AS Phone,

        s.STATUS AS Status,
        s.REMARKS AS Remarks,

        s.CLASS_ID AS ClassId,
        c.CODE AS ClassName,

        s.COURSE_ID AS CourseId,
        co.TITLE AS CourseName,

        s.DEPARTMENT_ID AS DepartmentId,
        d.NAME AS DepartmentName,

        s.ACADEMIC_ID AS AcademicId,
        acad.NAME AS AcademicName,

        s.SEMESTER_ID AS SemesterId,
        sm.NAME AS SemesterName,

        -- Audit information
        uc.USERNAME AS CreatedBy,
        uc.GENDER AS CreatedByGender,
        uc.AVATAR AS CreatedByAvatar,
        s.CREATED_DATE AS CreatedAt,

        uu.USERNAME AS UpdatedBy,
        uu.GENDER AS UpdatedByGender,
        uu.AVATAR AS UpdatedByAvatar,
        s.UPDATED_DATE AS UpdatedAt,

        -- Attendance
        COALESCE(att.AttendanceCount, 0) AS AttendanceCount,
        att.AttendanceType,
        att.AttendanceDate,

        -- Scores
        COALESCE(sc.MidtermTotal, 0) AS MidtermTotal,
        COALESCE(sc.FinalTotal, 0) AS FinalTotal,
        COALESCE(sc.OverallTotal, 0) AS OverallTotal,
        COALESCE(sc.ScoreCount, 0) AS ScoreCount

      FROM STUDENTS s

      LEFT JOIN CLASS c
        ON s.CLASS_ID = c.ID

      LEFT JOIN COURSES co
        ON s.COURSE_ID = co.ID

      LEFT JOIN DEPARTMENTS d
        ON s.DEPARTMENT_ID = d.ID

      LEFT JOIN ACADEMIC_SETTING acad
        ON s.ACADEMIC_ID = acad.ID

      LEFT JOIN SEMESTER sm
        ON s.SEMESTER_ID = sm.ID

      LEFT JOIN USERS uc
        ON s.CREATED_BY = uc.ID

      LEFT JOIN USERS uu
        ON s.UPDATED_BY = uu.ID

      -- Aggregate attendance separately
      LEFT JOIN (
        SELECT
          sa.STUDENT_ID,
          COUNT(DISTINCT sa.ID) AS AttendanceCount,

          GROUP_CONCAT(
            DISTINCT at.NAME
            ORDER BY at.NAME
            SEPARATOR ', '
          ) AS AttendanceType,

          GROUP_CONCAT(
            DISTINCT sa.ATTENDANCE_DATE
            ORDER BY sa.ATTENDANCE_DATE
            SEPARATOR ', '
          ) AS AttendanceDate

        FROM STUDENT_ATTENDANCE sa

        LEFT JOIN ATTENDANCE_TYPES at
          ON sa.ATTENDANCE_TYPE_ID = at.ID

        GROUP BY sa.STUDENT_ID
      ) att
        ON s.ID = att.STUDENT_ID

      -- Aggregate scores separately
      LEFT JOIN (
        SELECT
          ss.STUDENT_ID,

          SUM(
            CASE
              WHEN ss.SUBJECT_ID IN (1, 3, 5)
              THEN ss.SCORE
              ELSE 0
            END
          ) AS MidtermTotal,

          SUM(
            CASE
              WHEN ss.SUBJECT_ID IN (2, 4, 6)
              THEN ss.SCORE
              ELSE 0
            END
          ) AS FinalTotal,

          SUM(ss.SCORE) AS OverallTotal,

          COUNT(ss.ID) AS ScoreCount

        FROM STUDENT_SCORE ss

        GROUP BY ss.STUDENT_ID
      ) sc
        ON s.ID = sc.STUDENT_ID
    `;
  }

  // ==========================================
  // AUDIT RESPONSE FORMAT
  // ==========================================

  static formatRows(rows = [], TotalRecord = 0) {
    return rows.map((row) => ({
      ...row,

      CreatedBy: row.CreatedBy ?? null,
      CreatedByGender: row.CreatedByGender ?? null,
      CreatedByAvatar: row.CreatedByAvatar ?? null,
      CreatedAt: row.CreatedAt ?? null,

      UpdatedBy: row.UpdatedBy ?? null,
      UpdatedByGender: row.UpdatedByGender ?? null,
      UpdatedByAvatar: row.UpdatedByAvatar ?? null,
      UpdatedAt: row.UpdatedAt ?? null,

      TotalRecord: Number(TotalRecord),
    }));
  }

  // ==========================================
  // GET ALL / PAGINATION
  // ==========================================

  static async getAll(payload = {}) {
    const dataSender = this.normalizeDataSender(payload);

    const {
      Records,
      Offset,
      OrderBy,
      OrderDir,
    } = dataSender;

    const { WhereSQL, Values } = this.buildWhere({
      ...payload,
      Search: dataSender.Search,
    });

    // Safe sorting
    const sortColumn =
      this.sortFields[OrderBy] || this.sortFields.CreatedAt;

    const countSQL = `
      SELECT COUNT(*) AS TotalRecord
      FROM STUDENTS s
      ${WhereSQL}
    `;

    const listSQL = `
      ${this.baseSelect}

      ${WhereSQL}

      ORDER BY ${sortColumn} ${OrderDir}, s.ID DESC

      LIMIT ? OFFSET ?
    `;

    const [[countRows], [rows]] = await Promise.all([
      db.query(countSQL, Values),

      db.query(listSQL, [
        ...Values,
        Records,
        Offset,
      ]),
    ]);

    const TotalRecord = Number(
      countRows[0]?.TotalRecord || 0
    );

    return this.formatRows(rows, TotalRecord);
  }

  // ==========================================
  // GET ALL STUDENTS
  // Backward compatibility
  // ==========================================

  static async getAllStudents(payload = {}) {
    return this.getAll(payload);
  }

  static async getAllSTUDENTS(payload = {}) {
    return this.getAll(payload);
  }

  // ==========================================
  // GET BY ID
  // Always returns array
  // ==========================================

  static async getById(id) {
    if (
      !Number.isSafeInteger(Number(id)) ||
      Number(id) <= 0
    ) {
      return [];
    }

    return this.getAll({
      Id: Number(id),
      Pages: 1,
      Records: 10,
      OrderBy: "Id",
      OrderDir: "ASC",
    });
  }

  // ==========================================
  // CREATE
  // ==========================================

  static async create(student) {
    const allowedFields = {
      CODE: student.Code,
      STUDENT_CODE: student.Code,

      NAME: student.Name,
      NAME_ENGLISH: student.NameEnglish,
      NAME_KH: student.NameKhmer,
      NAME_EN: student.NameEn,

      FIRST_NAME: student.FirstName,
      LAST_NAME: student.LastName,

      EMAIL: student.Email,
      GENDER: student.Gender,

      DOB: student.DOB,
      POB: student.POB,
      POD: student.POD,
      ADDRESS: student.Address,

      PHONE_NUMBER: student.PhoneNumber,
      PHONE: student.Phone,

      STATUS: student.Status,

      CLASS_ID: student.ClassId,
      COURSE_ID: student.CourseId,
      DEPARTMENT_ID: student.DepartmentId,
      ACADEMIC_ID: student.AcademicId,
      SEMESTER_ID: student.SemesterId,

      REMARKS: student.Remarks,

      CREATED_BY: student.CreatedBy,
    };

    const data = Object.fromEntries(
      Object.entries(allowedFields).filter(
        ([, value]) => value !== undefined
      )
    );
    // if (!data.EMAIL || !data.GENDER) {
    //   throw new Error("Email and Gender are required.");
    // }
    console.log("data student create ------------ ", data)
    if(data.EMAIL ==  student.Email) throw new Error("Duplicated email! Please use new one!")

    const [result] = await db.query(
      "INSERT INTO STUDENTS SET ?",
      [data]
    );

    return result.insertId;
  }

  // ==========================================
  // UPDATE
  // ==========================================

  static async update(id, student) {
    const allowedFields = {
      CODE: student.Code,
      STUDENT_CODE: student.Code,

      NAME: student.Name,
      NAME_ENGLISH: student.NameEnglish,
      NAME_KH: student.NameKhmer,
      NAME_EN: student.NameEn,

      FIRST_NAME: student.FirstName,
      LAST_NAME: student.LastName,

      EMAIL: student.Email,
      GENDER: student.Gender,

      DOB: student.DOB,
      POB: student.POB,
      POD: student.POD,
      ADDRESS: student.Address,

      PHONE_NUMBER: student.PhoneNumber,
      PHONE: student.Phone,

      STATUS: student.Status,

      CLASS_ID: student.ClassId,
      COURSE_ID: student.CourseId,
      DEPARTMENT_ID: student.DepartmentId,
      ACADEMIC_ID: student.AcademicId,
      SEMESTER_ID: student.SemesterId,

      REMARKS: student.Remarks,

      UPDATED_BY: student.UpdatedBy,
    };

    const data = Object.fromEntries(
      Object.entries(allowedFields).filter(
        ([, value]) => value !== undefined
      )
    );

    if (!Object.keys(data).length) {
      throw new Error("No valid update fields provided.");
    }

    const [result] = await db.query(
      "UPDATE STUDENTS SET ? WHERE ID = ?",
      [data, id]
    );

    return result;
  }

  // ==========================================
  // ASSIGN
  // ==========================================

  static async assign(id, assignment) {
    const allowedFields = {
      CLASS_ID: assignment.ClassId,
      COURSE_ID: assignment.CourseId,
      DEPARTMENT_ID: assignment.DepartmentId,
      ACADEMIC_ID: assignment.AcademicId,
      SEMESTER_ID: assignment.SemesterId,
      UPDATED_BY: assignment.UpdatedBy,
    };

    const data = Object.fromEntries(
      Object.entries(allowedFields).filter(
        ([, value]) => value !== undefined
      )
    );

    if (!Object.keys(data).length) {
      throw new Error("No assignment fields provided.");
    }

    const [result] = await db.query(
      "UPDATE STUDENTS SET ? WHERE ID = ?",
      [data, id]
    );

    return result;
  }

  // ==========================================
  // DELETE ONE
  // ==========================================

  static async delete(id) {
    const [result] = await db.query(
      "DELETE FROM STUDENTS WHERE ID = ?",
      [id]
    );

    return result;
  }

  // ==========================================
  // BULK DELETE
  // ==========================================

  static async bulkDelete(ids = []) {
    if (!Array.isArray(ids) || ids.length === 0) {
      throw new Error("Student IDs are required.");
    }

    const uniqueIds = [...new Set(ids.map(Number))];

    if (
      uniqueIds.some(
        (id) => !Number.isSafeInteger(id) || id <= 0
      )
    ) {
      throw new Error("Invalid student IDs.");
    }

    const placeholders = uniqueIds.map(() => "?").join(", ");

    const [result] = await db.query(
      `DELETE FROM STUDENTS WHERE ID IN (${placeholders})`,
      uniqueIds
    );

    return result;
  }

  // ==========================================
  // COUNT
  // ==========================================

  static async count(payload = {}) {
    const { WhereSQL, Values } = this.buildWhere(payload);

    const [rows] = await db.query(
      `
        SELECT COUNT(*) AS TotalRecord
        FROM STUDENTS s
        ${WhereSQL}
      `,
      Values
    );

    return Number(rows[0]?.TotalRecord || 0);
  }

  // ==========================================
  // FIND BY ID
  // Backward compatibility
  // ==========================================

  static async findById(id) {
    const rows = await this.getById(id);

    return rows[0] || null;
  }

  // ==========================================
  // FIND ALL
  // Backward compatibility
  // ==========================================

  static async findAll() {
    return this.getAll({
      Pages: 1,
      Records: 100,
    });
  }

  // ==========================================
  // EMAIL EXISTS
  // ==========================================

  static async emailExists(email, excludeId = null) {
    let sql = `
      SELECT ID
      FROM STUDENTS
      WHERE EMAIL = ?
    `;

    const values = [email];

    if (excludeId !== null) {
      sql += " AND ID != ?";
      values.push(excludeId);
    }

    sql += " LIMIT 1";

    const [rows] = await db.query(sql, values);

    return rows.length > 0;
  }

  // ==========================================
  // GET ALL 11
  // Backward compatibility
  // ==========================================

  static async getAll11() {
    return this.getAll({
      Pages: 1,
      Records: 100,
    });
  }

  static async importScores(scores) {
    await db.query('INSERT INTO SCORES (STUDENT_ID, SUBJECT_ID, SCORE, DESCRIPTION, NOTE, CREATED_BY) VALUES ?',
        [scores.map(s => [s.student_id, s.subject_id, s.score, s.description, s.note, s.created_by])]);
  }
}

export default Student;
