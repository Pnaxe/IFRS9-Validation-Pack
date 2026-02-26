"""
Configuration settings for IFRS9 Validation Pack
"""
from pydantic_settings import BaseSettings
from pydantic import field_validator
from typing import List, Union
import os
from dotenv import load_dotenv

load_dotenv()

class Settings(BaseSettings):
    # Database: set USE_SQLITE=true to use SQLite (no MySQL required)
    USE_SQLITE: bool = True
    DATABASE_URL: str = "mysql+pymysql://root:password@localhost:3306/ifrs9_validation"
    DB_HOST: str = "localhost"
    DB_PORT: int = 3306
    DB_USER: str = "root"
    DB_PASSWORD: str = "password"
    DB_NAME: str = "ifrs9_validation"

    @property
    def effective_database_url(self) -> str:
        """Use SQLite if USE_SQLITE is true, otherwise DATABASE_URL (MySQL etc.)."""
        if self.USE_SQLITE:
            return "sqlite:///./ifrs9_data.db"
        return self.DATABASE_URL
    
    # API
    API_HOST: str = "0.0.0.0"
    API_PORT: int = 8000
    API_DEBUG: bool = True
    
    # Security
    SECRET_KEY: str = "your-secret-key-change-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    
    # CORS - Accept comma-separated string or list
    CORS_ORIGINS: Union[str, List[str]] = "http://localhost:3000,http://localhost:5173"
    
    @field_validator('CORS_ORIGINS', mode='before')
    @classmethod
    def parse_cors_origins(cls, v):
        if isinstance(v, str):
            # Handle comma-separated string
            return [origin.strip() for origin in v.split(',') if origin.strip()]
        elif isinstance(v, list):
            return v
        return ["http://localhost:3000", "http://localhost:5173"]
    
    class Config:
        env_file = ".env"
        case_sensitive = True

settings = Settings()
