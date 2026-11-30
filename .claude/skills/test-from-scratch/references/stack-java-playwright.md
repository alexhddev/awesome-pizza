# Stack: Java + Playwright for Java

Same ideas as the TypeScript reference, mapped to Java. Examples use JUnit + Maven; TestNG/Gradle differences noted. JUnit's current major is 6 (Java 17+); the artifacts keep their names (`junit-jupiter`, `junit-platform-suite`), so JUnit 5-style code works unchanged.

## §1 Prerequisites

- JDK 17+ (`java -version`; prefer the newest LTS installed, Java 25 as of late 2026), Maven 3.9+ (`mvn -v`) or Gradle, Git.
- Node.js if the app is Node-based.

## §2 Create the project

Create a Maven project (in `tests/` for an app repo, or the root of a separate project):

```bash
mvn archetype:generate -DgroupId=com.example.tests -DartifactId=<app>-tests \
  -DarchetypeArtifactId=maven-archetype-quickstart -DinteractiveMode=false
```

Then edit `pom.xml`: Java release 17+ (`maven.compiler.release`), dependencies (look up the latest versions on Maven Central at run time: `curl -s "https://search.maven.org/solrsearch/select?q=g:com.microsoft.playwright+AND+a:playwright&rows=1&wt=json"`):

- `com.microsoft.playwright:playwright`
- `org.junit:junit-bom` imported in `dependencyManagement`, then `org.junit.jupiter:junit-jupiter` (test scope) - or `org.testng:testng`
- `com.deque.html.axe-core:playwright` (if accessibility)
- `com.fasterxml.jackson.core:jackson-databind` (JSON)
- `maven-surefire-plugin` (3.6.x or newer at the time of writing; look up the latest) so JUnit tests run; configure `groups`/`excludedGroups` via properties.

Delete the archetype's sample `App`/`AppTest`. Install browsers:

```bash
mvn exec:java -e -D exec.mainClass=com.microsoft.playwright.CLI -D exec.args="install --with-deps chromium"
```

(pin `org.codehaus.mojo:exec-maven-plugin`, 3.8.x at the time of writing, in the pom). Ignore `target/`, `traces/`.

## §3 Point at the app

- `TestSettings.baseUrl()` from `BASE_URL` (default `http://localhost:<port>`), `headless` unless `HEADED=1`.
- JUnit integration: annotate test classes (or a base class) with `@UsePlaywright(TestOptions.class)` where `TestOptions implements OptionsFactory` returns `new Options().setBaseUrl(...).setHeadless(...).setBrowserName("chromium")`; `Page page` (and `APIRequestContext request`) are injected as test method parameters. Available since Playwright Java 1.42 and still labelled experimental; other `Options` setters: `setBrowserName`, `setChannel`, `setDeviceName`, `setContextOptions`, `setLaunchOptions`, `setApiRequestOptions`, `setTrace`, `setDefaultTimeout`, `setTestIdAttribute`. Without it (or with TestNG), manage `Playwright` / `Browser` once per class and `BrowserContext` / `Page` per test in `@BeforeEach` / `@AfterEach`, with `new Browser.NewContextOptions().setBaseURL(...)`.
- **Starting the app** (source access): a JUnit `LauncherSessionListener` or a `@BeforeAll` in a shared extension that reuses a running server (unless `CI` is set), otherwise starts the app with `ProcessBuilder` (`npm start`, `mvn spring-boot:run`, …), polls with `java.net.http.HttpClient` up to ~30 s, and destroys the process tree at the end (`process.descendants().forEach(ProcessHandle::destroy)`). TestNG: `@BeforeSuite` / `@AfterSuite`.

## §4 Smoke test

```java
@UsePlaywright(TestOptions.class)
@Tag("smoke")
class SmokeTest {
    @Test
    void homePageLoads(Page page) {
        page.navigate("/");
        assertThat(page).hasTitle(Pattern.compile("<App title>"));
    }
}
```

`assertThat` is `com.microsoft.playwright.assertions.PlaywrightAssertions.assertThat` (web-first). API smoke: `APIResponse r = request.get("/api/...")`, `assertTrue(r.ok())`.

Run: `mvn test`.

## §5 Layout and naming

```
src/test/java/com/example/tests/
├── api/          *ApiTest.java          (APIRequestContext only)
├── ui/           one *Test.java per UI area
├── e2e/          cross-layer journeys
├── security/     XSS, auth, business-rule defects
├── SmokeTest.java
└── support/
    ├── TestOptions.java, TestSettings.java, AppServer.java
    ├── pages/*Section.java | *Component.java
    ├── api/<Entity>Client.java
    └── data/Constants.java, Builders.java, model records
```

Display names start with the plan ID: `@DisplayName("UI-MENU-03 images load")`; method names `uiMenu03ImagesLoad`. Tags: `@Tag("smoke")`; run with `mvn test -Dgroups=smoke`; one case: `mvn test -Dtest=MenuTest#uiMenu03ImagesLoad`.

## §6 Support layer

