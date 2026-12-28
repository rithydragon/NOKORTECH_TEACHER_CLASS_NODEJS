import { randomInt } from "node:crypto";
import { HttpError, WithTransaction } from "../core/http.core.js";
import * as Repository from "../repositories/enrollment.repositories.js";
import { DefaultStatus } from "../models/enrollment.models.js";

const GenerateCode = () => `ENR-${Date.now()}${String(randomInt(1000)).padStart(3, "0")}`;

// YYYY-MM-DD in APP_TIMEZONE, or the server's local zone when unset (not UTC).
const Today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: process.env.APP_TIMEZONE || undefined,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

const AssertNotDuplicate = async (conn, data, excludeId) => {
  if (await Repository.ExistsDuplicate(conn, data, excludeId)) {
    throw new HttpError(409, "Enrollment already exists for this student-class-course");
  }
};

export const List = (query) => Repository.FindList(query);
export const Get = (id) => Repository.FindById(id);
export const Options = () => Repository.FindOptions();

export const Create = (data, audit) =>
  WithTransaction(async (conn) => {
    if (!(await Repository.LockStudents(conn, [data.StudentId]))) {
      throw new HttpError(404, "Student not found");
    }
    await AssertNotDuplicate(conn, data);

    const id = await Repository.Insert(conn, {
      ...data,
      ...audit,
      Code: GenerateCode(),
      EnrolledDate: data.EnrolledDate ?? Today(),
      Status: data.Status ?? DefaultStatus,
    });
    await Repository.SyncStudent(conn, data.StudentId);
    return id;
  });

export const Edit = (id, data, audit) =>
  WithTransaction(async (conn) => {
    const [existing] = await Repository.LockEnrollments(conn, [id]);
    if (!existing) throw new HttpError(404, "Enrollment not found");

    const studentIds = [...new Set([existing.StudentId, data.StudentId])];
    if ((await Repository.LockStudents(conn, studentIds)) !== studentIds.length) {
      throw new HttpError(404, "Student not found");
    }
    await AssertNotDuplicate(conn, data, id);
    await Repository.Update(conn, id, { ...data, ...audit });

    // Re-sync the previous student too when the enrollment moves.
    for (const studentId of studentIds) await Repository.SyncStudent(conn, studentId);
  });

export const Remove = (ids) =>
  WithTransaction(async (conn) => {
    const rows = await Repository.LockEnrollments(conn, ids);
    if (rows.length !== ids.length) throw new HttpError(404, "Enrollment not found");

    const studentIds = [...new Set(rows.map((row) => row.StudentId))];
    await Repository.LockStudents(conn, studentIds);
    await Repository.DeleteMany(conn, ids);
    for (const studentId of studentIds) await Repository.SyncStudent(conn, studentId);
  });