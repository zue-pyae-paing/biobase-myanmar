import * as customerService from "../services/customer.service.js";

export async function createCustomer(req, res, next) {
  try {
    const customer = await customerService.createCustomer(req.validated.body);
    return res.status(201).json({
      success: true,
      data: customer,
    });
  } catch (err) {
    next(err);
  }
}

export async function listCustomers(req, res, next) {
  try {
    const result = await customerService.listCustomers(req.validated.query);
    return res.status(200).json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (err) {
    next(err);
  }
}

export async function getCustomerById(req, res, next) {
  try {
    const customer = await customerService.getCustomerById(req.validated.params.id);
    return res.status(200).json({
      success: true,
      data: customer,
    });
  } catch (err) {
    next(err);
  }
}

export async function addInstrument(req, res, next) {
  try {
    const added = await customerService.addInstrumentToCustomer(
      req.validated.params.id,
      req.validated.body
    );
    return res.status(201).json({
      success: true,
      data: added,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateCustomerById(req, res, next) {
  try {
    const customer = await customerService.updateCustomerById(
      req.validated.params.id,
      req.validated.body
    );
    return res.status(200).json({
      success: true,
      data: customer,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteCustomerById(req, res, next) {
  try {
    await customerService.deleteCustomerById(req.validated.params.id);
    return res.status(200).json({
      success: true,
      message: "Customer deleted successfully",
    });
  } catch (err) {
    next(err);
  }
}

export async function removeInstrument(req, res, next) {
  try {
    const updatedCustomer = await customerService.removeInstrumentFromCustomer(
      req.validated.params.id,
      req.validated.params.customerInstrumentId
    );
    return res.status(200).json({
      success: true,
      data: updatedCustomer,
    });
  } catch (err) {
    next(err);
  }
}

export async function getCustomerInstrument(req, res, next) {
  try {
    const item = await customerService.getCustomerInstrumentById(
      req.validated.params.id,
      req.validated.params.customerInstrumentId,
    );
    return res.status(200).json({
      success: true,
      data: item,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateCustomerInstrument(req, res, next) {
  try {
    const updatedItem = await customerService.updateCustomerInstrument(
      req.validated.params.id,
      req.validated.params.customerInstrumentId,
      req.validated.body,
    );
    return res.status(200).json({
      success: true,
      data: updatedItem,
    });
  } catch (err) {
    next(err);
  }
}