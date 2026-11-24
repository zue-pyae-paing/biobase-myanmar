import { z } from "zod";
import mongoose from "mongoose";

const objectIdSchema = z
  .string()
  .trim()
  .refine((val) => mongoose.isValidObjectId(val), {
    message: "Invalid MongoDB ObjectId",
  });

const dateInputSchema = z.union([z.string().trim().min(1), z.date()]).optional();

const precisionSchema = z
  .union([
    z.array(z.coerce.number().finite()),
    z.string().trim().transform((val, ctx) => {
      if (!val) return [];
      const parts = val
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const numbers = parts.map((p) => Number(p));
      if (numbers.some((n) => Number.isNaN(n) || !Number.isFinite(n))) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Precision values must be valid numbers",
        });
        return z.NEVER;
      }
      return numbers;
    }),
  ])
  .optional()
  .default([]);

export const qcIdParamSchema = z.object({
  qcId: objectIdSchema,
});

export const getAllReagentQCQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
  cursor: z.string().trim().optional(),
  search: z.string().trim().max(100).optional(),
  reagentLotId: objectIdSchema.optional(),
});

export const createReagentQCBodySchema = z.object({
  reagentLotId: objectIdSchema,
  qcDate: dateInputSchema,
  qcValue: z.coerce.number().finite({
    message: "QC value must be a valid number",
  }),
  qcResult: z.coerce.number().finite({
    message: "QC result must be a valid number",
  }),
  knownSampleValue: z
    .string()
    .trim()
    .min(1, "Known sample value is required"),
  knownSampleResult: z.coerce.number().finite({
    message: "Known sample result must be a valid number",
  }),
  precision: precisionSchema,
  remarks: z.string().trim().max(500).optional(),
});

export const updateReagentQCBodySchema = z
  .object({
    reagentLotId: objectIdSchema.optional(),
    qcDate: dateInputSchema,
    qcValue: z.coerce.number().finite().optional(),
    qcResult: z.coerce.number().finite().optional(),
    knownSampleValue: z.string().trim().min(1).optional(),
    knownSampleResult: z.coerce.number().finite().optional(),
    precision: precisionSchema,
    remarks: z.string().trim().max(500).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required to update",
  });

export const getAllReagentQCSchema = {
  query: getAllReagentQCQuerySchema,
};

export const getReagentQCByIdSchema = {
  params: qcIdParamSchema,
};

export const createReagentQCSchema = {
  body: createReagentQCBodySchema,
};

export const updateReagentQCSchema = {
  params: qcIdParamSchema,
  body: updateReagentQCBodySchema,
};

export const deleteReagentQCSchema = {
  params: qcIdParamSchema,
};