import { z } from "zod";
import mongoose from "mongoose";

const objectIdSchema = z
  .string()
  .trim()
  .refine(
    (value) => mongoose.Types.ObjectId.isValid(value),
    {
      message: "Invalid ID",
    },
  );

const dateSchema = z.coerce.date();

const partReplacedSchema = z.object({
  partName: z
    .string()
    .trim()
    .min(1, "Part name is required"),

  quantity: z.coerce
    .number()
    .int("Quantity must be an integer")
    .min(1, "Quantity must be at least 1"),

  note: z
    .string()
    .trim()
    .optional()
    .default(""),
});

const serviceRecordBodyBase = z.object({
  customerId: objectIdSchema,

  instrumentId: objectIdSchema,

  engineerIds: z
    .array(objectIdSchema)
    .optional()
    .default([]),

  serviceType: z
    .enum([
      "installation",
      "maintenance",
      "onlineRemote",
      "other-error",
    ])
    .default("maintenance"),

  status: z
    .enum([
      "waiting-spare",
      "in_progress",
      "completed",
      "cancelled",
    ])
    .default("in_progress"),

  startTime: dateSchema,

  endTime: dateSchema
    .nullable()
    .optional()
    .default(null),

  complain: z
    .string()
    .trim()
    .min(1, "Customer complain is required"),

  actionTaken: z
    .string()
    .trim()
    .min(1, "Action taken is required"),

  recommendation: z
    .string()
    .trim()
    .optional()
    .default(""),

  partsReplaced: z
    .array(partReplacedSchema)
    .optional()
    .default([]),
});

const validateServiceTimes = (data, ctx) => {
  if (
    data.startTime &&
    data.endTime &&
    data.endTime < data.startTime
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["endTime"],
      message: "End time cannot be before start time",
    });
  }

  if (
    data.status === "completed" &&
    !data.endTime
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["endTime"],
      message: "End time is required when service is completed",
    });
  }
};

export const createServiceRecordSchema = {
  body: serviceRecordBodyBase.superRefine(validateServiceTimes),
};

export const updateServiceRecordSchema = {
  params: z.object({
    id: objectIdSchema,
  }),

  body: serviceRecordBodyBase
    .partial()
    .superRefine((data, ctx) => {
      if (Object.keys(data).length === 0) {
        ctx.addIssue({
          code: "custom",
          message: "At least one field is required for update",
        });
      }

      if (
        data.startTime &&
        data.endTime &&
        data.endTime < data.startTime
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["endTime"],
          message: "End time cannot be before start time",
        });
      }
    }),
};

export const serviceRecordIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

export const listServiceRecordsQuerySchema = {
  query: z.object({
    customerId: objectIdSchema.optional(),

    instrumentId: objectIdSchema.optional(),

    engineerId: objectIdSchema.optional(),

    serviceType: z
      .enum([
        "installation",
        "maintenance",
        "onlineRemote",
        "other-error",
      ])
      .optional(),

    status: z
      .enum([
        "waiting-spare",
        "in_progress",
        "completed",
        "cancelled",
      ])
      .optional(),

    search: z.string().trim().optional(),

    cursor: z.string().trim().optional(),

    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(100)
      .default(20),
  }),
};