using Board.API.Models;
using Microsoft.EntityFrameworkCore;

namespace Board.API.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<User> Users => Set<User>();
    public DbSet<BoardModel> Boards => Set<BoardModel>();
    public DbSet<BoardColumn> BoardColumns => Set<BoardColumn>();
    public DbSet<Card> Cards => Set<Card>();
    public DbSet<Comment> Comments => Set<Comment>();
    public DbSet<ActivityLog> ActivityLogs => Set<ActivityLog>();
    public DbSet<Tag> Tags => Set<Tag>();
    public DbSet<CardTag> CardTags => Set<CardTag>();
    public DbSet<BoardMember> BoardMembers => Set<BoardMember>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // User
        modelBuilder.Entity<User>(entity =>
        {
            entity.HasIndex(u => u.Email).IsUnique();
            entity.Property(u => u.Email).HasMaxLength(100);
            entity.Property(u => u.FullName).HasMaxLength(100).IsRequired();
            entity.Property(u => u.Role).HasMaxLength(20).IsRequired();
        });

        // Board
        modelBuilder.Entity<BoardModel>(entity =>
        {
            entity.Property(b => b.Title).HasMaxLength(200).IsRequired();
            entity.Property(b => b.Description).HasMaxLength(1000);
        });

        // BoardColumn
        modelBuilder.Entity<BoardColumn>(entity =>
        {
            entity.Property(c => c.Title).HasMaxLength(200).IsRequired();

            entity.HasOne(c => c.Board)
                  .WithMany(b => b.Columns)
                  .HasForeignKey(c => c.BoardId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // Card
        modelBuilder.Entity<Card>(entity =>
        {
            entity.Property(c => c.Title).HasMaxLength(300).IsRequired();
            entity.Property(c => c.Priority).HasMaxLength(20).IsRequired();

            entity.HasOne(c => c.BoardColumn)
                  .WithMany(col => col.Cards)
                  .HasForeignKey(c => c.BoardColumnId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(c => c.Assignee)
                  .WithMany(u => u.AssignedCards)
                  .HasForeignKey(c => c.AssigneeId)
                  .OnDelete(DeleteBehavior.SetNull);
        });

        // Comment
        modelBuilder.Entity<Comment>(entity =>
        {
            entity.Property(c => c.Content).IsRequired();

            entity.HasOne(c => c.Card)
                  .WithMany(card => card.Comments)
                  .HasForeignKey(c => c.CardId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(c => c.User)
                  .WithMany(u => u.Comments)
                  .HasForeignKey(c => c.UserId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // ActivityLog
        modelBuilder.Entity<ActivityLog>(entity =>
        {
            entity.Property(al => al.Action).HasMaxLength(500).IsRequired();

            entity.HasOne(al => al.Board)
                  .WithMany(b => b.ActivityLogs)
                  .HasForeignKey(al => al.BoardId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(al => al.User)
                  .WithMany(u => u.ActivityLogs)
                  .HasForeignKey(al => al.UserId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // Tag
        modelBuilder.Entity<Tag>(entity =>
        {
            entity.Property(t => t.Name).HasMaxLength(50).IsRequired();
            entity.Property(t => t.Color).HasMaxLength(7);
            entity.HasIndex(t => t.Name).IsUnique();
        });

        // CardTag (many-to-many)
        modelBuilder.Entity<CardTag>(entity =>
        {
            entity.HasKey(ct => new { ct.CardId, ct.TagId });

            entity.HasOne(ct => ct.Card)
                  .WithMany(c => c.CardTags)
                  .HasForeignKey(ct => ct.CardId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(ct => ct.Tag)
                  .WithMany(t => t.CardTags)
                  .HasForeignKey(ct => ct.TagId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // BoardMember (many-to-many)
        modelBuilder.Entity<BoardMember>(entity =>
        {
            entity.HasKey(bm => new { bm.BoardId, bm.UserId });

            entity.HasOne(bm => bm.Board)
                  .WithMany(b => b.Members)
                  .HasForeignKey(bm => bm.BoardId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(bm => bm.User)
                  .WithMany(u => u.BoardMemberships)
                  .HasForeignKey(bm => bm.UserId)
                  .OnDelete(DeleteBehavior.Cascade);
        });
    }
}