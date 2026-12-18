import db from '../config/db.js';

export const createFile = async (data) => {
  const [result] = await db.execute(
    `INSERT INTO FILES
      (CODE, FILE_NAME, ORIGINAL_NAME, FILE_PATH, FILE_URL, MIME_TYPE, FILE_SIZE, FILE_EXTENSION, STORAGE_PROVIDER, UPLOADED_BY, ENTITY_TYPE, ENTITY_ID, STATUS, CREATED_BY)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.Code,
      data.FileName,
      data.OriginalName,
      data.FilePath,
      data.FileUrl,
      data.MimeType,
      data.FileSize,
      data.FileExtension,
      data.StorageProvider,
      data.UploadedBy,
      data.EntityType,
      data.EntityId,
      data.Status,
      data.CreatedBy
    ]
  );
  return result;
};

export const listFiles = async () => {
  const [rows] = await db.execute('SELECT * FROM FILES ORDER BY CREATED_DATE DESC');
  return rows;
};

export const getFileById = async (id) => {
  const [rows] = await db.execute('SELECT * FROM FILES WHERE ID = ?', [id]);
  return rows[0] ?? null;
};

export const updateFile = async (id, data) => {
  const [result] = await db.execute(
    `UPDATE FILES
     SET FILE_NAME = ?, ORIGINAL_NAME = ?, FILE_PATH = ?, FILE_URL = ?, MIME_TYPE = ?, FILE_SIZE = ?, FILE_EXTENSION = ?, STATUS = ?, UPDATED_BY = ?
     WHERE ID = ?`,
    [
      data.FileName,
      data.OriginalName,
      data.FilePath,
      data.FileUrl,
      data.MimeType,
      data.FileSize,
      data.FileExtension,
      data.Status,
      data.UpdatedBy,
      id
    ]
  );
  return result;
};

export const deleteFile = async (id) => {
  const [result] = await db.execute('DELETE FROM FILES WHERE ID = ?', [id]);
  return result;
};

export default { createFile, listFiles, getFileById, updateFile, deleteFile };
