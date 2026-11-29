import { describe, expect, it } from 'vitest';
import {
  ORDER_STATUSES,
  VALIDATION_MESSAGES as MSG,
  validateNewOrder,
  validateOrderUpdate,
  type OrderBody,
} from '../../api/validation';

type Case = { name: string, body: OrderBody, message: string };

const ITEM = { name: 'Margherita Pizza', quantity: 2 };

// Item rules are shared by POST and PUT; each case is one invalid item.
const INVALID_ITEMS: { name: string, item: unknown, message: string }[] = [
  { name: 'missing name', item: { quantity: 1 }, message: MSG.itemName },
  { name: 'empty name', item: { name: '', quantity: 1 }, message: MSG.itemName },
  { name: 'blank name', item: { name: '   ', quantity: 1 }, message: MSG.itemName },
  { name: 'numeric name', item: { name: 5, quantity: 1 }, message: MSG.itemName },
  { name: 'missing quantity', item: { name: 'Margherita Pizza' }, message: MSG.itemQuantity },
  { name: 'zero quantity', item: { name: 'Margherita Pizza', quantity: 0 }, message: MSG.itemQuantity },
  { name: 'negative quantity', item: { name: 'Margherita Pizza', quantity: -1 }, message: MSG.itemQuantity },
  { name: 'string quantity', item: { name: 'Margherita Pizza', quantity: '2' }, message: MSG.itemQuantity },
  { name: 'null quantity', item: { name: 'Margherita Pizza', quantity: null }, message: MSG.itemQuantity },
];

const expectInvalid = (cases: Case[], validate: (body: OrderBody) => unknown): void => {
  for (const { name, body, message } of cases) {
    expect.soft(validate(body), name).toEqual({ ok: false, message });
  }
};

describe('validateNewOrder (POST /api/orders)', () => {
  it('UNIT-VAL-01 accepts a valid order, trims the sender and keeps the contents', () => {
    const contents = [ITEM, { name: 'Pepperoni Pizza', quantity: 1 }];

    const result = validateNewOrder({ sender: '  Ada  ', contents });

    expect(result).toEqual({ ok: true, value: { sender: 'Ada', contents } });
  });

  it('UNIT-VAL-02 drops fields the client may not set', () => {
    const body = { sender: 'Ada', contents: [ITEM], status: 'DELIVERED', id: 'order-001' };

    expect(validateNewOrder(body)).toEqual({ ok: true, value: { sender: 'Ada', contents: [ITEM] } });
  });

  it('UNIT-VAL-03 rejects a missing or invalid sender', () => {
    const senders: [name: string, sender: unknown][] = [
      ['missing', undefined],
      ['empty', ''],
      ['blank', '   '],
      ['number', 123],
      ['null', null],
      ['array', ['Ada']],
    ];

    expectInvalid(
      senders.map(([name, sender]) => ({ name, body: { sender, contents: [ITEM] }, message: MSG.senderRequired })),
      validateNewOrder,
    );
  });

  it('UNIT-VAL-04 rejects missing, empty or non-array contents', () => {
    const contentsCases: [name: string, contents: unknown][] = [
      ['missing', undefined],
      ['empty array', []],
      ['string', 'Margherita Pizza'],
      ['object', ITEM],
      ['null', null],
    ];

    expectInvalid(
      contentsCases.map(([name, contents]) => ({ name, body: { sender: 'Ada', contents }, message: MSG.contentsRequired })),
      validateNewOrder,
    );
  });

  it('UNIT-VAL-05 rejects an invalid item', () => {
    expectInvalid(
      INVALID_ITEMS.map(({ name, item, message }) => ({ name, body: { sender: 'Ada', contents: [ITEM, item] }, message })),
      validateNewOrder,
    );
  });

  it('UNIT-VAL-06 reports the first problem: sender, then contents, then items in order', () => {
    expectInvalid(
      [
        { name: 'sender before contents', body: { sender: '', contents: [] }, message: MSG.senderRequired },
        { name: 'name before quantity', body: { sender: 'Ada', contents: [{ name: '', quantity: 0 }] }, message: MSG.itemName },
        {
          name: 'first invalid item wins',
          body: { sender: 'Ada', contents: [{ name: 'Margherita Pizza', quantity: 0 }, { name: '' }] },
          message: MSG.itemQuantity,
        },
      ],
      validateNewOrder,
    );
  });
});