- **Page objects:** constructor takes `Page`; `Locator` fields; methods for actions. `page.getByRole(AriaRole.BUTTON, new Page.GetByRoleOptions().setName("+"))`, `getByLabel`, `locator(css).filter(new Locator.FilterOptions().setHas(...))`.
- **API client:** wraps `APIRequestContext`; methods return `APIResponse`; send JSON with `RequestOptions.create().setData(map)` (sets JSON content type); `seedOrder()` asserts 201 and maps with Jackson.
- **Data:** Java records for models + `ApiBody<T>`; `Constants` (static finals, `List.of(...)`); `Builders` (`uniqueSender()`, `buildOrder(...)`, `makeToken(Map)` via `Base64`).

## §7 Techniques

| Need | How |
|---|---|
| Assertions | `assertThat(locator).hasText(...)`, `.isVisible()`, `.hasClass(...)` (web-first) |
| Many similar checks | JUnit `assertAll(...)` over a list of executables |
| Case variations | `@ParameterizedTest` + `@MethodSource` / `@CsvSource` (TestNG `@DataProvider`) |
| Mock API/asset failure | `page.route("**/api/x", route -> route.fulfill(new Route.FulfillOptions().setStatus(400).setBody(...).setContentType("application/json")))`, `route.abort()` |
| Request payload | `Request req = page.waitForRequest(url -> ..., () -> button.click()); req.postDataJSON()` (or parse `postData()`) |
| Page's own data | `page.waitForResponse(predicate, () -> page.navigate("/"))` |
| Timers | `page.clock().install(new Clock.InstallOptions().setTime(start))`, navigate, `page.clock().pauseAt(...)`, trigger, `page.clock().runFor(ms)` |
| Mobile | With `@UsePlaywright`: a second options factory with `setDeviceName("Pixel 5")` (applies the built-in descriptor). Without it there is no public device registry: `new Browser.NewContextOptions().setViewportSize(393, 727).setDeviceScaleFactor(2.75).setIsMobile(true).setHasTouch(true).setUserAgent("<Pixel 5 UA>")` |
| Polling DOM values | `page.waitForFunction("img => img.naturalWidth > 0", elementHandle)` |
| Accessibility | `com.deque.html.axecore.playwright.AxeBuilder`: `AxeResults r = new AxeBuilder(page).withTags(List.of("wcag2a","wcag2aa")).analyze()` (`withTags` takes a `List`; `AxeResults` is in `com.deque.html.axecore.utility.axeresults`); fail on `serious`/`critical` only; wait for animations first |
| Known defect | No built-in expected failure: `KnownDefect.expectFailure("TEST_PLAN §5.x: ...", () -> { /* correct assertions */ })` that passes when an `AssertionError` (incl. Playwright `AssertionFailedError`) is thrown and fails with "defect seems fixed" otherwise; tag `@Tag("known-defect")`. TestNG alternative: `@Test(expectedExceptions = AssertionError.class)` (still verify it fails for the right reason). |

## §8 Running tests

```bash
mvn test                                              # all
mvn test -Dgroups=smoke                               # by tag
mvn test -Dtest='*ApiTest'                            # API suite
mvn test -Dtest=MenuTest#uiMenu03ImagesLoad           # one case
for i in 1 2 3; do mvn -q test || break; done         # flakiness x3
```

Reports: Surefire XML in `target/surefire-reports/`. Traces: `context.tracing().start(...)` / `stop(new Tracing.StopOptions().setPath(...))` on failure; view with `mvn exec:java -e -D exec.mainClass=com.microsoft.playwright.CLI -D exec.args="show-trace trace.zip"`.

## §9 Static check

`mvn -q compile test-compile` with `-Xlint:all -Werror` in the compiler plugin's `compilerArgs`.

## §10 Verify expected failures

`VERIFY_DEFECTS=true mvn test -Dgroups=known-defect`, where the helper runs bodies directly when that env var is set; read each failure message.

## §11 Coding standards (for CLAUDE.md)

- 4-space indentation; one top-level class per file; packages by layer.
- PascalCase classes, camelCase methods/fields, `UPPER_SNAKE` constants; records for data.
- Page objects: constructor-injected `Page`, final `Locator` fields, no assertions except reusable `expect...` wait helpers.
- Parameterized tests instead of copies; accessible locators first; comments explain why.

## §12 CI specifics

- `actions/setup-java` (`distribution: temurin`, `java-version: 17+`, `cache: maven`); `mvn -B -ntp test`.
- Browsers: `mvn -B exec:java -e -D exec.mainClass=com.microsoft.playwright.CLI -D exec.args="install --with-deps chromium"`.
- Upload `target/surefire-reports/` and traces; publish JUnit XML where the provider supports it.

## §13 Runnable Gherkin

Cucumber-JVM (8.x needs Java 17 and the JUnit Platform 6 line; manage versions with `io.cucumber:cucumber-bom` + `org.junit:junit-bom`): `io.cucumber:cucumber-java`, `io.cucumber:cucumber-junit-platform-engine`, `org.junit.platform:junit-platform-suite`; Surefire can't discover features on its own, so the suite class is required; a `@Suite @IncludeEngines("cucumber") @SelectClasspathResource("features")` runner; step definitions get the Page from a shared `World` object (PicoContainer `io.cucumber:cucumber-picocontainer` for injection) and reuse the page objects.

## §14 Stack pitfalls

- Re-run the browser install after upgrading the Playwright dependency.
- `Playwright` objects are not thread-safe: one `Playwright` per thread when running in parallel (JUnit `@UsePlaywright` handles this).
- Surefire versions that are too old silently run zero JUnit tests: check the "Tests run:" count.
