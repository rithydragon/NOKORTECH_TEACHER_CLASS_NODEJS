import db from '../config/db.js';

export const getRooms = async () => {
  const [rows] = await db.execute('SELECT * FROM ROOM ORDER BY ID ASC');
  return rows;
};

export const listRooms = async () => {
  const [rows] = await db.execute(`
    SELECT
      ID AS Id,
      ROOM_NAME AS RoomName,
      ROOM_TYPE AS RoomType,
      FLOOR AS Floor,
      CREATED_BY AS CreatedBy,
      CREATED_DATE AS CreatedAt,
      UPDATED_BY AS UpdatedBy,
      UPDATED_DATE AS UpdatedAt
    FROM ROOM
    ORDER BY ID ASC
  `);
  return rows;
};
