import db from '../config/db.js';

const keyOverrides = new Map([
  ['ID', 'Id'],
  ['USERID', 'UserId'],
  ['IMAGEID', 'ImageId'],
  ['IMAGEPATH', 'ImagePath'],
  ['FILEID', 'FileId'],
  ['FILEPATH', 'FilePath'],
  ['FILEURL', 'FileUrl'],
  ['URL', 'Url'],
  ['IP', 'Ip'],
  ['API', 'Api']
]);

const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;

export const toPascalCase = (value) => {
  const raw = String(value ?? '')
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .split('_')
    .filter(Boolean);

  return raw
    .map((part) => {
      const upper = part.toUpperCase();
      if (keyOverrides.has(upper)) return keyOverrides.get(upper);
      return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
    })
    .join('');
};

const normalizeRow = (row) => {
  if (!isPlainObject(row)) return row;
  const result = {};
  for (const [key, value] of Object.entries(row)) {
    result[toPascalCase(key)] = isPlainObject(value) ? normalizeRow(value) : value;
  }
  return result;
};

export const parseDataSender = (body = {}) => {
  const Pages = Math.max(1, Number.parseInt(body.Pages ?? body.Page ?? 1, 10) || 1);
  const parsedRecords = Number.parseInt(body.Records ?? body.PageSize ?? 10, 10) || 10;
  const Records = parsedRecords > 0 ? parsedRecords : 10;
  const OrderDir = String(body.OrderDir ?? 'ASC').toUpperCase() === 'DESC' ? 'DESC' : 'ASC';

  return {
    Pages,
    Records,
    Search: String(body.Search ?? ''),
    OrderBy: String(body.OrderBy ?? ''),
    OrderDir
  };
};

const fetchAuditUsers = async (ids) => {
  if (!ids.length) return new Map();
  const placeholders = ids.map(() => '?').join(',');
  const [rows] = await db.execute(
    `SELECT u.ID, u.USERNAME, u.GENDER,
            (SELECT ui.IMAGEPATH FROM UIMAGE ui WHERE ui.USER_ID = u.ID ORDER BY ui.IMAGE_ID DESC LIMIT 1) AS AVATAR
     FROM USERS u
     WHERE u.ID IN (${placeholders})`,
    ids
  );
  return new Map(rows.map((row) => [Number(row.ID), row]));
};

const attachAuditFields = async (rows) => {
  const ids = new Set();

  for (const row of rows) {
    for (const key of ['CreatedBy', 'UpdatedBy']) {
      const value = row[key];
      if (value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))) {
        ids.add(Number(value));
      }
    }
  }

  const users = await fetchAuditUsers([...ids]);

  for (const row of rows) {
    const created = users.get(Number(row.CreatedBy));
    const updated = users.get(Number(row.UpdatedBy));

    row.CreatedBy = created ? (created.USERNAME ?? created.Username ?? null) : (typeof row.CreatedBy === 'string' ? row.CreatedBy : null);
    row.CreatedByGender = created ? (created.GENDER ?? created.Gender ?? null) : null;
    row.CreatedByAvatar = created ? (created.AVATAR ?? created.Avatar ?? null) : null;
    row.CreatedAt = row.CreatedAt ?? row.CreatedDate ?? null;

    row.UpdatedBy = updated ? (updated.USERNAME ?? updated.Username ?? null) : (typeof row.UpdatedBy === 'string' ? row.UpdatedBy : null);
    row.UpdatedByGender = updated ? (updated.GENDER ?? updated.Gender ?? null) : null;
    row.UpdatedByAvatar = updated ? (updated.AVATAR ?? updated.Avatar ?? null) : null;
    row.UpdatedAt = row.UpdatedAt ?? row.UpdatedDate ?? null;

    delete row.CreatedDate;
    delete row.UpdatedDate;
  }
};

const compareValues = (left, right) => {
  if (left === null || left === undefined) return 1;
  if (right === null || right === undefined) return -1;
  if (typeof left === 'number' && typeof right === 'number') return left - right;
  return String(left).localeCompare(String(right), undefined, { numeric: true, sensitivity: 'base' });
};

const applyListControls = (rows, dataSender, options) => {
  let output = rows;
  const search = dataSender.Search.trim().toLowerCase();

  if (search) {
    const fields = options.SearchFields?.length
      ? options.SearchFields.map(toPascalCase)
      : Object.keys(rows[0] ?? {});
    output = output.filter((row) => fields.some((field) => String(row[field] ?? '').toLowerCase().includes(search)));
  }

  const orderField = options.OrderByField
    ? toPascalCase(options.OrderByField)
    : (dataSender.OrderBy ? toPascalCase(dataSender.OrderBy) : '');

  if (orderField) {
    output = [...output].sort((left, right) => {
      const compared = compareValues(left[orderField], right[orderField]);
      return dataSender.OrderDir === 'DESC' ? -compared : compared;
    });
  }

  const TotalRecord = output.length;
  const offset = (dataSender.Pages - 1) * dataSender.Records;
  return { rows: output.slice(offset, offset + dataSender.Records), TotalRecord };
};

export const formatList = async (rows = [], options = {}) => {
  const normalized = (Array.isArray(rows) ? rows : []).map(normalizeRow).filter(Boolean);
  const dataSender = parseDataSender(options.DataSender ?? {});
  const controlled = options.AlreadyPaged
    ? { rows: normalized, TotalRecord: options.TotalRecord ?? normalized.length }
    : applyListControls(normalized, dataSender, options);

  if (options.Audit !== false) await attachAuditFields(controlled.rows);

  return controlled.rows.map((row) => ({ ...row, TotalRecord: controlled.TotalRecord }));
};

export const sendList = async (res, rows, options = {}) => {
  try {
    return res.status(200).json(await formatList(rows, options));
  } catch (error) {
    return res.status(500).json({ Success: false, Status: 'Error', Message: error.message, Data: [] });
  }
};

export const sendGet = async (res, row, options = {}) => {
  if (!row) return res.status(200).json([]);
  return sendList(res, [row], { ...options, AlreadyPaged: true, TotalRecord: 1, DataSender: {} });
};
