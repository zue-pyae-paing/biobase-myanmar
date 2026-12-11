
import * as serviceRecordService from "../services/serviceRecord.service.js";

import {
  createServiceRecordPdf,
} from "../services/serviceRecordPdf.service.js";

// --------------------------------------------------
// Create Service Record
// --------------------------------------------------

export async function createServiceRecord(req, res, next) {
  try {
    const userId = req.user?._id ?? req.user?.id;

    const record = await serviceRecordService.createServiceRecord(
      req.validated.body,
      userId,
    );

    return res.status(201).json({
      success: true,
      message: "Service record created successfully",
      data: record,
    });
  } catch (error) {
    return next(error);
  }
}

// --------------------------------------------------
// List Service Records
// --------------------------------------------------

export async function listServiceRecords(req, res, next) {
  try {
    const result = await serviceRecordService.listServiceRecords(
      req.validated.query,
    );

    return res.status(200).json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error) {
    return next(error);
  }
}

// --------------------------------------------------
// Get Service Record By ID
// --------------------------------------------------

export async function getServiceRecordById(req, res, next) {
  try {
    const record = await serviceRecordService.getServiceRecordById(
      req.validated.params.id,
    );

    return res.status(200).json({
      success: true,
      data: record,
    });
  } catch (error) {
    return next(error);
  }
}

// --------------------------------------------------
// Update Service Record
// --------------------------------------------------

export async function updateServiceRecordById(req, res, next) {
  try {
    const record = await serviceRecordService.updateServiceRecordById(
      req.validated.params.id,
      req.validated.body,
    );

    return res.status(200).json({
      success: true,
      message: "Service record updated successfully",
      data: record,
    });
  } catch (error) {
    return next(error);
  }
}

// --------------------------------------------------
// Delete Service Record
// --------------------------------------------------

export async function deleteServiceRecordById(req, res, next) {
  try {
    await serviceRecordService.deleteServiceRecordById(
      req.validated.params.id,
    );

    return res.status(200).json({
      success: true,
      message: "Service record deleted successfully",
    });
  } catch (error) {
    return next(error);
  }
}

// --------------------------------------------------
// Export Service Record PDF
// --------------------------------------------------

export async function exportServiceRecordPdf(req, res, next) {
  try {
    const record = await serviceRecordService.getServiceRecordById(
      req.validated.params.id,
    );

    // PDF service handles headers and streams directly to response.
    createServiceRecordPdf(record, res);

  } catch (error) {
    console.error("Export Service Record PDF Error:", error);

    if (!res.headersSent) {
      return next(error);
    }

    return res.destroy(error);
  }
}
