---
label: rules_system
description: Mandatory project flow and API rules for all future implementation work.
limit: 8000
read_only: false
---
```
noTitle → camelCase
NoTitle → PascalCase
no_title → snake_case
NO_TITLE → SCREAMING_SNAKE_CASE
no-title → kebab-case
```
# RULES_SYSTEM — Required Implementation Rules

## API method for web app and mobile app system

1. Login / logout / refresh
   1. When user login, send to client:
      - Access token
      - Refresh token
   2. When user logout, remove from client.
   3. When user refresh token, send to client:
      - Access token
      - Refresh token
   4. When user login in web app and mobile app, the web app and mobile app will automatically log out.

2. API endpoint & method
   1. Allowed methods:
      - Create, Update, Get, Assign: `POST` via payload only.
      - Delete: `GET` via payload or URL query.
      - Get list: `POST` only.
      - Delete examples: `api/v1/users/delete?Id=user_id` or `api/v1/users/delete` with `{ "Id": ["user_id"] }`.
   2. General user can use this with their permission.
   3. API fields are PascalCase only, not camelCase or snake_case.
      - API properties are PascalCase.
      - API return response is PascalCase.
      - API payload is PascalCase.
      - API parameters are PascalCase.
   4. API URL uses snake_case.
    5. API URL ends with a purpose suffix such as `/get`, `/create`, `/edit`, `/delete`, `/remove`, `/assign`.

## 2.1 Authorization dependency flow for CRUD endpoints

- `app/core/dependencies.py` is the only place to define authorization guards. For permission-protected admin CRUD endpoints (`/list`, `/get`, `/create`, `/update`, `/edit`, `/delete`, `/remove`, `/assign`, `/save`, and similar), use `Depends(require_access(...))`. Do not add bare `require_permissions(...)` or `require_roles(...)` to new CRUD endpoints.
- `require_access` is keyword-only: `require_access(*, roles=None, permissions=None, actions=None)`. Supplying both `roles` and `permissions` requires both checks to pass; supplying neither raises `ValueError`; `actions` requires at least one permission target.
- `roles` and `permissions` accept a string, variadic strings, or an iterable. Role codes match `ROLES.CODE` through active `USER_ROLES` + `ROLES`; never match `ROLES.NAME`. Permission targets are `PERMISSIONS.GROUP_CODE` for bare values, `PERMISSIONS.CODE` for dotted/`*` values, and `PERMISSIONS.ACTION` when `actions` is supplied.
- Permission grants come only from active/unexpired `ROLE_PERMISSIONS` and direct `USER_PERMISSIONS`; an explicit `USER_PERMISSIONS.IS_GRANTED = 0` denies that permission. No grant means denied.
- Current role bundles by permission group:
  - `USER_MANAGEMENT` / `ROLE_MANAGEMENT`: roles `ADMIN`, `SUPER_ADMIN`, `USER_MANAGEMENT`; permission `USER_MANAGEMENT`.
  - `SYSTEM_MANAGEMENT`: roles `ADMIN`, `SUPER_ADMIN`, `EDITOR`, `VIEWER`, `MEMBER`; permission `SYSTEM_MANAGEMENT`.
  - `DATA_PERMISSION` / `REPORT_PERMISSION`: roles `ADMIN`, `SUPER_ADMIN`; permission matching the group.

3. API project work structure build routes

   1. Schemas (PascalCase method use)
   2. Services
   3. Models
   4. Endpoints
   5. Utils (reusable functions)
   6. Repositories
   7. Core (core system)

4. Get data list — for datatable — metadata
   1. Return / Response
      - Return a list array `[]` and add `TotalRecord` directly in the list rows.
      - Shape: `[{ "TotalRecord": ... }, { "TotalRecord": ... }]`
   2. Data Sender via payload with `POST` method to request and filter by this data sender:

      ```json
      {
        "Pages": 1,
        "Records": 10,
        "Search": "string",
        "OrderBy": "Name",
        "OrderDir": "ASC"
      }
      ```

      - `Pages`: page 1, 2, 3, ...
      - `Records`: row limit per page, e.g. 10, 20, 50, 100.
      - `OrderDir`: `ASC` or `DESC`.

    3. Join only specific and important data related to the main table or list.
    4. Join `CreatedBy` and `UpdatedBy` to user/profile data and mix the audit info into each main list row. Required flat audit fields only:

       - `CreatedBy` — username only, not user id and not nested object
       - `CreatedByGender`
       - `CreatedByAvatar`
       - `CreatedAt`
       - `UpdatedBy` — username only, not user id and not nested object
       - `UpdatedByGender`
       - `UpdatedByAvatar`
       - `UpdatedAt`

       Do not return nested `CreatedBy` / `UpdatedBy` objects.

    5. Data list must include the audit info from item 4 mixed with the main data list.
    6. Use one audit helper for items 1, 2, and 4 so every API data list applies the same pagination/filtering/audit flow.

## 4.1 Get one record (`/get`) as a data list

- `POST .../get` with `{ "Id": ... }` must return the same array shape as `/list`, containing exactly one row with `TotalRecord: 1`.
- If the record is missing or not accessible to the current user, return `[]` — not a single object and not `404`.
- Reuse the same list row schema, selective joins, flat audit fields, and audit helper as `/list`. No nested `CreatedBy` / `UpdatedBy` objects.

## Compatibility

- `Page` / `PageSize` payload keys may be retained for backward compatibility; `Pages` / `Records` is the required canonical dataSender and wins when both are supplied.
- Legacy numeric `CreatedBy` / `UpdatedBy` IDs and nested user objects are removed; use the flat code/name/gender/avatar fields above.


## Storage - R2 Cloudflare
File updoad store as path in db
