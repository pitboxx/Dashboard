FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Копируем файлы проектов
COPY backend/Board.API.csproj backend/
COPY tests/Board.API.Tests/Board.API.Tests.csproj tests/Board.API.Tests/

# Восстанавливаем зависимости
RUN dotnet restore tests/Board.API.Tests/Board.API.Tests.csproj

# Копируем исходники
COPY backend/ backend/
COPY tests/ tests/

# Собираем и запускаем тесты
WORKDIR /src/tests/Board.API.Tests
ENTRYPOINT ["dotnet", "test", "--logger:trx", "--results-directory:/testresults"]