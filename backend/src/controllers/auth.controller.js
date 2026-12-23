const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const env = require("../config/env");
const { User, Office } = require("../models");
const { formatSafeUser } = require("../middleware/auth.middleware");

// POST /api/auth/login
// Authenticates an officer with email + password and returns a signed expiring JWT token
async function login(req, res, next) {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    // Use the withPassword scope because defaultScope excludes password_hash
    const user = await User.scope("withPassword").findOne({
      where: { email },
      include: [{ model: Office, as: "office" }],
    });

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // Record last login time (non-blocking)
    user.lastLoginAt = new Date();
    await user.save();

    // Sign expiring JWT containing subject (user id), role, and officeId
    const token = jwt.sign(
      {
        sub: user.id,
        email: user.email,
        role: user.role,
        officeId: user.officeId,
      },
      env.jwt.secret,
      { expiresIn: env.jwt.expiresIn }
    );

    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      expiresIn: env.jwt.expiresIn,
      user: formatSafeUser(user),
    });
  } catch (error) {
    return next(error);
  }
}

// GET /api/auth/me
// Returns the currently authenticated officer profile and assigned office
async function getMe(req, res) {
  return res.status(200).json({
    success: true,
    user: req.user,
  });
}

module.exports = {
  login,
  getMe,
};
