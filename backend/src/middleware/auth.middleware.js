const jwt = require("jsonwebtoken");
const env = require("../config/env");
const { User, Office } = require("../models");

const { normalizeRole } = require("../utils/accessScope");

// Format a safe user payload (never includes passwordHash)
function formatSafeUser(user) {
  return {
    id: user.id,
    officeId: user.officeId,
    supervisorId: user.supervisorId || null,
    fullNameMr: user.fullNameMr,
    fullNameEn: user.fullNameEn,
    email: user.email,
    role: normalizeRole(user.role),
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt,
    office: user.office
      ? {
          id: user.office.id,
          code: user.office.code,
          nameMr: user.office.nameMr,
          nameEn: user.office.nameEn,
          taluka: user.office.taluka,
          district: user.office.district,
        }
      : null,
  };
}

// 1. Authentication middleware: verifies Bearer JWT and confirms officer is still active
async function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization || "";

  if (!authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: "Authentication token missing",
    });
  }

  const token = authHeader.slice(7).trim();

  try {
    const decoded = jwt.verify(token, env.jwt.secret);

    // Fetch current user + office from database so deactivated accounts lose access immediately
    const user = await User.findByPk(decoded.sub, {
      include: [{ model: Office, as: "office" }],
    });

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: "Account not found or inactive",
      });
    }

    req.user = formatSafeUser(user);
    return next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Authentication token has expired. Please login again.",
      });
    }

    return res.status(401).json({
      success: false,
      message: "Invalid authentication token",
    });
  }
}

// 2. Role-checking middleware factory: restricts routes to specific officer roles
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const allowed = allowedRoles.map(normalizeRole);
    if (!allowed.includes(normalizeRole(req.user.role))) {
      return res.status(403).json({
        success: false,
        errorCode: "FORBIDDEN",
        message: `Access denied. Required role: ${allowedRoles.join(" or ")}`,
      });
    }

    return next();
  };
}

// 3. Office-scope helper: ensures an officer can only access records in their own office
function ensureSameOffice(recordOfficeId, userOfficeId) {
  return Number(recordOfficeId) === Number(userOfficeId);
}

module.exports = {
  verifyToken,
  requireRole,
  ensureSameOffice,
  formatSafeUser,
};
