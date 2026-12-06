import "dotenv/config";

import express from "express";
import cors from "cors";
import bcrypt from "bcryptjs";

import connectDB from "./config/db.js";
import User from "./models/user.js";

import errorMiddleware from "./middleware/errorMiddleware.js";

import authRoutes from "./routes/auth.route.js";
import reagentRoutes from "./routes/reagent.route.js";
import reagentQCRoutes from "./routes/qc.route.js";
import userRoutes from "./routes/user.route.js";
import overViewRoutes from "./routes/overview.route.js";
import programParameterRoutes from "./routes/programParameter.route.js";
import reagentLotRoutes from "./routes/reagentLot.routes.js";
import customerRoutes from "./routes/customer.routes.js";
import instrumentRoutes from "./routes/instrument.routes.js";
import serviceRecordRoutes from "./routes/serviceRecord.routes.js";
import meetingRecordRoutes from "./routes/meetingRecord.routes.js";

const app = express();

app.use(cors({ origin: "*" }));
app.use(express.json({ limit: "20mb" }));

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/reagents", reagentRoutes);
app.use("/api/reagent-qc", reagentQCRoutes);
app.use("/api/overviews", overViewRoutes);
app.use("/api/program-parameters", programParameterRoutes);
app.use("/api/reagent-lots", reagentLotRoutes);
app.use("/api/customers", customerRoutes);
app.use("/api/instruments", instrumentRoutes);
app.use("/api/service-records", serviceRecordRoutes);
app.use("/api/meeting-records", meetingRecordRoutes);

app.use(errorMiddleware);

const createAdminUser = async () => {
  const name = process.env.ADMIN_NAME;
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!name || !email || !password) {
    throw new Error(
      "ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD must be set in .env",
    );
  }

  if (password.length < 6) {
    throw new Error("ADMIN_PASSWORD must contain at least 6 characters");
  }

  const existingAdmin = await User.exists({ role: "admin" });

  if (existingAdmin) {
    console.log("Admin account already exists.");
    return;
  }

  const existingEmail = await User.exists({ email });

  if (existingEmail) {
    throw new Error(
      "ADMIN_EMAIL already belongs to another user. Check the user role.",
    );
  }

  const hashedPassword = await bcrypt.hash(password, 12);

  await User.create({
    name,
    email,
    password: hashedPassword,
    role: "admin",
  });

  console.log("Initial admin account created successfully.");
};

const startServer = async () => {
  try {
    await connectDB();

    await createAdminUser();

    const PORT = process.env.PORT || 5000;

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Error starting server:", error.message);
    process.exit(1);
  }
};

startServer();
