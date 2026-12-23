const { DataTypes } = require("sequelize");

// Office model — represents a citizen facilitation office.
// Officers and applications are strictly scoped to one office.
module.exports = (sequelize) => {
  const Office = sequelize.define(
    "Office",
    {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      code: {
        type: DataTypes.STRING(32),
        allowNull: false,
        unique: true,
      },
      nameMr: {
        type: DataTypes.STRING(200),
        allowNull: false,
        field: "name_mr",
      },
      nameEn: {
        type: DataTypes.STRING(200),
        allowNull: false,
        field: "name_en",
      },
      taluka: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      district: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
        field: "is_active",
      },
    },
    {
      tableName: "offices",
      timestamps: true,
      underscored: true,
    }
  );

  return Office;
};
