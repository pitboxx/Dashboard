using Board.API.Data;
using Microsoft.EntityFrameworkCore;

namespace Board.API.Tests.TestHelpers;

/// <summary>
/// Фабрика для создания InMemory DbContext в тестах
/// </summary>
public static class DbContextFactory
{
    public static AppDbContext CreateInMemoryDbContext(string databaseName)
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(databaseName)
            .Options;
        return new AppDbContext(options);
    }
}