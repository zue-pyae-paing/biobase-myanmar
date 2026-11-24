import { z } from "zod";

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid MongoDB ObjectId");

const requiredString = (fieldName, max = 100) =>
  z
    .string()
    .trim()
    .min(1, `${fieldName} is required`)
    .max(max, `${fieldName} cannot exceed ${max} characters`);

const positiveNumber = (fieldName) =>
  z
    .number({
      error: `${fieldName} must be a number`,
    })
    .finite(`${fieldName} must be a finite number`)
    .min(0, `${fieldName} cannot be negative`);

const assemblyDateSchema = z
  .union([
    z.date(),
    z.iso.datetime({ offset: true }),
    z.iso.date(),
  ])
  .transform((value) => new Date(value))
  .refine(
    (value) => !Number.isNaN(value.getTime()),
    "Invalid assembly date"
  );

// Create reagent lot
export const createReagentLotSchema = z
  .object({
    lotNumber: requiredString("Lot number"),
    assemblyDate: assemblyDateSchema,
    quantity: positiveNumber("Quantity"),
    batchNumber: requiredString("Batch number"),
  })
  .strict();

// Update reagent lot
export const updateReagentLotSchema = z
  .object({
    lotNumber: requiredString("Lot number").optional(),
    assemblyDate: assemblyDateSchema.optional(),
    quantity: positiveNumber("Quantity").optional(),
    batchNumber: requiredString("Batch number").optional(),
  })
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field is required to update"
  );

// MongoDB route parameter
export const reagentLotIdParamSchema = z.object({
  lotId: objectIdSchema,
});

// Reagent ID route parameter
export const reagentIdParamSchema = z.object({
  reagentId: objectIdSchema,
});