# Stack: Java + Selenium WebDriver

Selenium for the browser, REST Assured for the API. Techniques that need workarounds are marked ⚠; keep un-automatable cases in TEST_PLAN as "manual / deferred: <reason>".

## §1 Prerequisites

- JDK 17+, Maven 3.9+ (or Gradle), Git, Google Chrome (Selenium Manager fetches the driver).
- Node.js if the app is Node-based.

## §2 Create the project

Maven project as in the Java Playwright reference §2, with dependencies (latest versions from Maven Central at run time):

- `org.seleniumhq.selenium:selenium-java`
- `org.junit.jupiter:junit-jupiter` (or `org.testng:testng`)
- REST Assured (API tests). **Version 7+ no longer bundles a path engine or Groovy**: import `io.rest-assured:rest-assured-bom`, then add `io.rest-assured:rest-assured` **and** `io.rest-assured:json-path-gpath` (or `json-path-jayway` for JSONPath syntax), or use `io.rest-assured:rest-assured-all`. Without one, `body("path", ...)`, `path()` and `jsonPath()` fail. Jackson must be on the classpath for object (de)serialisation.
- `com.deque.html.axe-core:selenium` (if accessibility)
- `com.fasterxml.jackson.core:jackson-databind`
- `maven-surefire-plugin` (recent)

Ignore `target/`, `screenshots/`.

## §3 Point at the app

- `TestSettings` reads `BASE_URL` and `HEADED`.
- App start/reuse: `AppServer` as in the Java Playwright reference §3.
- Driver lifecycle in a base class (one browser per test for isolation):
  ```java
  public abstract class UiTest {
      protected WebDriver driver;
      protected WebDriverWait wait;

      @BeforeEach void startBrowser() {
          ChromeOptions options = new ChromeOptions();
          if (TestSettings.headless()) options.addArguments("--headless=new");
          options.addArguments("--window-size=1366,900");
          driver = new ChromeDriver(options);
          wait = new WebDriverWait(driver, Duration.ofSeconds(5));
      }

      @AfterEach void stopBrowser() { if (driver != null) driver.quit(); }

      protected void open(String path) { driver.get(TestSettings.baseUrl() + path); }
  }
  ```
  Screenshots on failure: a JUnit `TestWatcher` extension (`testFailed`) using `((TakesScreenshot) driver).getScreenshotAs(OutputType.FILE)`.

## §4 Smoke test

```java
@Tag("smoke")
class SmokeTest extends UiTest {
    @Test
    void homePageLoads() {
        open("/");
        wait.until(ExpectedConditions.titleContains("<App title>"));
    }
}
```

API smoke with REST Assured: `given().baseUri(TestSettings.baseUrl()).when().get("/api/...").then().statusCode(200);`.

## §5 Layout and naming

As the Java Playwright reference §5, with `support/UiTest.java`, `support/Waits.java`, and REST Assured specs in `support/api/`.

## §6 Support layer

- **Page objects:** constructor takes `WebDriver` + `WebDriverWait`; private `By` locators; methods that locate on demand (no cached `WebElement` fields, to avoid stale elements). Prefer IDs, ARIA attributes and label relationships; XPath by visible heading text only as fallback.
- **Waits:** explicit only, via small helpers (`visible(By)`, `textIs(By, String)`, `clickable(By)`, `gone(By)`), each with `wait.withMessage(...)`; ignore `StaleElementReferenceException`.
- **API client:** a REST Assured `RequestSpecification` with base URI and `ContentType.JSON`; methods return `Response`; `seedOrder()` asserts 201 and extracts with `.as(Order.class)` or JsonPath.
- **Data:** records, `Constants`, `Builders` as in Java Playwright.

## §7 Techniques

| Need | How |
|---|---|
| Assertions | JUnit/AssertJ after an explicit wait for the state (no auto-retry) |
| Many similar checks | `assertAll(...)` or AssertJ `SoftAssertions` |
| Case variations | `@ParameterizedTest` (TestNG `@DataProvider`) |
| ⚠ Mock API/asset failure | Chromium-only CDP: `new NetworkInterceptor(driver, Route.matching(req -> req.getUri().contains("/api/x")).to(() -> req -> new HttpResponse().setStatus(400).setContent(Contents.utf8String("..."))))` (close it after the test). The W3C BiDi `Network.addIntercept` API exists but is marked internal/unstable. If neither works reliably, defer those cases |
| ⚠ Request payload | Intercept and record, or verify the effect through REST Assured |
| ⚠ Timers | No clock control: preload a fake-timer script (BiDi preload script / CDP `Page.addScriptToEvaluateOnNewDocument`) or a bounded wait just above the real timeout |
| Keyboard-only flow | `new Actions(driver).sendKeys(Keys.TAB).perform()` until `driver.switchTo().activeElement()` is the target |
| Mobile | `options.setExperimentalOption("mobileEmulation", Map.of("deviceMetrics", Map.of("width", 393, "height", 727, "pixelRatio", 2.75), "userAgent", "<Pixel 5 UA>"))`; don't use `deviceName: "Pixel 5"` (no longer in Chrome's device list) |
| Accessibility | `com.deque.html.axe-core:selenium`: `Results r = new AxeBuilder().withTags(List.of("wcag2a","wcag2aa")).analyze(driver)` (`Results` is in `com.deque.html.axecore.results`; check the AxeBuilder import in the README); fail on `serious`/`critical`; wait for animations to finish |
| Polling DOM values | `wait.until(d -> (Long) ((JavascriptExecutor) d).executeScript("return arguments[0].naturalWidth", img) > 0)` |
| Known defect | `KnownDefect.expectFailure(...)` helper as in Java Playwright §7, `@Tag("known-defect")` |

## §8 Running tests

As Java Playwright §8 (`mvn test`, `-Dgroups`, `-Dtest`, a loop for 3 repeats). Surefire reports in `target/surefire-reports/`, screenshots in `screenshots/`.

## §9 Static check

`mvn -q test-compile` with `-Xlint:all -Werror`.

## §10 Verify expected failures

`VERIFY_DEFECTS=true mvn test -Dgroups=known-defect`; read each failure.

## §11 Coding standards (for CLAUDE.md)

As Java Playwright §11, plus: no `Thread.sleep`; no implicit waits; every wait has a message; no cached `WebElement` fields.

## §12 CI specifics

- `actions/setup-java` with `cache: maven`; Chrome is preinstalled on GitHub's Ubuntu runners; run headless.
- Start the app (AppServer or a background step); upload Surefire XML and screenshots.

## §13 Runnable Gherkin

Cucumber-JVM as in Java Playwright §13, sharing the WebDriver through a PicoContainer-injected context.

## §14 Stack pitfalls

- Mixing implicit and explicit waits makes timeouts unpredictable.
- Stale elements after re-render: find again inside each action.
- Always `quit()` in teardown, or Chrome processes accumulate.
- REST Assured logs bodies on failure only with `.log().ifValidationFails()`; add it to the base spec.
