import 'dotenv/config'

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: process.env.PORT || 8000,

  // SQLite (lightweight structured storage — no personal/client identity data per plan Section 12/14.2)
  sqliteFile: process.env.SQLITE_FILE || '../data/app.db',

  anthropicApiKey: process.env.ANTHROPIC_API_KEY || '',

  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173').split(','),

  uploadDir: process.env.UPLOAD_DIR || '../data/uploads',
}
