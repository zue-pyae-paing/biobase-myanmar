import { z } from "zod";

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format.");

const todoInputSchema = z.object({
  _id: objectIdSchema.optional(),
  text: z.string().trim().min(1, "Todo text is required."),
  completed: z.boolean().optional().default(false),
});

export const recordIdParamsSchema = z.object({
  id: objectIdSchema,
});

export const createMeetingRecordSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(200),
  notes: z.string().trim().max(5000).optional().default(""),
  meetingDate: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), {
      message: "Invalid meetingDate format.",
    })
    .optional(),
  todos: z.array(todoInputSchema).optional().default([]),
});

export const updateMeetingRecordSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(200).optional(),
  notes: z.string().trim().max(5000).optional(),
  meetingDate: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), {
      message: "Invalid meetingDate format.",
    })
    .optional(),
  todos: z.array(todoInputSchema).optional(),
});

export const toggleTodoParamsSchema = z.object({
  id: objectIdSchema,
  todoId: objectIdSchema,
});