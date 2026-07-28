#!/usr/bin/env bash
set -e

echo "Setting up backend..."
cd backend
npm install
cp -n .env.example .env || true
cd ..

echo "Setting up frontend..."
cd frontend
npm install
cd ..

echo "Done. Run 'docker compose up' or start chroma/backend/frontend manually (see README.md)."
