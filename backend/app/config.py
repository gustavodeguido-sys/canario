from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env")

    database_url: str = "sqlite:///./canario.db"
    dominio_isca: str = "seudominio.dev"
    webhook_segredo: str = ""
    llm_api_key: str = ""
    llm_modelo: str = "claude-opus-5-5"
    cors_origins: list[str] = ["http://localhost:5173"]
    seed_demo: bool = False

settings = Settings()
