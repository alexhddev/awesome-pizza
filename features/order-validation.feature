@orders @api
Feature: Order validation
  As the owner of the Awesome Pizza API
  I want invalid orders rejected with a clear message
  So that only orders the kitchen can make are stored

  Every response has the shape { success, data?, error?, message }.
  Automated in tests/api/orders-create.api.spec.ts, tests/api/orders-update.api.spec.ts
  and, rule by rule, in tests/unit/validation.test.ts (tags below are TEST_PLAN.md IDs).

  @smoke @API-CRT-01
  Scenario: A valid order is accepted
    When I create an order for "Ada Lovelace" with 2 "Margherita Pizza"
    Then the response status is 201
    And the order has status "RECEIVED"
    And the order id matches "order-<timestamp>-<number>"

  @API-CRT-04
  Scenario: The sender name is trimmed
    When I create an order for "  Ada Lovelace  " with 1 "Pepperoni Pizza"
    Then the stored sender is "Ada Lovelace"

  @API-CRT-09
  Scenario: The client cannot choose the status or the id
    When I create an order that also sends status "DELIVERED" and id "order-001"
    Then the order has status "RECEIVED"
    And the order has a new server-generated id

  @API-CRT-05 @API-CRT-06 @API-CRT-07 @API-CRT-08
  Scenario Outline: An invalid new order is rejected
    When I create an order where <field> is <value>
    Then the response status is 400
    And the error is "Bad request"
    And the message is "<message>"

    Examples:
      | field         | value             | message                                                       |
      | sender        | missing           | Order sender is required and must be a non-empty string       |
      | sender        | only spaces       | Order sender is required and must be a non-empty string       |
      | sender        | a number          | Order sender is required and must be a non-empty string       |
      | contents      | missing           | Order contents are required and must be a non-empty array     |
      | contents      | an empty list     | Order contents are required and must be a non-empty array     |
      | item name     | missing           | Each order item must have a valid name                        |
      | item name     | only spaces       | Each order item must have a valid name                        |
      | item quantity | 0                 | Each order item must have a valid quantity (positive number) |
      | item quantity | -1                | Each order item must have a valid quantity (positive number) |
      | item quantity | the string "2"    | Each order item must have a valid quantity (positive number) |

  @API-UPD-04
  Scenario Outline: An update with an unknown status is rejected
    Given an existing order
    When I change its status to "<status>"
    Then the response status is 400
    And the message is "Status must be one of: RECEIVED, DELIVERING, DELIVERED, CANCELED"

    Examples:
      | status    |
      | INVALID   |
      | delivered |

  @API-UPD-06
  Scenario: Updating an unknown order
    When I change the status of order "order-does-not-exist" to "DELIVERING"
    Then the response status is 404
    And the message is "Order with ID 'order-does-not-exist' not found"

  # Known defect TEST_PLAN §5.4: the API does not check names against the menu or quantities for sense.
  @defect @known-defect-5.4
  Scenario Outline: Orders the kitchen cannot make are rejected
    When I create an order with <quantity> "<item>"
    Then the response status is 400

    Examples:
      | item             | quantity |
      | Sushi            | 1        |
      | Margherita Pizza | 1.5      |
      | Margherita Pizza | 1000000  |

  # Known defects TEST_PLAN §5.12 and §5.13: these answer 500 today.
  @defect @known-defect-5.12 @known-defect-5.13
  Scenario Outline: A malformed request is a client error, not a server error
    When I send a create-order request with <body>
    Then the response status is 400

    Examples:
      | body                       |
      | no JSON body               |
      | an order item that is null |
