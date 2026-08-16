const request = require('supertest');
const app = require('../src/app');
const taskService = require('../src/services/taskService');

beforeEach(() => {
  taskService._reset();
});

describe('GET /', () => {
  test('happy path: returns a 200 HTML landing page instead of 404ing', async () => {
    const res = await request(app).get('/');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/html/);
    expect(res.text).toMatch(/Task Manager API/);
  });

  test('lists the /tasks endpoints on the landing page', async () => {
    const res = await request(app).get('/');

    expect(res.text).toMatch(/\/tasks/);
    expect(res.text).toMatch(/\/tasks\/stats/);
  });
});

describe('unmatched routes', () => {
  test('returns a JSON 404 instead of Express default HTML error page', async () => {
    const res = await request(app).get('/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Not found' });
  });
});

describe('POST /tasks', () => {
  test('happy path: creates a task and returns 201', async () => {
    const res = await request(app)
      .post('/tasks')
      .send({ title: 'Write tests', priority: 'high' });

    expect(res.status).toBe(201);
    expect(res.body.title).toBe('Write tests');
    expect(res.body.priority).toBe('high');
    expect(res.body.id).toEqual(expect.any(String));
  });

  test('edge case: missing title returns 400', async () => {
    const res = await request(app).post('/tasks').send({ description: 'no title' });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/title/i);
  });

  test('edge case: blank/whitespace-only title returns 400', async () => {
    const res = await request(app).post('/tasks').send({ title: '   ' });

    expect(res.status).toBe(400);
  });

  test('edge case: invalid status returns 400', async () => {
    const res = await request(app).post('/tasks').send({ title: 'X', status: 'not-a-status' });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/status/i);
  });

  test('edge case: invalid priority returns 400', async () => {
    const res = await request(app).post('/tasks').send({ title: 'X', priority: 'urgent' });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/priority/i);
  });

  test('edge case: invalid dueDate returns 400', async () => {
    const res = await request(app).post('/tasks').send({ title: 'X', dueDate: 'not-a-date' });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/dueDate/i);
  });
});

describe('GET /tasks', () => {
  test('happy path: lists all tasks', async () => {
    await request(app).post('/tasks').send({ title: 'A' });
    await request(app).post('/tasks').send({ title: 'B' });

    const res = await request(app).get('/tasks');

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
  });

  test('edge case: returns an empty array when there are no tasks', async () => {
    const res = await request(app).get('/tasks');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  test('edge case: filters by status', async () => {
    await request(app).post('/tasks').send({ title: 'A', status: 'todo' });
    await request(app).post('/tasks').send({ title: 'B', status: 'done' });

    const res = await request(app).get('/tasks?status=done');

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].status).toBe('done');
  });
});

describe('GET /tasks pagination', () => {
  beforeEach(async () => {
    for (let i = 1; i <= 5; i++) {
      await request(app).post('/tasks').send({ title: `Task ${i}` });
    }
  });

  test('page=1 returns the first `limit` tasks, starting from the very first task', async () => {
    const res = await request(app).get('/tasks?page=1&limit=2');

    expect(res.status).toBe(200);
    expect(res.body.map((t) => t.title)).toEqual(['Task 1', 'Task 2']);
  });

  test('page=2 returns the next `limit` tasks', async () => {
    const res = await request(app).get('/tasks?page=2&limit=2');

    expect(res.status).toBe(200);
    expect(res.body.map((t) => t.title)).toEqual(['Task 3', 'Task 4']);
  });

  test('non-numeric page/limit falls back to defaults (page=1, limit=10)', async () => {
    const res = await request(app).get('/tasks?page=abc&limit=xyz');

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(5);
  });
});

describe('PUT /tasks/:id', () => {
  test('happy path: updates an existing task', async () => {
    const created = await request(app).post('/tasks').send({ title: 'Old' });

    const res = await request(app).put(`/tasks/${created.body.id}`).send({ title: 'New' });

    expect(res.status).toBe(200);
    expect(res.body.title).toBe('New');
  });

  test('edge case: returns 404 for a non-existent task', async () => {
    const res = await request(app).put('/tasks/does-not-exist').send({ title: 'New' });

    expect(res.status).toBe(404);
  });

  test('edge case: invalid status in body returns 400', async () => {
    const created = await request(app).post('/tasks').send({ title: 'Old' });

    const res = await request(app)
      .put(`/tasks/${created.body.id}`)
      .send({ status: 'not-a-status' });

    expect(res.status).toBe(400);
  });
});

describe('DELETE /tasks/:id', () => {
  test('happy path: deletes an existing task and returns 204', async () => {
    const created = await request(app).post('/tasks').send({ title: 'Delete me' });

    const res = await request(app).delete(`/tasks/${created.body.id}`);

    expect(res.status).toBe(204);

    const getRes = await request(app).get('/tasks');
    expect(getRes.body).toHaveLength(0);
  });

  test('edge case: returns 404 for a non-existent task', async () => {
    const res = await request(app).delete('/tasks/does-not-exist');

    expect(res.status).toBe(404);
  });

  test('edge case: deleting the same task twice returns 404 on the second attempt', async () => {
    const created = await request(app).post('/tasks').send({ title: 'Delete me once' });

    const first = await request(app).delete(`/tasks/${created.body.id}`);
    const second = await request(app).delete(`/tasks/${created.body.id}`);

    expect(first.status).toBe(204);
    expect(second.status).toBe(404);
  });
});

