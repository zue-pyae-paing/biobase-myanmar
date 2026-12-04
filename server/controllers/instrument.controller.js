import * as instrumentService from "../services/instrument.service.js";

export async function createInstrument(req, res, next) {
  try {
    const instrument = await instrumentService.createInstrument(req.validated.body);
    return res.status(201).json({
      success: true,
      data: instrument,
    });
  } catch (err) {
    next(err);
  }
}

export async function listInstruments(req, res, next) {
  try {
    const result = await instrumentService.listInstruments(req.validated.query);
    return res.status(200).json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (err) {
    next(err);
  }
}

export async function getInstrumentById(req, res, next) {
  try {
    const instrument = await instrumentService.getInstrumentById(req.validated.params.id);
    return res.status(200).json({
      success: true,
      data: instrument,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateInstrumentById(req, res, next) {
  try {
    const instrument = await instrumentService.updateInstrumentById(
      req.validated.params.id,
      req.validated.body
    );
    return res.status(200).json({
      success: true,
      data: instrument,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteInstrumentById(req, res, next) {
  try {
    await instrumentService.deleteInstrumentById(req.validated.params.id);
    return res.status(200).json({
      success: true,
      message: "Instrument deleted successfully",
    });
  } catch (err) {
    next(err);
  }
}