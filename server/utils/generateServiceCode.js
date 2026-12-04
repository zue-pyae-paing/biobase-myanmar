import { Counter } from "../models/counter.js";

export async function generateServiceCode(startTime) {
  const year = new Date(startTime).getFullYear();

  if (!Number.isFinite(year)) {
    throw new Error("Invalid service start time");
  }

  const counterId = `service-record-${year}`;

  let counter;

  try {
    counter = await Counter.findOneAndUpdate(
      { _id: counterId },
      {
        $inc: {
          sequence: 1,
        },
      },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
      },
    );
  } catch (error) {
    // Handle simultaneous first-time counter creation.
    if (error.code !== 11000) {
      throw error;
    }

    counter = await Counter.findOneAndUpdate(
      { _id: counterId },
      {
        $inc: {
          sequence: 1,
        },
      },
      {
        new: true,
      },
    );
  }

  return `SR-${year}-${String(counter.sequence).padStart(5, "0")}`;
}