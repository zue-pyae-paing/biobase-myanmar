import { Router } from "express";
import * as customerController from "../controllers/customer.controller.js";
import validate from "../middleware/validateMiddleware.js";
import {
  createCustomerSchema,
  updateCustomerSchema,
  customerIdParamSchema,
  listCustomersQuerySchema,
  addCustomerInstrumentSchema,
  removeCustomerInstrumentSchema,
  getCustomerInstrumentSchema,
  updateCustomerInstrumentSchema,
} from "../validations/customer.validation.js";
import authMiddleware from "../middleware/auth.js";
import allowRoles from '../middleware/allowRoles.js'

const router = Router();
router.use(authMiddleware)

router.post("/", allowRoles("admin"),validate(createCustomerSchema), customerController.createCustomer);
router.get("/", validate(listCustomersQuerySchema), customerController.listCustomers);
router.get("/:id", validate(customerIdParamSchema), customerController.getCustomerById);
router.post(
  "/:id/instruments",
  allowRoles("admin"),
  validate(addCustomerInstrumentSchema),
  customerController.addInstrument
);
router.patch("/:id",allowRoles("admin"), validate(updateCustomerSchema), customerController.updateCustomerById);
router.delete("/:id",allowRoles("admin"), validate(customerIdParamSchema), customerController.deleteCustomerById);
router.delete(
  "/:id/instruments/:customerInstrumentId",allowRoles("admin"),
  validate(removeCustomerInstrumentSchema),
  customerController.removeInstrument
);

router.get(
  "/:id/instruments/:customerInstrumentId",
  validate(getCustomerInstrumentSchema),
  customerController.getCustomerInstrument,
);

router.patch(
  "/:id/instruments/:customerInstrumentId",
  allowRoles("admin"),
  validate(updateCustomerInstrumentSchema),
  customerController.updateCustomerInstrument,
);

export default router;