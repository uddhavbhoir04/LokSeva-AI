const { Op } = require("sequelize");

// Normalize legacy role codes to the new 3-tier officer hierarchy
function normalizeRole(role) {
  if (role === "CLERK" || role === "JUNIOR") return "JUNIOR";
  if (role === "SENIOR_CLERK" || role === "SENIOR") return "SENIOR";
  if (role === "APPROVING_OFFICER" || role === "MAIN") return "MAIN";
  return role;
}

// Fetch IDs of all JUNIOR officers directly supervised by a SENIOR officer
async function getTeamJuniorIds(UserModel, seniorUserId) {
  const juniors = await UserModel.findAll({
    where: { supervisorId: seniorUserId },
    attributes: ["id"],
    raw: true,
  });
  return juniors.map((j) => j.id);
}

// Build a Sequelize `where` clause strictly enforcing office + officer hierarchy visibility.
// - MAIN: all applications in their office
// - SENIOR: own applications + applications registered/assigned to their junior team
// - JUNIOR: only applications they created or are explicitly assigned to
async function buildApplicationScopeWhere(user, UserModel) {
  const role = normalizeRole(user.role);
  const baseWhere = { officeId: user.officeId };

  if (role === "MAIN") {
    return baseWhere;
  }

  if (role === "SENIOR") {
    const juniorIds = await getTeamJuniorIds(UserModel, user.id);
    const allowedUserIds = [user.id, ...juniorIds];
    return {
      ...baseWhere,
      [Op.or]: [
        { assignedToUserId: { [Op.in]: allowedUserIds } },
        { createdBy: { [Op.in]: allowedUserIds } },
      ],
    };
  }

  // JUNIOR
  return {
    ...baseWhere,
    [Op.or]: [{ createdBy: user.id }, { assignedToUserId: user.id }],
  };
}

// Check whether an officer is allowed to VIEW a single application record
async function canViewApplication(user, application, UserModel) {
  if (!user || !application) return false;
  if (Number(application.officeId) !== Number(user.officeId)) return false;

  const role = normalizeRole(user.role);
  if (role === "MAIN") return true;

  if (role === "JUNIOR") {
    return (
      Number(application.createdBy) === Number(user.id) ||
      Number(application.assignedToUserId) === Number(user.id)
    );
  }

  if (role === "SENIOR") {
    if (
      Number(application.createdBy) === Number(user.id) ||
      Number(application.assignedToUserId) === Number(user.id)
    ) {
      return true;
    }
    const juniorIds = await getTeamJuniorIds(UserModel, user.id);
    return (
      juniorIds.includes(Number(application.createdBy)) ||
      juniorIds.includes(Number(application.assignedToUserId))
    );
  }

  return false;
}

module.exports = {
  normalizeRole,
  getTeamJuniorIds,
  buildApplicationScopeWhere,
  canViewApplication,
};
