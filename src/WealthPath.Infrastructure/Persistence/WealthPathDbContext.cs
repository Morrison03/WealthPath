using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using WealthPath.Domain.Entities;
using WealthPath.Infrastructure.Identity;

namespace WealthPath.Infrastructure.Persistence;

/// <summary>
/// Manages persistent financial data, user accounts,
/// entity relationships, and database constraints.
/// </summary>
public sealed class WealthPathDbContext
    : IdentityDbContext<ApplicationUser>
{
    /// <summary>
    /// Initializes the database context with its configured options.
    /// </summary>
    public WealthPathDbContext(
        DbContextOptions<WealthPathDbContext> options)
        : base(options)
    {
    }

    public DbSet<SavedRetirementPlan> RetirementPlans
        => Set<SavedRetirementPlan>();

    /// <summary>
    /// Configures Identity tables, financial entity mappings,
    /// ownership relationships, and database indexes.
    /// </summary>
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<SavedRetirementPlan>(entity =>
        {
            entity.ToTable("RetirementPlans");

            entity.HasKey(plan => plan.Id);

            entity.Property(plan => plan.OwnerId)
                .HasMaxLength(450);

            entity.Property(plan => plan.Name)
                .IsRequired()
                .HasMaxLength(100);

            entity.Property(plan => plan.CurrentSavings)
                .HasPrecision(20, 8);

            entity.Property(plan => plan.MonthlyContribution)
                .HasPrecision(20, 8);

            entity.Property(plan => plan.AnnualReturnPercent)
                .HasPrecision(20, 8);

            entity.Property(plan => plan.InflationRatePercent)
                .HasPrecision(20, 8);

            entity.Property(plan => plan.AnnualSalary)
                .HasPrecision(20, 8);

            entity.Property(plan => plan.EmployerMatchPercent)
                .HasPrecision(20, 8);

            entity.Property(plan => plan.EmployerMatchLimitPercent)
                .HasPrecision(20, 8);

            entity.Property(plan => plan.CreatedAt)
                .IsRequired();

            entity.Property(plan => plan.UpdatedAt)
                .IsRequired();

            entity.HasOne<ApplicationUser>()
                .WithMany()
                .HasForeignKey(plan => plan.OwnerId)
                .OnDelete(DeleteBehavior.Restrict);

            entity.HasIndex(plan => plan.CreatedAt);

            entity.HasIndex(plan => new
            {
                plan.OwnerId,
                plan.CreatedAt
            });
        });
    }
}