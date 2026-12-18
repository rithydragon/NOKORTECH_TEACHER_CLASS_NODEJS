import db from '../config/db.js';

export const getTimeSlots = async () => {
  const [rows] = await db.execute('SELECT * FROM TIME ORDER BY ID ASC');
  return rows;
};

export const listTimes = async () => {
  const [rows] = await db.execute(`
    SELECT
      ID AS Id,
      TIME_SLOT AS TimeSlot,
      START_TIME AS StartTime,
      END_TIME AS EndTime,
      DAY_OF_WEEK AS DayOfWeek,
      CREATED_BY AS CreatedBy,
      CREATED_DATE AS CreatedAt,
      UPDATED_BY AS UpdatedBy,
      UPDATED_DATE AS UpdatedAt
    FROM TIME
    ORDER BY ID ASC
  `);
  return rows;
};
