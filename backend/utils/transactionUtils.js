const mongoose = require("mongoose");

function isUnsupportedTransactionError(error) {
  if (!error) return false;
  if (error.code === 20 || error.codeName === "IllegalOperation") {
    return true;
  }
  const msg = String(error.message || "");
  return (
    /Transaction numbers are only allowed/i.test(msg) ||
    /does not support transactions/i.test(msg) ||
    /replica set/i.test(msg)
  );
}

/**
 * Runs multi-document write operations inside a Mongoose transaction when
 * connected to a replica-set MongoDB deployment (e.g. Atlas). Falls back
 * safely to ordered sequential operations on standalone servers or test stubs.
 */
async function runWithTransactionFallback(work) {
  const isConnected = mongoose.connection && mongoose.connection.readyState === 1;
  if (!isConnected || typeof mongoose.startSession !== "function") {
    const result = await work(null);
    return { result, transactional: false };
  }

  const session = await mongoose.startSession();
  try {
    let txResult;
    await session.withTransaction(async () => {
      txResult = await work(session);
    });
    return { result: txResult, transactional: true };
  } catch (error) {
    if (isUnsupportedTransactionError(error)) {
      const result = await work(null);
      return { result, transactional: false };
    }
    throw error;
  } finally {
    await session.endSession().catch(() => {});
  }
}

module.exports = {
  runWithTransactionFallback,
};
