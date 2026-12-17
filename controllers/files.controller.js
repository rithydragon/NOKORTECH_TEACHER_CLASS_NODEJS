import path from 'path';
import fs from 'fs';
import Files from '../models/files.models.js';
import { RtyApiResponse } from '../utils/response.utils.js';
import { sendList, sendGet } from '../utils/dataList.utils.js';

const getUserId = (req) => req.user?.UserId ?? req.user?.ID ?? req.user?.id ?? req.userId ?? req.body.UserId ?? null;

const buildFileUrl = (filePath) => {
  const relative = path.relative(process.cwd(), filePath).split(path.sep).join('/');
  return `/${relative}`;
};

const saveUploadedFile = async (req, res, entityType, entityId) => {
  if (!req.file) return RtyApiResponse(res, 400, 'File is required', {});
  const userId = getUserId(req);
  const fileName = path.basename(req.file.path);
  const code = `FILE-${Date.now()}-${Math.round(Math.random() * 1e6)}`;

  try {
    const result = await Files.createFile({
      Code: code,
      FileName: fileName,
      OriginalName: req.file.originalname,
      FilePath: req.file.path,
      FileUrl: buildFileUrl(req.file.path),
      MimeType: req.file.mimetype,
      FileSize: req.file.size,
      FileExtension: path.extname(req.file.originalname).toLowerCase(),
      StorageProvider: 'LOCAL',
      UploadedBy: userId,
      EntityType: entityType,
      EntityId: entityId,
      Status: 1,
      CreatedBy: userId
    });

    return RtyApiResponse(res, 200, 'File uploaded successfully', {
      Id: result.insertId,
      Code: code,
      FileName: fileName,
      FileUrl: buildFileUrl(req.file.path),
      MimeType: req.file.mimetype,
      FileSize: req.file.size
    });
  } catch (error) {
    if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    return RtyApiResponse(res, 500, error.message, {});
  }
};

const uploadFile = async (req, res) => saveUploadedFile(req, res, req.body.EntityType ?? 'GENERAL', req.body.EntityId ?? null);

const uploadUserFile = async (req, res) => {
  const userId = getUserId(req);
  return saveUploadedFile(req, res, 'USER', userId);
};

const listFiles = async (req, res) => {
  try {
    const rows = await Files.listFiles();
    return await sendList(res, rows, {
      DataSender: req.body,
      SearchFields: ['Code', 'FileName', 'OriginalName', 'MimeType', 'CreatedBy', 'UpdatedBy'],
      OrderByField: 'CreatedAt'
    });
  } catch (error) {
    return RtyApiResponse(res, 500, error.message, []);
  }
};

const getFile = async (req, res) => {
  try {
    const row = await Files.getFileById(req.body.Id);
    return await sendGet(res, row);
  } catch (error) {
    return RtyApiResponse(res, 500, error.message, []);
  }
};

const deleteFile = async (req, res) => {
  try {
    const result = await Files.deleteFile(req.query.Id ?? req.body.Id);
    if (!result.affectedRows) return RtyApiResponse(res, 404, 'File not found', {});
    return RtyApiResponse(res, 200, 'File deleted successfully', { Deleted: result.affectedRows });
  } catch (error) {
    return RtyApiResponse(res, 500, error.message, {});
  }
};

export default { uploadFile, uploadUserFile, listFiles, getFile, deleteFile };
