const taskService = require('../src/services/taskService');

// Reset the in-memory store before every test so tests don't leak state into each other.
beforeEach(() => {
  taskService._reset();
});

describe('create', () => {
  test('creates a task with defaults applied', () => {
    const task = taskService.create({ title: 'Write tests' });

    expect(task.id).toEqual(expect.any(String));
    expect(task.title).toBe('Write tests');
    expect(task.description).toBe('');
    expect(task.status).toBe('todo');
    expect(task.priority).toBe('medium');
    expect(task.dueDate).toBeNull();
    expect(task.completedAt).toBeNull();
    expect(task.createdAt).toEqual(expect.any(String));
  });

  test('creates a task with all fields provided', () => {
    const task = taskService.create({
      title: 'Ship feature',
      description: 'Ship it today',
      status: 'in_progress',
      priority: 'high',
      dueDate: '2030-01-01T00:00:00.000Z',
    });

    expect(task.description).toBe('Ship it today');
    expect(task.status).toBe('in_progress');
    expect(task.priority).toBe('high');
    expect(task.dueDate).toBe('2030-01-01T00:00:00.000Z');
  });

  test('assigns a unique id to each created task', () => {
    const a = taskService.create({ title: 'A' });
    const b = taskService.create({ title: 'B' });

    expect(a.id).not.toBe(b.id);
  });
});

describe('getAll', () => {
  test('returns an empty array when there are no tasks', () => {
    expect(taskService.getAll()).toEqual([]);
  });

  test('returns all created tasks', () => {
    taskService.create({ title: 'A' });
    taskService.create({ title: 'B' });

    expect(taskService.getAll()).toHaveLength(2);
  });

  test('returns a copy, not the live internal array', () => {
    taskService.create({ title: 'A' });
    const result = taskService.getAll();
    result.push({ title: 'injected' });

    expect(taskService.getAll()).toHaveLength(1);
  });
});

describe('findById', () => {
  test('finds an existing task by id', () => {
    const created = taskService.create({ title: 'Findme' });
    expect(taskService.findById(created.id)).toEqual(created);
  });

  test('returns undefined for a non-existent id', () => {
    expect(taskService.findById('does-not-exist')).toBeUndefined();
  });
});

describe('getByStatus', () => {
  test('returns only tasks with an exact matching status', () => {
    taskService.create({ title: 'A', status: 'todo' });
    taskService.create({ title: 'B', status: 'done' });
    taskService.create({ title: 'C', status: 'todo' });

    const result = taskService.getByStatus('todo');

    expect(result).toHaveLength(2);
    expect(result.every((t) => t.status === 'todo')).toBe(true);
  });

  // BUG-02 (see BUGS.md): getByStatus uses String.includes(), so a query
  // substring can incorrectly match a status it isn't equal to. This test
  // documents the bug rather than fixing it. See BUGS.md for details.
  test.failing('does not perform partial/substring matching on status', () => {
    taskService.create({ title: 'A', status: 'todo' });
    taskService.create({ title: 'B', status: 'done' });

    // 'do' is not a valid status, so an exact-match filter should return nothing.
    const result = taskService.getByStatus('do');
    expect(result).toHaveLength(0);
  });
});

describe('getPaginated', () => {
  beforeEach(() => {
    for (let i = 1; i <= 5; i++) {
      taskService.create({ title: `Task ${i}` });
    }
  });

  test('page 1 returns the first `limit` tasks', () => {
    const result = taskService.getPaginated(1, 2);
    expect(result.map((t) => t.title)).toEqual(['Task 1', 'Task 2']);
  });

  test('page 2 returns the next `limit` tasks', () => {
    const result = taskService.getPaginated(2, 2);
    expect(result.map((t) => t.title)).toEqual(['Task 3', 'Task 4']);
  });

  test('a page past the end returns an empty array', () => {
    const result = taskService.getPaginated(10, 2);
    expect(result).toEqual([]);
  });
});

describe('getStats', () => {
  test('returns zero counts when there are no tasks', () => {
    expect(taskService.getStats()).toEqual({ todo: 0, in_progress: 0, done: 0, overdue: 0 });
  });

  test('counts tasks by status', () => {
    taskService.create({ title: 'A', status: 'todo' });
    taskService.create({ title: 'B', status: 'todo' });
    taskService.create({ title: 'C', status: 'in_progress' });
    taskService.create({ title: 'D', status: 'done' });

    const stats = taskService.getStats();
    expect(stats.todo).toBe(2);
    expect(stats.in_progress).toBe(1);
    expect(stats.done).toBe(1);
  });

  test('counts a task with a past dueDate that is not done as overdue', () => {
    taskService.create({ title: 'Overdue', status: 'todo', dueDate: '2000-01-01T00:00:00.000Z' });

    expect(taskService.getStats().overdue).toBe(1);
  });

  test('does not count a done task with a past dueDate as overdue', () => {
    taskService.create({ title: 'Done but late', status: 'done', dueDate: '2000-01-01T00:00:00.000Z' });

    expect(taskService.getStats().overdue).toBe(0);
  });

  test('does not count a task with a future dueDate as overdue', () => {
    taskService.create({ title: 'Future', status: 'todo', dueDate: '2099-01-01T00:00:00.000Z' });

    expect(taskService.getStats().overdue).toBe(0);
  });

  test('does not count a task with no dueDate as overdue', () => {
    taskService.create({ title: 'No due date', status: 'todo' });

    expect(taskService.getStats().overdue).toBe(0);
  });
});

describe('update', () => {
  test('updates the provided fields and leaves others untouched', () => {
    const created = taskService.create({ title: 'Old title', priority: 'low' });
    const updated = taskService.update(created.id, { title: 'New title' });

    expect(updated.title).toBe('New title');
    expect(updated.priority).toBe('low');
    expect(updated.id).toBe(created.id);
  });

  test('returns null when the task does not exist', () => {
    expect(taskService.update('nope', { title: 'X' })).toBeNull();
  });

  test('persists the update in the store', () => {
    const created = taskService.create({ title: 'Old title' });
    taskService.update(created.id, { title: 'New title' });

    expect(taskService.findById(created.id).title).toBe('New title');
  });
});

describe('remove', () => {
  test('removes an existing task and returns true', () => {
    const created = taskService.create({ title: 'Delete me' });
    expect(taskService.remove(created.id)).toBe(true);
    expect(taskService.findById(created.id)).toBeUndefined();
  });

  test('returns false when the task does not exist', () => {
    expect(taskService.remove('nope')).toBe(false);
  });
});

describe('completeTask', () => {
  test('sets status to done and stamps completedAt', () => {
    const created = taskService.create({ title: 'Finish me' });
    const completed = taskService.completeTask(created.id);

    expect(completed.status).toBe('done');
    expect(completed.completedAt).toEqual(expect.any(String));
  });

  test('returns null when the task does not exist', () => {
    expect(taskService.completeTask('nope')).toBeNull();
  });

  // BUG-03 (see BUGS.md): completeTask hardcodes priority to 'medium',
  // silently discarding whatever priority the task had. Documented, not fixed.
  test.failing('preserves the original priority when completing a task', () => {
    const created = taskService.create({ title: 'High priority', priority: 'high' });
    const completed = taskService.completeTask(created.id);

    expect(completed.priority).toBe('high');
  });
});
