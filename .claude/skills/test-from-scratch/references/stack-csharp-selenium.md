# Stack: C# + Selenium WebDriver

Selenium drives the browser; API tests use `HttpClient`. Some Playwright techniques need workarounds (marked ⚠). When a planned case can't be automated reasonably, keep it in TEST_PLAN marked "manual / deferred: <reason>"; never drop it silently.

## §1 Prerequisites

- .NET SDK (newest LTS installed: .NET 10 as of late 2026, not 8/9), Git, Google Chrome (Selenium Manager downloads the matching driver automatically).
- Node.js if the app is Node-based.

## §2 Create the project

```bash
dotnet new nunit -n <App>.Tests -o tests/<App>.Tests      # or mstest / xunit
cd tests/<App>.Tests
dotnet add package Selenium.WebDriver                      # includes WebDriverWait (OpenQA.Selenium.Support.UI) and Selenium Manager
dotnet add package Selenium.Support                        # optional: SelectElement, LoadableComponent
dotnet add package Deque.AxeCore.Selenium                  # if accessibility was chosen
dotnet build
```

Ignore `bin/`, `obj/`, `TestResults/`, `screenshots/`. Enable `<TreatWarningsAsErrors>`.

## §3 Point at the app

- `TestSettings.BaseUrl` from `BASE_URL` (default `http://localhost:<port>`); `TestSettings.Headless` from `HEADED` (headless unless `HEADED=1`).
- Starting the app: same `AppServer` helper as the C# Playwright reference §3 (reuse a running server locally, never on CI, poll, kill the process tree).
- Driver lifecycle in a base class:
  ```csharp
  public abstract class UiTest
  {
      protected IWebDriver Driver = null!;
      protected WebDriverWait Wait = null!;

      [SetUp] public void StartBrowser()
      {
          var options = new ChromeOptions();
          if (TestSettings.Headless) options.AddArgument("--headless=new");
          options.AddArgument("--window-size=1366,900");
          Driver = new ChromeDriver(options);
          Wait = new WebDriverWait(Driver, TimeSpan.FromSeconds(5));
      }

      [TearDown] public void StopBrowser()
      {
          if (TestContext.CurrentContext.Result.Outcome.Status == TestStatus.Failed) SaveScreenshot();
          Driver.Quit();
      }

      protected void Open(string path) => Driver.Navigate().GoToUrl(new Uri(new Uri(TestSettings.BaseUrl), path));
  }
  ```
  One browser per test keeps tests isolated and parallel-safe (`[Parallelizable(ParallelScope.All)]` with `[FixtureLifeCycle(LifeCycle.InstancePerTestCase)]`).

## §4 Smoke test

```csharp
[TestFixture, Category("smoke")]
public class SmokeTests : UiTest
{
    [Test]
    public void HomePageLoads()
    {
        Open("/");
        Wait.Until(d => d.Title.Contains("<App title>"));
    }
}
```

API smoke with `HttpClient` (`BaseAddress = new Uri(TestSettings.BaseUrl)`), assert `IsSuccessStatusCode`.

## §5 Layout and naming

Same as the C# Playwright reference §5, with `Support/UiTest.cs` (driver lifecycle), `Support/ApiTest.cs` (one shared `HttpClient`), `Support/Waits.cs` (helpers below).

## §6 Support layer

- **Page objects:** constructor takes `IWebDriver` (and `WebDriverWait`); expose `By` locators privately and actions/queries as methods. Prefer stable attributes: `By.Id`, `By.CssSelector("[aria-label='…']")`, label `for` relationships, headings via XPath `//h3[normalize-space()='Name']/ancestor::*[contains(@class,'menu-item')]` only when nothing better exists.
- **Waits:** never `Thread.Sleep`. A small helper set: `WaitVisible(By)`, `WaitText(By, expected)`, `WaitClickable(By)`, `WaitGone(By)`, each `Wait.Until(d => …)` with a clear failure message (`Wait.Message = …`). Ignore `StaleElementReferenceException` in waits (`Wait.IgnoreExceptionTypes(...)`).
- **API client:** `HttpClient` + `System.Text.Json`; methods return `HttpResponseMessage`; `SeedOrderAsync` asserts 201 and returns the entity. Always send `application/json` content (`JsonContent.Create(body)` or `StringContent(json, Encoding.UTF8, "application/json")`).
- **Data:** models, constants, builders as in the C# Playwright reference.