describe('PATCH /tasks/:id/complete', () => {
  test('happy path: marks a task as done and stamps completedAt', async () => {
    const created = await request(app).post('/tasks').send({ title: 'Finish me' });

    const res = await request(app).patch(`/tasks/${created.body.id}/complete`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('done');
    expect(res.body.completedAt).toEqual(expect.any(String));
  });

  test('edge case: returns 404 for a non-existent task', async () => {
    const res = await request(app).patch('/tasks/does-not-exist/complete');

    expect(res.status).toBe(404);
  });

  test('edge case: completing an already-completed task is idempotent (stays done, still 200)', async () => {
    const created = await request(app).post('/tasks').send({ title: 'Finish me' });
    await request(app).patch(`/tasks/${created.body.id}/complete`);

    const res = await request(app).patch(`/tasks/${created.body.id}/complete`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('done');
  });
});

describe('GET /tasks/stats', () => {
  test('happy path: returns counts by status and overdue count', async () => {
    await request(app).post('/tasks').send({ title: 'A', status: 'todo' });
    await request(app).post('/tasks').send({ title: 'B', status: 'done' });
    await request(app)
      .post('/tasks')
      .send({ title: 'C', status: 'todo', dueDate: '2000-01-01T00:00:00.000Z' });

    const res = await request(app).get('/tasks/stats');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ todo: 2, in_progress: 0, done: 1, overdue: 1 });
  });

  test('edge case: returns zeroed stats when there are no tasks', async () => {
    const res = await request(app).get('/tasks/stats');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ todo: 0, in_progress: 0, done: 0, overdue: 0 });
  });

  test('edge case: a done task with a past dueDate is not counted as overdue', async () => {
    await request(app)
      .post('/tasks')
      .send({ title: 'Done but late', status: 'done', dueDate: '2000-01-01T00:00:00.000Z' });

    const res = await request(app).get('/tasks/stats');

    expect(res.status).toBe(200);
    expect(res.body.overdue).toBe(0);
    expect(res.body.done).toBe(1);
  });
});

describe('PATCH /tasks/:id/assign', () => {
  test('happy path: assigns a task to a user and returns the updated task', async () => {
    const created = await request(app).post('/tasks').send({ title: 'Assign me' });

    const res = await request(app)
      .patch(`/tasks/${created.body.id}/assign`)
      .send({ assignee: 'Priya' });

    expect(res.status).toBe(200);
    expect(res.body.assignee).toBe('Priya');
    expect(res.body.id).toBe(created.body.id);
  });

  test('edge case: returns 404 for a non-existent task', async () => {
    const res = await request(app).patch('/tasks/does-not-exist/assign').send({ assignee: 'Priya' });

    expect(res.status).toBe(404);
  });

  test('edge case: empty string assignee returns 400', async () => {
    const created = await request(app).post('/tasks').send({ title: 'Assign me' });

    const res = await request(app)
      .patch(`/tasks/${created.body.id}/assign`)
      .send({ assignee: '' });

    expect(res.status).toBe(400);
  });

  test('edge case: whitespace-only assignee returns 400', async () => {
    const created = await request(app).post('/tasks').send({ title: 'Assign me' });

    const res = await request(app)
      .patch(`/tasks/${created.body.id}/assign`)
      .send({ assignee: '   ' });

    expect(res.status).toBe(400);
  });

  test('edge case: missing assignee field returns 400', async () => {
    const created = await request(app).post('/tasks').send({ title: 'Assign me' });

    const res = await request(app).patch(`/tasks/${created.body.id}/assign`).send({});

    expect(res.status).toBe(400);
  });

  test('edge case: non-string assignee returns 400', async () => {
    const created = await request(app).post('/tasks').send({ title: 'Assign me' });

    const res = await request(app)
      .patch(`/tasks/${created.body.id}/assign`)
      .send({ assignee: 42 });

    expect(res.status).toBe(400);
  });

  test('re-assigning an already-assigned task overwrites the previous assignee', async () => {
    const created = await request(app).post('/tasks').send({ title: 'Assign me' });
    await request(app).patch(`/tasks/${created.body.id}/assign`).send({ assignee: 'Priya' });

    const res = await request(app)
      .patch(`/tasks/${created.body.id}/assign`)
      .send({ assignee: 'Jordan' });

    expect(res.status).toBe(200);
    expect(res.body.assignee).toBe('Jordan');
  });

  test('trims leading/trailing whitespace from the assignee name', async () => {
    const created = await request(app).post('/tasks').send({ title: 'Assign me' });

    const res = await request(app)
      .patch(`/tasks/${created.body.id}/assign`)
      .send({ assignee: '  Priya  ' });

    expect(res.status).toBe(200);
    expect(res.body.assignee).toBe('Priya');
  });
});
