const validate = (schemas) => (req, res, next) => {
  req.validated = {};

  for (const key of ["body", "params", "query"]) {
    if (!schemas[key]) continue;

    const result = schemas[key].safeParse(req[key]);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: result.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    req.validated[key] = result.data;
  }

  next();
};

export default validate;