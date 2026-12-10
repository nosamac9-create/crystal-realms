import os

# tests sign tokens with their own secret, never the one in .env
os.environ["JWT_SECRET"] = "test-secret-only-used-by-the-tests-0123456789"
