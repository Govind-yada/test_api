const express = require('express');
const taskRoutes = require('./routes/tasks');

const app = express();

app.use(express.json());

app.get('/', (req, res) => {
  res.status(200).type('html').send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Task Manager API</title>
  <style>
    body { font-family: -apple-system, Segoe UI, Roboto, sans-serif; max-width: 640px; margin: 60px auto; padding: 0 20px; color: #1a1a1a; }
    h1 { font-size: 1.5rem; }
    code { background: #f2f2f2; padding: 2px 6px; border-radius: 4px; }
    table { border-collapse: collapse; width: 100%; margin-top: 16px; }
    th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #eee; font-size: 0.9rem; }
    th { color: #666; font-weight: 600; }
    a { color: #0366d6; }
  </style>
</head>
<body>
  <h1>Task Manager API</h1>
  <p>This is a small Express + in-memory Task Manager API. Data resets whenever the server restarts.</p>
  <table>
    <tr><th>Method</th><th>Path</th><th>Description</th></tr>
    <tr><td>GET</td><td><code>/tasks</code></td><td>List all tasks</td></tr>
    <tr><td>GET</td><td><code>/tasks?status=todo</code></td><td>Filter by status</td></tr>
    <tr><td>GET</td><td><code>/tasks?page=1&amp;limit=10</code></td><td>Paginated list</td></tr>
    <tr><td>POST</td><td><code>/tasks</code></td><td>Create a task</td></tr>
    <tr><td>PUT</td><td><code>/tasks/:id</code></td><td>Update a task</td></tr>
    <tr><td>DELETE</td><td><code>/tasks/:id</code></td><td>Delete a task</td></tr>
    <tr><td>PATCH</td><td><code>/tasks/:id/complete</code></td><td>Mark as complete</td></tr>
    <tr><td>PATCH</td><td><code>/tasks/:id/assign</code></td><td>Assign a task to someone</td></tr>
    <tr><td>GET</td><td><code>/tasks/stats</code></td><td>Counts by status + overdue count</td></tr>
  </table>
  <p style="margin-top: 24px;">Try it now: <a href="/tasks">/tasks</a> &middot; <a href="/tasks/stats">/tasks/stats</a></p>
</body>
</html>`);
});

app.use('/tasks', taskRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

const PORT = process.env.PORT || 3000;

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Task API running on port ${PORT}`);
  });
}

module.exports = app;
