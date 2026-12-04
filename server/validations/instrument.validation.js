import { z } from "zod";
import mongoose from "mongoose";

const objectIdSchema = z
  .string()
  .trim()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: "Invalid instrument ID",
  });

const instrumentBodyBase = z.object({
  name: z.string().trim().min(1, "Instrument name is required"),
  brand: z.string().trim().min(1, "Brand is required"),
  category: z.string().trim().optional(),
});

export const createInstrumentSchema = {
  body: instrumentBodyBase,
};

export const updateInstrumentSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: instrumentBodyBase.partial().refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  }),
};

export const instrumentIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

export const listInstrumentsQuerySchema = {
  query: z.object({
    search: z.string().trim().optional(),
    brand: z.string().trim().optional(),
    category: z.string().trim().optional(),
    cursor: z.string().trim().optional(),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
};