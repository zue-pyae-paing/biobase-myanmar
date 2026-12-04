
import { z } from "zod";
import mongoose from "mongoose";

// ObjectId validation
const objectIdSchema = z
  .string()
  .trim()
  .refine((value) => mongoose.Types.ObjectId.isValid(value), {
    message: "Invalid ID",
  });

// Validate real YYYY-MM-DD date
const isoDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);

    return (
      !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
    );
  }, "Invalid calendar date");

const isoDateOrNullSchema = isoDateSchema
  .nullable()
  .optional();

// Customer body
const customerBodyBase = z.object({
  name: z.string().trim().min(1, "Customer name is required"),

  code: z.string().trim().toUpperCase().optional(),

  phone: z.string().trim().min(1, "Phone number is required"),

  address: z.string().trim().optional(),

  city: z.string().trim().min(1, "City is required"),

  contactPerson: z
    .string()
    .trim()
    .min(1, "Contact person is required"),

  notes: z.string().trim().optional(),

  isActive: z.boolean().optional(),
});

// Create customer
export const createCustomerSchema = {
  body: customerBodyBase,
};

// Update customer
export const updateCustomerSchema = {
  params: z.object({
    id: objectIdSchema,
  }),

  body: customerBodyBase
    .partial()
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided for update",
    }),
};

// Customer ID
export const customerIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

// List customers
export const listCustomersQuerySchema = {
  query: z.object({
    search: z.string().trim().optional(),

    city: z.string().trim().optional(),

    isActive: z.enum(["true", "false"]).optional(),

    cursor: objectIdSchema.optional(),

    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
};

// Add customer instrument
export const addCustomerInstrumentSchema = {
  params: z.object({
    id: objectIdSchema,
  }),

  body: z.object({
    instrumentId: objectIdSchema,

    serialNo: z.string().trim().min(1, "Serial number is required"),

    status: z.enum(["owned", "rental"]).default("owned"),

    installDate: z.coerce.date().nullable().optional(),

    warrantyExpiresAt: z.coerce.date().nullable().optional(),
  }),
};

// Remove customer instrument
export const removeCustomerInstrumentSchema = {
  params: z.object({
    id: objectIdSchema,

    customerInstrumentId: objectIdSchema,
  }),
};

// Get customer instrument detail
export const getCustomerInstrumentSchema = {
  params: z.object({
    id: objectIdSchema,

    customerInstrumentId: objectIdSchema,
  }),
};

// Update customer instrument
export const updateCustomerInstrumentSchema = {
  params: z.object({
    id: objectIdSchema,

    customerInstrumentId: objectIdSchema,
  }),

  body: z
    .object({
      instrumentId: objectIdSchema.optional(),

      serialNo: z.string().trim().min(1).optional(),

      serialNumber: z.string().trim().min(1).optional(),

      status: z.enum(["owned", "rental"]).optional(),

      installDate: isoDateOrNullSchema,

      installationDate: isoDateOrNullSchema,

      warrantyExpiresAt: isoDateOrNullSchema,

      warrantyExpiry: isoDateOrNullSchema,

      isActive: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided for update",
    }),
};
