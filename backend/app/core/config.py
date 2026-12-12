from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""
    PROJECT_NAME: str = "MediHist-ai"
    VERSION: str = "0.1.0"
    GEMINI_API_KEY: str
    SUPABASE_URL: str
    SUPABASE_KEY: str

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
