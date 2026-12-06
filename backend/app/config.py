from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application configuration loaded from environment variables or .env."""

    app_name: str = "ClientFlow API"
    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/clientflow"
    cors_origins: list[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]
    secret_key: str = "change-me-in-production"
    access_token_expire_minutes: int = 60 * 24

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
