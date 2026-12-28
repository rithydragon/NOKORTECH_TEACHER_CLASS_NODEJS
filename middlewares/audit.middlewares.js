export const attachAudit = (req, res, next) => {
  const UserId =
    req.user?.UserId ??
    req.user?.userId ??
    req.user?.ID ??
    req.user?.Id ??
    req.user?.id;

  if (!UserId) {
    return res.status(401).json({
      Success: false,
      Message: "Authenticated user ID not found.",
    });
  }

  req.audit = {
    CreatedBy: UserId,
    UpdatedBy: UserId,
  };

  next();
};