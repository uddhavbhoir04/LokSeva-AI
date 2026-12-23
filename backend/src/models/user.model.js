const { DataTypes } = require("sequelize");

const OFFICER_ROLES = [
  "JUNIOR",
  "SENIOR",
  "MAIN",
  // Legacy aliases kept for backwards compatibility
  "CLERK",
  "SENIOR_CLERK",
  "APPROVING_OFFICER",
];

// User model — represents an officer account scoped to one office
module.exports = (sequelize) => {
  const User = sequelize.define(
    "User",
    {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      officeId: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        field: "office_id",
      },
      fullNameMr: {
        type: DataTypes.STRING(150),
        allowNull: false,
        field: "full_name_mr",
      },
      fullNameEn: {
        type: DataTypes.STRING(150),
        allowNull: false,
        field: "full_name_en",
      },
      email: {
        type: DataTypes.STRING(180),
        allowNull: false,
        unique: true,
        validate: {
          isEmail: true,
        },
      },
      passwordHash: {
        type: DataTypes.STRING(255),
        allowNull: false,
        field: "password_hash",
      },
      role: {
        type: DataTypes.ENUM(...OFFICER_ROLES),
        allowNull: false,
      },
      supervisorId: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: true,
        field: "supervisor_id",
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
        field: "is_active",
      },
      lastLoginAt: {
        type: DataTypes.DATE,
        allowNull: true,
        field: "last_login_at",
      },
    },
    {
      tableName: "users",
      timestamps: true,
      underscored: true,
      // Never leak password_hash in default queries
      defaultScope: {
        attributes: { exclude: ["passwordHash"] },
      },
      scopes: {
        withPassword: {
          attributes: { include: ["passwordHash"] },
        },
      },
    }
  );

  User.ROLES = OFFICER_ROLES;
  return User;
};
