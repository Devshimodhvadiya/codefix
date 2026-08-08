const express = require('express');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Serve static files from the public directory
app.use(express.static(path.join(__dirname, '../public')));

// HTML Page Route Helpers
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/login.html'));
});

app.get('/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/dashboard.html'));
});

app.get('/issues', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/issues.html'));
});

app.get('/issue/:id', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/issue.html'));
});

// Fallback route
app.use((req, res) => {
  res.redirect('/dashboard');
});

app.listen(PORT, () => {
  console.log(`🚀 CodeFix Server running on http://localhost:${PORT}`);
});