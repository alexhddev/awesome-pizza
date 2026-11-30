# Pizza App Playwright Tests

Playwright + TypeScript test suite for a small Express/vanilla JS pizza-ordering app: UI, API, E2E, accessibility (axe), mobile and security tests built from a written test plan, plus Vitest unit tests, a Bruno API collection and Swagger docs. Known app defects are documented as expected-failure tests.

**Topics:** `playwright` · `typescript` · `test-automation` · `e2e-testing` · `api-testing` · `vitest` · `unit-testing` · `bruno` · `swagger` · `openapi` · `accessibility-testing` · `axe-core` · `page-object-model` · `express` · `nodejs` · `qa` · `test-plan` · `security-testing` · `claude-code`

## The App

A RESTful API for managing daily menu and pizza orders built with Express.js and TypeScript.

## Features

- **Daily Menu API**: Get the current pizza menu
- **Orders API**: Full CRUD operations for pizza orders
- **In-memory Database**: Fast development and testing
- **TypeScript**: Type-safe development
- **CORS Support**: Ready for frontend integration

## Getting Started

### Prerequisites

- Node.js (v16 or higher)
- npm or yarn

### Installation

1. Clone the repository
2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

The server will start on `http://localhost:3000`

### Scripts

- `npm run dev` - Start development server with hot reload
- `npm start` - Start production server
- `npm run build` - Build TypeScript to JavaScript
- `npm run test:unit` - Run the Vitest unit tests (no server needed)

## API Endpoints

### Daily Menu

#### GET /api/daily-menu
Returns the current daily pizza menu.

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "name": "Margherita Pizza",
      "description": "Classic pizza with fresh tomatoes, mozzarella cheese, and basil",
      "imageUrl": "https://example.com/margherita.jpg"
    }
  ],
  "message": "Daily menu retrieved successfully"
}
```

### Orders

#### GET /api/orders/:id
Get a specific order by ID.

**Parameters:**
- `id` (string) - Order ID

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "order-001",
    "name": "John Doe",
    "status": "RECEIVED",
    "contents": [
      {
        "name": "Margherita Pizza",
        "quantity": 2
      }
    ]
  },
  "message": "Order retrieved successfully"
}
```

#### POST /api/orders
Create a new order.

**Body:**
```json
{
  "name": "Customer Name",
  "contents": [
    {
      "name": "Pizza Name",
      "quantity": 2
    }
  ]
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "order-1698123456789-123",
    "name": "Customer Name",
    "status": "RECEIVED",
    "contents": [
      {
        "name": "Pizza Name",
        "quantity": 2
      }
    ]
  },
  "message": "Order created successfully"
}
```

#### PUT /api/orders/:id
Update an existing order.

**Parameters:**
- `id` (string) - Order ID

**Body (all fields optional):**
```json
{
  "name": "Updated Customer Name",
  "status": "DELIVERING",
  "contents": [
    {
      "name": "Updated Pizza Name",
      "quantity": 3
    }
  ]
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "order-001",
    "name": "Updated Customer Name",
    "status": "DELIVERING",
    "contents": [
      {
        "name": "Updated Pizza Name",
        "quantity": 3
      }
    ]
  },
  "message": "Order updated successfully"
}
```

## Data Models

### Menu Entry
```typescript
type menu_entry = {
    name: string,
    description: string,
    imageUrl: string
}
```

### Order
```typescript
type order = {
    id: string,
    name: string,
    status: 'RECEIVED' | 'DELIVERING' | 'DELIVERED' | 'CANCELED'
    contents: {
        name: string,
        quantity: number
    }[]
}
```

## Order Status

Orders have four possible statuses:
- `RECEIVED` - Order has been received and is being prepared
- `DELIVERING` - Order is out for delivery
- `DELIVERED` - Order has been successfully delivered
- `CANCELED` - Order has been canceled

## Error Handling

All endpoints return standardized error responses:

```json
{
  "success": false,
  "error": "Error type",
  "message": "Detailed error message"
}
```

Common HTTP status codes:
- `200` - Success
- `201` - Created (for POST requests)
- `400` - Bad Request (validation errors)
- `404` - Not Found
- `500` - Internal Server Error

## Development

The API uses an in-memory database for simplicity. Data will be reset when the server restarts. For production use, consider integrating with a persistent database like PostgreSQL or MongoDB.

## Unit Tests

Unit tests for the server-side helpers use [Vitest](https://vitest.dev/). They import the modules directly, so they need no running server or browser and finish in a second or two.

```bash
npm install          # installs vitest (a dev dependency)
npm run test:unit    # run once
npx vitest           # watch mode
```

| File | What it tests |
|---|---|
| `tests/unit/database.test.ts` | `api/database.ts`: order id format, lookup, merge-only updates, adding orders |
| `tests/unit/validation.test.ts` | `api/validation.ts`: every POST and PUT body rule and its error message |

- Configuration is in `vitest.config.ts`, which only picks up `tests/unit/**/*.test.ts`. Playwright ignores that folder.
- Order validation lives in `api/validation.ts` (`validateNewOrder`, `validateOrderUpdate`); the route handlers in `api/server.ts` call it and turn a failure into a 400.
- Tests named `§5.x` cover known defects from `TEST_PLAN.md` and are marked `it.fails()`. They pass while the bug exists; once it's fixed, Vitest reports them as failing, so remove `.fails`.

The Playwright end-to-end, UI and API suites, and the Bruno collection, are described in `CLAUDE.md` and `TEST_PLAN.md`.

## Gherkin Scenarios

`features/` describes the main business rules in Gherkin, for readers who don't read code:

| File | Covers |
|---|---|
| `features/order-lifecycle.feature` | Placing an order, the Place Order button rule, status actions, delivery and cancellation |
| `features/order-validation.feature` | API validation rules and their exact error messages |

They are documentation, not a runnable suite: each scenario is tagged with its `TEST_PLAN.md` ID (for example `@UI-ORD-03`), and that ID names the Playwright or Vitest test that automates it. Scenarios tagged `@defect` describe the correct behaviour for a known defect (TEST_PLAN §5), so they would fail today. To run them, add [playwright-bdd](https://github.com/vitalets/playwright-bdd) and step definitions.

## Testing the API

You can test the API using tools like:
- Postman
- curl
- Thunder Client (VS Code extension)
- Any HTTP client

Example curl commands:

```bash
# Get daily menu
curl http://localhost:3000/api/daily-menu

# Get order by ID
curl http://localhost:3000/api/orders/order-001

# Create new order
curl -X POST http://localhost:3000/api/orders \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Customer",
    "contents": [
      {"name": "Margherita Pizza", "quantity": 1}
    ]
  }'

# Update order status
curl -X PUT http://localhost:3000/api/orders/order-001 \
  -H "Content-Type: application/json" \
  -d '{"status": "DELIVERING"}'
```