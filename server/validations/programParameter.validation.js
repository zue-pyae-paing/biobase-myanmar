import { z } from "zod";
import mongoose from "mongoose";

const objectIdSchema = z
  .string()
  .trim()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: "Invalid ObjectId format",
  });

const finiteNumber = (label) =>
  z.coerce.number().finite(`${label} must be a valid number`);

const nonNegativeNumber = (label) =>
  finiteNumber(label).min(0, `${label} cannot be negative`);

export const createProgramParameterSchema = z
  .object({
    lotNumberId: objectIdSchema,
    method: z.string().trim().min(1, "Method is required"),
    priWave: z.string().trim().min(1, "Primary wavelength is required"),
    senWave: z.string().trim().optional().default(""),
    startPoint: finiteNumber("Start point"),
    endPoint: finiteNumber("End point"),
    unit: z.string().trim().min(1, "Unit is required"),
    sampleVolume: nonNegativeNumber("Sample volume"),
    r1Vol: nonNegativeNumber("R1 volume"),
    r2Vol: nonNegativeNumber("R2 volume").optional().default(0),
    zeroSetting: z.string().trim().min(1, "Zero setting is required"),
    temperature: finiteNumber("Temperature"),
  })
  .superRefine((data, ctx) => {
    if (data.startPoint > data.endPoint) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["startPoint"],
        message: "Start point must be less than or equal to end point",
      });
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endPoint"],
        message: "End point must be greater than or equal to start point",
      });
    }
  });

export const updateProgramParameterSchema = z
  .object({
    method: z.string().trim().min(1, "Method cannot be empty").optional(),
    priWave: z
      .string()
      .trim()
      .min(1, "Primary wavelength cannot be empty")
      .optional(),
    senWave: z.string().trim().optional(),
    startPoint: finiteNumber("Start point").optional(),
    endPoint: finiteNumber("End point").optional(),
    unit: z.string().trim().min(1, "Unit cannot be empty").optional(),
    sampleVolume: nonNegativeNumber("Sample volume").optional(),
    r1Vol: nonNegativeNumber("R1 volume").optional(),
    r2Vol: nonNegativeNumber("R2 volume").optional(),
    zeroSetting: z
      .string()
      .trim()
      .min(1, "Zero setting cannot be empty")
      .optional(),
    temperature: finiteNumber("Temperature").optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided to update",
  })
  .superRefine((data, ctx) => {
    if (
      data.startPoint !== undefined &&
      data.endPoint !== undefined &&
      data.startPoint > data.endPoint
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["startPoint"],
        message: "Start point must be less than or equal to end point",
      });
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endPoint"],
        message: "End point must be greater than or equal to start point",
      });
    }
  });

export const listProgramParametersQuerySchema = z.object({
  lotNumberId: objectIdSchema.optional(),
  search: z.string().trim().optional(),
  sortBy: z
    .enum([
      "createdAt",
      "method",
      "priWave",
      "senWave",
      "unit",
      "zeroSetting",
      "startPoint",
      "endPoint",
      "sampleVolume",
      "r1Vol",
      "r2Vol",
      "temperature",
    ])
    .optional(),
  sortOrder: z.enum(["asc", "desc"]).optional(),
  cursor: z.string().trim().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});