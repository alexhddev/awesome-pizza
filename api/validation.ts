import { order } from '../model/Model';

export type OrderStatus = order['status'];
export type OrderItem = order['contents'][number];

/** Request body as it arrives from express.json(): any field may be missing or of any type. */
export type OrderBody = {
    sender?: unknown,
    status?: unknown,
    contents?: unknown
};

export type NewOrderData = Pick<order, 'sender' | 'contents'>;

export type ValidationResult<T> =
    | { ok: true, value: T }
    | { ok: false, message: string };

export const ORDER_STATUSES: readonly OrderStatus[] = ['RECEIVED', 'DELIVERING', 'DELIVERED', 'CANCELED'];

export const VALIDATION_MESSAGES = {
    senderRequired: 'Order sender is required and must be a non-empty string',
    contentsRequired: 'Order contents are required and must be a non-empty array',
    senderInvalid: 'Order sender must be a non-empty string',
    contentsInvalid: 'Order contents must be a non-empty array',
    itemName: 'Each order item must have a valid name',
    itemQuantity: 'Each order item must have a valid quantity (positive number)',
    status: `Status must be one of: ${ORDER_STATUSES.join(', ')}`
} as const;

const isNonEmptyString = (value: unknown): value is string =>
    typeof value === 'string' && value.trim() !== '';

// Returns the message for the first invalid item, or null when every item is valid.
// A null item throws, as it did when this logic lived in the route handlers (the handler answers 500).
const validateItems = (contents: unknown[]): string | null => {
    for (const item of contents) {
        const { name, quantity } = item as { name?: unknown, quantity?: unknown };

        if (!isNonEmptyString(name)) {
            return VALIDATION_MESSAGES.itemName;
        }

        if (typeof quantity !== 'number' || !quantity || quantity <= 0) {
            return VALIDATION_MESSAGES.itemQuantity;
        }
    }
    return null;
};

/** Validates a POST /api/orders body. The sender is trimmed; contents are passed through unchanged. */
export const validateNewOrder = (body: OrderBody): ValidationResult<NewOrderData> => {
    const { sender, contents } = body;

    if (!isNonEmptyString(sender)) {
        return { ok: false, message: VALIDATION_MESSAGES.senderRequired };
    }

    if (!Array.isArray(contents) || contents.length === 0) {
        return { ok: false, message: VALIDATION_MESSAGES.contentsRequired };
    }

    const itemError = validateItems(contents);
    if (itemError) {
        return { ok: false, message: itemError };
    }

    return { ok: true, value: { sender: sender.trim(), contents: contents as OrderItem[] } };
};

/** Validates a PUT /api/orders/:id body. Only the fields that are present end up in the update. */
export const validateOrderUpdate = (body: OrderBody): ValidationResult<Partial<order>> => {
    const { sender, status, contents } = body;
    const updateData: Partial<order> = {};

    if (sender !== undefined) {
        if (!isNonEmptyString(sender)) {
            return { ok: false, message: VALIDATION_MESSAGES.senderInvalid };
        }
        updateData.sender = sender.trim();
    }

    if (status !== undefined) {
        if (!ORDER_STATUSES.includes(status as OrderStatus)) {
            return { ok: false, message: VALIDATION_MESSAGES.status };
        }
        updateData.status = status as OrderStatus;
    }

    if (contents !== undefined) {
        if (!Array.isArray(contents) || contents.length === 0) {
            return { ok: false, message: VALIDATION_MESSAGES.contentsInvalid };
        }

        const itemError = validateItems(contents);
        if (itemError) {
            return { ok: false, message: itemError };
        }
        updateData.contents = contents as OrderItem[];
    }

    return { ok: true, value: updateData };
};
