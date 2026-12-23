// Configurable 15-day service-limit rules for income certificate applications.
// Note: Prototype defaults follow Maharashtra's published 15-day service limit.
const slaConfig = {
  // Default number of days from a COMPLETE application date to the due date
  defaultServiceDays: Number(process.env.SERVICE_LIMIT_DAYS) || 15,

  // Number of days before due date considered "Immediate Attention" (Urgent)
  immediateAttentionDays: Number(process.env.URGENT_THRESHOLD_DAYS) || 3,

  // If true, a corrected submission restarts the 15-day clock from the new complete date
  resetClockOnCorrection:
    String(process.env.RESET_CLOCK_ON_CORRECTION || "true").toLowerCase() !==
    "false",
};

module.exports = slaConfig;
