using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace WealthPath.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class InitialCreate : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "RetirementPlans",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Name = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    CurrentAge = table.Column<int>(type: "int", nullable: false),
                    RetirementAge = table.Column<int>(type: "int", nullable: false),
                    CurrentSavings = table.Column<decimal>(type: "decimal(20,8)", precision: 20, scale: 8, nullable: false),
                    MonthlyContribution = table.Column<decimal>(type: "decimal(20,8)", precision: 20, scale: 8, nullable: false),
                    AnnualReturnPercent = table.Column<decimal>(type: "decimal(20,8)", precision: 20, scale: 8, nullable: false),
                    InflationRatePercent = table.Column<decimal>(type: "decimal(20,8)", precision: 20, scale: 8, nullable: false),
                    AnnualSalary = table.Column<decimal>(type: "decimal(20,8)", precision: 20, scale: 8, nullable: false),
                    EmployerMatchPercent = table.Column<decimal>(type: "decimal(20,8)", precision: 20, scale: 8, nullable: false),
                    EmployerMatchLimitPercent = table.Column<decimal>(type: "decimal(20,8)", precision: 20, scale: 8, nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_RetirementPlans", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_RetirementPlans_CreatedAt",
                table: "RetirementPlans",
                column: "CreatedAt");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "RetirementPlans");
        }
    }
}