## §7 Techniques

| Need | How |
|---|---|
| Assertions | NUnit `Assert.That(...)` after an explicit wait for the expected state (Selenium has no auto-retrying assertions) |
| Many similar checks | `Assert.Multiple` (NUnit) |
| Case variations | `[TestCase]` / `[TestCaseSource]` (MSTest `[DataRow]`, xUnit `[Theory]`) |
| ⚠ Mock API/asset failure | Chromium-only CDP interception: `INetwork net = Driver.Manage().Network; net.AddRequestHandler(new NetworkRequestHandler { RequestMatcher = r => r.Url.Contains("/api/x"), ResponseSupplier = r => new HttpResponseData { StatusCode = 400, Body = "..." } }); await net.StartMonitoring();` (`StopMonitoring` in teardown). CDP is being phased out in favour of BiDi, which has no .NET interception API yet; if it misbehaves, mark those cases deferred |
| ⚠ Request payload | Network interception that records the request body; or assert the server-side effect through the API instead |
| Page's own data | Read it through the API client in the same test, after the page has rendered (accept the small race, or intercept) |
| ⚠ Timers | No clock control. Options: inject a fake-timer script before the app loads (BiDi preload script / CDP `Page.addScriptToEvaluateOnNewDocument`), or wait with a bounded `WebDriverWait` slightly above the real timeout and note the slower test |
| Keyboard-only flow | `new Actions(Driver).SendKeys(Keys.Tab).Perform()` until `Driver.SwitchTo().ActiveElement()` equals the target |
| Mobile | `options.EnableMobileEmulation(new ChromiumMobileEmulationDeviceSettings { Width = 393, Height = 727, PixelRatio = 2.75, UserAgent = "<Pixel 5 UA>" })` in a `MobileUiTest` base class. Don't use the device-name overload with "Pixel 5": it is no longer in Chrome's device list |
| Accessibility | `new AxeBuilder(Driver).WithTags("wcag2a", "wcag2aa").Analyze()`; fail on `serious`/`critical`; wait for CSS transitions to end (execute script checking `document.getAnimations()`) |
| Polling DOM values | `Wait.Until(d => (long)((IJavaScriptExecutor)d).ExecuteScript("return arguments[0].naturalWidth", img) > 0)` |
| Known defect | `KnownDefect.ExpectFailure(...)` helper as in the C# Playwright reference §7, `[Category("known-defect")]` |

## §8 Running tests

As C# Playwright §8 (`dotnet test` with `--filter` by Category or FullyQualifiedName, TRX/HTML loggers, a loop for 3 repeats). Screenshots of failures go to `screenshots/`.

## §9 Static check

`dotnet build -warnaserror`.

## §10 Verify expected failures

As C# Playwright §10 (`VERIFY_DEFECTS=1` makes the helper run bodies directly).

## §11 Coding standards (for CLAUDE.md)

As C# Playwright §11, plus: no `Thread.Sleep`; every wait has a message; page objects never expose `IWebElement` fields (find on demand to avoid stale elements).

## §12 CI specifics

- `actions/setup-dotnet`; Chrome is preinstalled on GitHub's Ubuntu runners (Selenium Manager fetches the driver); headless by default.
- Start the app via the AppServer helper or a background step; publish TRX and upload `screenshots/` on failure.

## §13 Runnable Gherkin

Reqnroll as in C# Playwright §13; inject the WebDriver through a scenario-scoped context.

## §14 Stack pitfalls

- Stale elements after re-render (`innerHTML` UIs): locate again inside each wait/action.
- Implicit waits mixed with explicit waits cause unpredictable timeouts: use explicit waits only.
- `--headless=new` behaves like headed Chrome; old `--headless` differs in layout.
- Quit the driver in teardown even on failure, or Chrome processes pile up.
