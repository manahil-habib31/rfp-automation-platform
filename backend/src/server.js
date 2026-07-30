import express from 'express'
import cors from 'cors'
import { config } from './config/index.js'
import { initSchema } from './db/sqlite.js'
import apiRouter from './api/v1/index.js'

const app = express()

app.use(cors({ origin: config.corsOrigins }))
app.use(express.json())

app.get('/health', (req, res) => res.json({ status: 'ok' }))

app.use('/api/v1', apiRouter)

// Centralized error handler — catches multer errors (bad file type, too large)
// and anything else thrown in a route/controller, and returns clean JSON.
app.use((err, req, res, next) => {
  console.error(err)
  res.status(err.status || 400).json({ error: err.message || 'Unexpected error' })
})

initSchema()

app.listen(config.port, () => {
  console.log(`RFP Automation Platform API running on port ${config.port}`)
})