describe('validateOrderUpdate (PUT /api/orders/:id)', () => {
  it('UNIT-VAL-07 accepts an empty update', () => {
    expect(validateOrderUpdate({})).toEqual({ ok: true, value: {} });
  });

  it('UNIT-VAL-08 returns only the fields that were sent', () => {
    const cases: { body: OrderBody, value: object }[] = [
      { body: { sender: '  Grace ' }, value: { sender: 'Grace' } },
      { body: { status: 'CANCELED' }, value: { status: 'CANCELED' } },
      { body: { contents: [ITEM] }, value: { contents: [ITEM] } },
      {
        body: { sender: 'Grace', status: 'DELIVERING', contents: [ITEM] },
        value: { sender: 'Grace', status: 'DELIVERING', contents: [ITEM] },
      },
    ];

    for (const { body, value } of cases) {
      expect.soft(validateOrderUpdate(body), JSON.stringify(body)).toEqual({ ok: true, value });
    }
  });

  it('UNIT-VAL-09 accepts every order status', () => {
    for (const status of ORDER_STATUSES) {
      expect.soft(validateOrderUpdate({ status }), status).toEqual({ ok: true, value: { status } });
    }
  });

  it('UNIT-VAL-10 rejects an unknown status, including wrong case', () => {
    const statuses: unknown[] = ['received', 'SHIPPED', '', ' RECEIVED', null, 1];

    expectInvalid(
      statuses.map((status) => ({ name: JSON.stringify(status), body: { status }, message: MSG.status })),
      validateOrderUpdate,
    );
  });

  it('UNIT-VAL-11 rejects an invalid sender', () => {
    const senders: unknown[] = ['', '   ', null, 42];

    expectInvalid(
      senders.map((sender) => ({ name: JSON.stringify(sender), body: { sender }, message: MSG.senderInvalid })),
      validateOrderUpdate,
    );
  });

  it('UNIT-VAL-12 rejects invalid contents and invalid items', () => {
    const contentsCases: [name: string, contents: unknown][] = [
      ['empty array', []],
      ['null', null],
      ['string', 'Margherita Pizza'],
    ];

    expectInvalid(
      [
        ...contentsCases.map(([name, contents]) => ({ name, body: { contents }, message: MSG.contentsInvalid })),
        ...INVALID_ITEMS.map(({ name, item, message }) => ({ name, body: { contents: [item] }, message })),
      ],
      validateOrderUpdate,
    );
  });

  it('UNIT-VAL-13 ignores fields that are not updatable, so an order cannot be renamed', () => {
    const body = { id: 'order-hijacked', extra: true } as OrderBody;

    expect(validateOrderUpdate(body)).toEqual({ ok: true, value: {} });
  });

  it('UNIT-VAL-14 reports the first problem: sender, then status, then contents', () => {
    expectInvalid(
      [
        { name: 'sender first', body: { sender: '', status: 'NOPE', contents: [] }, message: MSG.senderInvalid },
        { name: 'status before contents', body: { status: 'NOPE', contents: [] }, message: MSG.status },
      ],
      validateOrderUpdate,
    );
  });
});

// Each test asserts the CORRECT behaviour and is marked it.fails() while the defect exists.
// When a defect is fixed, Vitest reports the test as failing: remove .fails.
describe('known defects', () => {
  const unchecked: { name: string, item: { name: string, quantity: number } }[] = [
    { name: 'item not on the menu', item: { name: 'Sushi', quantity: 1 } },
    { name: 'fractional quantity', item: { name: 'Margherita Pizza', quantity: 1.5 } },
    { name: 'absurd quantity', item: { name: 'Margherita Pizza', quantity: 1_000_000 } },
  ];

  for (const { name, item } of unchecked) {
    it.fails(`§5.4 rejects ${name}`, () => {
      expect(validateNewOrder({ sender: 'Ada', contents: [item] })).toMatchObject({ ok: false });
    });
  }

  it.fails('§5.12 a missing body is a validation error, not an exception', () => {
    expect(validateNewOrder(undefined as unknown as OrderBody)).toMatchObject({ ok: false });
  });

  it.fails('§5.13 a null item is a validation error, not an exception', () => {
    expect(validateNewOrder({ sender: 'Ada', contents: [ITEM, null] })).toEqual({ ok: false, message: MSG.itemName });
  });
});
