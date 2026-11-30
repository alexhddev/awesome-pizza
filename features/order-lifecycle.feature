@orders @ui
Feature: Order lifecycle
  As a pizzeria employee
  I want to place orders and move them through their statuses
  So that customers know where their pizza is

  Statuses: RECEIVED -> DELIVERING -> DELIVERED, or RECEIVED -> CANCELED.
  Automated in tests/ui/place-order.spec.ts, tests/ui/order-management.spec.ts
  and tests/e2e/order-lifecycle.spec.ts (tags below are TEST_PLAN.md IDs).

  Background:
    Given I am on the Awesome Pizza home page

  @smoke @UI-ORD-03
  Scenario: Customer places an order
    Given I add 2 "Margherita Pizza" to the cart
    And I enter "Ada Lovelace" as my name
    When I place the order
    Then I see the message "Order placed successfully! Order ID:"
    And the order details show customer "Ada Lovelace" and status "RECEIVED"
    And the cart shows "Your cart is empty"

  @UI-ORD-01 @UI-ORD-02
  Scenario Outline: Place Order is enabled only with items and a name
    Given the cart has <items> items
    And the name field is <name>
    Then the "Place Order" button is <state>

    Examples:
      | items | name           | state    |
      | 0     | empty          | disabled |
      | 0     | "Ada Lovelace" | disabled |
      | 1     | empty          | disabled |
      | 1     | only spaces    | disabled |
      | 1     | "Ada Lovelace" | enabled  |

  @UI-MGT-05 @UI-MGT-07 @UI-MGT-08
  Scenario Outline: Available actions depend on the order status
    Given an order with status "<status>"
    When I look up the order
    Then I see the status badge "<status>"
    And I see the actions "<actions>"

    Examples:
      | status     | actions                          |
      | RECEIVED   | Mark as Delivering, Cancel Order |
      | DELIVERING | Mark as Delivered                |
      | DELIVERED  | none                             |
      | CANCELED   | none                             |

  @smoke @E2E-01
  Scenario: Order is delivered end to end
    Given I have placed an order for 2 pizzas
    When I mark the order as delivering
    Then I see the message "Order status updated to DELIVERING"
    When I mark the order as delivered
    Then I see the message "Order status updated to DELIVERED"
    When I reload the page and look up the order
    Then the order has status "DELIVERED"
    And no actions are available

  @E2E-03
  Scenario: Order is canceled
    Given an order with status "RECEIVED"
    When I look up the order
    And I cancel the order
    Then I see the message "Order status updated to CANCELED"
    And the API returns the order with status "CANCELED"

  @UI-MGT-04
  Scenario: Looking up an unknown order
    When I look up the order "order-does-not-exist"
    Then I see the error "Order not found:"
    And no order details are shown

  # Known defect TEST_PLAN §5.3: the API has no transition rules, so this fails today.
  @api @defect @known-defect-5.3
  Scenario Outline: Finished orders cannot change status
    Given an order with status "<from>"
    When the status is changed to "<to>" through the API
    Then the request is rejected with status 400

    Examples:
      | from      | to         |
      | DELIVERED | RECEIVED   |
      | DELIVERED | DELIVERING |
      | CANCELED  | DELIVERING |
      | CANCELED  | RECEIVED   |
