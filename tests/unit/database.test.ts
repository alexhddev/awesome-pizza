import { beforeEach, describe, expect, it, vi } from 'vitest';

type Database = typeof import('../../api/database');

// database.ts keeps orders in a module-level array. A fresh module per test means
// one test's addOrder/updateOrderById cannot leak into the next.
let db: Database;

beforeEach(async () => {
  vi.resetModules();
  db = await vi.importActual<Database>('../../api/database');
});

const NOW = 1_767_268_800_000;

describe('generateOrderId', () => {
  it('UNIT-DB-01 builds order-<timestamp>-<random> from Date.now and Math.random', () => {
    vi.spyOn(Date, 'now').mockReturnValue(NOW);
    vi.spyOn(Math, 'random').mockReturnValue(0.4567);

    expect(db.generateOrderId()).toBe(`order-${NOW}-456`);
  });

  it('UNIT-DB-02 keeps the random part between 0 and 999', () => {
    const cases: { random: number, suffix: string }[] = [
      { random: 0, suffix: '0' },
      { random: 0.0019, suffix: '1' },
      { random: 0.9999, suffix: '999' },
    ];
    vi.spyOn(Date, 'now').mockReturnValue(NOW);

    for (const { random, suffix } of cases) {
      vi.spyOn(Math, 'random').mockReturnValue(random);
      expect.soft(db.generateOrderId(), `Math.random() = ${random}`).toBe(`order-${NOW}-${suffix}`);
    }
  });

  it('UNIT-DB-03 real ids match the documented format', () => {
    expect(db.generateOrderId()).toMatch(/^order-\d{13}-\d{1,3}$/);
  });

  // Only 1000 random suffixes per millisecond: two orders in the same millisecond collide 1 time in 1000.
  it.fails('§5.14 orders created in the same millisecond get distinct ids', () => {
    vi.spyOn(Date, 'now').mockReturnValue(NOW);
    vi.spyOn(Math, 'random').mockReturnValue(0.5);

    const first = db.addOrder({ sender: 'A', status: 'RECEIVED', contents: [{ name: 'Margherita Pizza', quantity: 1 }] });
    const second = db.addOrder({ sender: 'B', status: 'RECEIVED', contents: [{ name: 'Margherita Pizza', quantity: 1 }] });

    expect(second.id).not.toBe(first.id);
  });
});

describe('findOrderById', () => {
  it('UNIT-DB-04 returns a seeded order', () => {
    expect(db.findOrderById('order-001')).toEqual({
      id: 'order-001',
      sender: 'John Doe',
      status: 'RECEIVED',
      contents: [
        { name: 'Margherita Pizza', quantity: 2 },
        { name: 'Pepperoni Pizza', quantity: 1 },
      ],
    });
  });

  it('UNIT-DB-05 matches the id exactly', () => {
    for (const id of ['order-999', 'ORDER-001', 'order-00', ' order-001', '']) {
      expect.soft(db.findOrderById(id), `"${id}"`).toBeUndefined();
    }
  });
});

describe('updateOrderById', () => {
  it('UNIT-DB-06 merges only the fields given', () => {
    const updated = db.updateOrderById('order-001', { status: 'DELIVERING' });

    expect(updated).toEqual({ ...db.orders[0], status: 'DELIVERING' });
    expect(updated?.sender).toBe('John Doe');
    expect(db.findOrderById('order-001')).toBe(updated);
  });

  it('UNIT-DB-07 replaces contents as a whole', () => {
    const contents = [{ name: 'BBQ Chicken Pizza', quantity: 4 }];

    const updated = db.updateOrderById('order-001', { contents });

    expect(updated?.contents).toEqual(contents);
  });

  it('UNIT-DB-08 returns null for an unknown id and changes nothing', () => {
    const before = structuredClone(db.orders);

    expect(db.updateOrderById('order-999', { status: 'CANCELED' })).toBeNull();
    expect(db.orders).toEqual(before);
  });

  it('UNIT-DB-09 leaves the other orders untouched', () => {
    const others = structuredClone(db.orders.slice(1));

    db.updateOrderById('order-001', { sender: 'Someone Else', status: 'CANCELED' });

    expect(db.orders.slice(1)).toEqual(others);
  });

  it('UNIT-DB-10 with an empty update returns the order unchanged', () => {
    const before = structuredClone(db.findOrderById('order-002'));

    expect(db.updateOrderById('order-002', {})).toEqual(before);
  });
});

describe('addOrder', () => {
  it('UNIT-DB-11 assigns an id, appends the order and makes it findable', () => {
    vi.spyOn(Date, 'now').mockReturnValue(NOW);
    vi.spyOn(Math, 'random').mockReturnValue(0.123);
    const count = db.orders.length;
    const data = { sender: 'Test', status: 'RECEIVED' as const, contents: [{ name: 'Quattro Stagioni', quantity: 2 }] };

    const created = db.addOrder(data);

    expect(created).toEqual({ id: `order-${NOW}-123`, ...data });
    expect(db.orders).toHaveLength(count + 1);
    expect(db.orders.at(-1)).toBe(created);
    expect(db.findOrderById(created.id)).toBe(created);
  });

  it('UNIT-DB-12 does not mutate the input object', () => {
    const data = { sender: 'Test', status: 'RECEIVED' as const, contents: [{ name: 'Quattro Stagioni', quantity: 2 }] };

    db.addOrder(data);

    expect(data).not.toHaveProperty('id');
  });

  it('UNIT-DB-13 each test starts from the seeded orders', () => {
    expect(db.orders.map((o) => [o.id, o.status])).toEqual([
      ['order-001', 'RECEIVED'],
      ['order-002', 'DELIVERING'],
      ['order-003', 'DELIVERED'],
    ]);
  });
});
