import db from "../config/db.js"; // Import MySQL connection pool

// Function to fetch teaching data with filters
class Teaching{
    static getTeachingData = async (roomId, courseId, timeId) => {
      // Convert undefined to null for proper SQL handling
      console.log(roomId,courseId,timeId)
      const filters = [
        roomId !== undefined ? roomId : null,
        courseId !== undefined ? courseId : null,
        timeId !== undefined ? timeId : null
      ];

      const query = `
          SELECT 
          t.ID AS Id,
          t.DESCRIPTION AS Description,
          t.TEACHER_ID AS TeacherId,
          t.CREATED_BY AS CreatedBy,
          t.UPDATED_BY AS UpdatedBy,

          -- ROOM details
          r.ID AS RoomId,
          r.ROOM_NAME AS RoomName,
          r.ROOM_TYPE AS RoomType,
          r.FLOOR AS RoomFloor,

          -- COURSE details
          c.ID AS CourseId,
          c.CODE AS CourseCode,
          c.TITLE AS CourseTitle,
          c.TITLE_ENGLISH AS CourseTitleEnglish,
          c.DESCRIPTION AS CourseDescription,

          -- TIME details
          tm.ID AS TimeId,
          tm.TIME_SLOT AS TimeSlot,
          tm.START_TIME AS TimeStart,
          tm.END_TIME AS TimeEnd,
          tm.DAY_OF_WEEK AS TimeDayOfWeek,

          -- BATCH details (keeping the joins but not filtering by them)
          b.ID AS BatchId,
          b.BATCH_NAME AS BatchName,
          b.BATCH_ENGLISH_NAME AS BatchEnglishName,
          b.START_DATE AS BatchStartDate,
          b.END_DATE AS BatchEndDate,

          -- ACADEMIC details
          a.ID AS AcademicId,
          a.CODE AS AcademicCode,
          a.NAME AS AcademicName,
          a.ENGLISH_NAME AS AcademicEnglishName,

          -- SEMESTER details
          s.ID AS SemesterId,
          s.NAME AS SemesterName,
          s.DESCRIPTION AS SemesterDescription

        FROM 
          TEACHING t
        LEFT JOIN ROOM r ON t.ROOM_ID = r.ID
        LEFT JOIN COURSES c ON t.COURSE_ID = c.ID
        LEFT JOIN TIME tm ON t.TIME_ID = tm.ID
        LEFT JOIN CLASS cl ON t.CLASS_ID = cl.ID
        LEFT JOIN BATCH b ON t.BATCH_ID = b.ID
        LEFT JOIN ACADEMIC_SETTING a ON t.ACADEMIC_ID = a.ID
        LEFT JOIN SEMESTER s ON t.SEMESTER_ID = s.ID

        WHERE 
          (? IS NULL OR t.ROOM_ID = ?)
          AND (? IS NULL OR t.COURSE_ID = ?)
          AND (? IS NULL OR t.TIME_ID = ?)
      `;

      // Flatten filters array to match parameter placeholders
      const params = filters.flatMap(filter => [filter, filter]);
      
      const [rows] = await db.execute(query, params);
      return rows;
    };


    static async teachingData(filters) {
        let query = `
            SELECT 
                t.ID AS Id,
                -- Class Information
                cl.ID AS ClassId,
                cl.CODE AS ClassCode,
                cl.ROOM AS Room,
                cl.SEMESTER AS Semester,
                cl.YEAR AS Year,
                cl.TIME AS Time,
                cl.BATCH AS Batch,
    
                -- Course Information
                c.ID AS CourseId,
                c.CODE AS CourseCode,
                c.TITLE AS CourseTitle,
                c.TITLE_ENGLISH AS CourseTitleEnglish,
    
                -- Instructor Information (Automatically filtered)
                instructor.NAME AS InstructorName,
                instructor.NAME_ENGLISH AS InstructorNameEnglish,
                instructor.CODE AS InstructorCode
            FROM TEACHING t
            LEFT JOIN CLASS cl ON t.CLASS_ID = cl.ID  
            LEFT JOIN COURSES c ON cl.COURSE_ID = c.ID  
            LEFT JOIN USERS instructor ON t.INSTRUCTOR_ID = instructor.ID
            -- WHERE 1 = 1
        `;
    
        const queryParams = [];
    
        // Auto-filter by Instructor ID from TEACHING
        if (filters.InstructorId) {
            query += ` AND t.INSTRUCTOR_ID = ?`;
            queryParams.push(filters.InstructorId);
        }
    
        if (filters.CourseId) {
            query += ` AND c.ID = ?`;
            queryParams.push(filters.CourseId);
        }
    
        if (filters.Time) {
            query += ` AND cl.TIME = ?`;
            queryParams.push(filters.Time);
        }
    
        if (filters.Batch) {
            query += ` AND cl.BATCH = ?`;
            queryParams.push(filters.Batch);
        }
    
        // Execute query
        const [rowData] = await db.execute(query, queryParams);
        return rowData;
    }
    
    // Get teaching by ID
    static getTeachingById = async (id) => {
      try {
        const [rows] = await db.query("SELECT * FROM TEACHING WHERE ID = ?", [id]);
        return rows[0]; // Return the first row (since Id is unique)
      } catch (error) {
        throw new Error(error.message);
      }
    };

    // Create a new teaching
    static createTeaching = async (data) => {
      try {
        const { Room,Time, Course } = data;
        if(!(Room || Time || Course )) return
        const [result] = await db.query(
          "INSERT INTO TEACHING (ROOM_ID, TIME_ID, COURSE_ID) VALUES (?, ?, ?)",
          [ Room,  Time ,Course]
        );
        return result;
      } catch (error) {
        throw new Error(error.message);
      }
    };

    // Update a teaching record
    static updateTeaching = async (id, data,createdBy, updatedBy) => {
      try {
        const { Room, Time, Course } = data;
        if(!(Room || Time ||Course)) return
        const sql = `
          UPDATE TEACHING
          SET ROOM_ID = ?, TIME_ID = ?, COURSE_ID = ?,CREATED_BY = ? , UPDATED_BY = ? WHERE ID = ?
        `;
        const [result] = await db.query(sql, [
          Room,
          Time,
          Course,
          createdBy,
          updatedBy,
          id,
        ]);
        return result;
      } catch (error) {
        throw new Error(error.message);
      }
    };

    // Delete a teaching by   
    static deleteTeaching = async (id) => {
      try {
        const [result] = await db.query("DELETE FROM TEACHING WHERE ID = ?", [id]);
        return result;
      } catch (error) {
        throw new Error(error.message);
      }
    };

    // Update multiple teaching records
    static updateAllTEACHINGS = async (updates) => {
      try {
        const updatePromises = updates.map((row) => {
          return db.query(
            `UPDATE TEACHING SET Subject=?, Room=?, Date=?, Time=?, Week=?, Sessions=? WHERE Id=?`,
            [row.subject, row.room, row.date, row.time, row.week, row.sessions, row.id]
          );
        });

        await Promise.all(updatePromises);
        return { success: true, message: "All teaching records updated successfully" };
      } catch (error) {
        throw new Error(error.message);
      }
    };
}

export default Teaching;