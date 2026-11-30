# Stack: C# + Playwright for .NET

Same ideas as the TypeScript reference, mapped to .NET. Examples use NUnit; MSTest/xUnit differences are noted.

## §1 Prerequisites

- .NET SDK, newest **LTS** installed (`dotnet --list-sdks`); as of late 2026 that is .NET 10 (`net10.0`). .NET 8 and 9 are out of support: don't scaffold them. Git.
- PowerShell 7 (`pwsh`) for the Playwright install script (or the no-pwsh alternative in §2).
- If the app is Node-based (source access), Node.js too, to run it.

## §2 Create the project

```bash
dotnet new nunit -n <App>.Tests -o tests/<App>.Tests        # mstest / xunit templates for the others
cd tests/<App>.Tests
dotnet add package Microsoft.Playwright.NUnit                # or Microsoft.Playwright.MSTest / .Xunit / .Xunit.v3 (namespace Microsoft.Playwright.Xunit.v3)
dotnet build
pwsh bin/Debug/netX/playwright.ps1 install --with-deps chromium   # netX = the target framework folder, e.g. net10.0
```

Without pwsh: a tiny console call `Microsoft.Playwright.Program.Main(new[] { "install", "--with-deps", "chromium" })` (check it returns 0). All four packages provide the base classes `PlaywrightTest`, `BrowserTest`, `ContextTest`, `PageTest`.

Optionally a solution: `dotnet new sln` + `dotnet sln add`. Add `bin/`, `obj/`, `TestResults/`, `playwright-traces/` to `.gitignore`. Enable nullable and implicit usings (template default) and `<TreatWarningsAsErrors>true</TreatWarningsAsErrors>` for the static check.

## §3 Point at the app

- Base URL from `BASE_URL` env var (default `http://localhost:<port>`), read in one `TestSettings` static class.
- Set it per context by overriding context options in a shared base class:
  ```csharp
  public abstract class UiTest : PageTest
  {
      public override BrowserNewContextOptions ContextOptions() => new() { BaseURL = TestSettings.BaseUrl };
  }
  ```
- Browser and headless mode from a `.runsettings` file (`<Playwright><BrowserName>chromium</BrowserName><LaunchOptions><Headless>true</Headless></LaunchOptions></Playwright>`), used with `dotnet test --settings test.runsettings`, or inline: `dotnet test -- Playwright.BrowserName=chromium Playwright.LaunchOptions.Headless=false`. The adapter also honours the `BROWSER` (overrides runsettings) and `HEADED=1` (headed) env vars.
- **Starting the app** (source access): .NET has no `webServer`. Add an `AppServer` helper used from an NUnit `[SetUpFixture]` (assembly-level `[OneTimeSetUp]`/`[OneTimeTearDown]`; MSTest `[AssemblyInitialize]`; xUnit a collection/assembly fixture): if `BASE_URL` already answers, reuse it (unless `CI` is set); otherwise start the app's command with `Process.Start` (`npm start`, `dotnet run --project ...`), poll the URL with `HttpClient` for up to ~30 s, and kill the process tree at the end (`process.Kill(entireProcessTree: true)`). Log its output to a file for diagnosis.

## §4 Smoke test

```csharp
[TestFixture, Category("smoke")]
public class SmokeTests : UiTest
{
    [Test]
    public async Task HomePageLoads()
    {
        await Page.GotoAsync("/");
        await Expect(Page).ToHaveTitleAsync(new Regex("<App title>"));
    }
}
```

API smoke: a fixture deriving from `PlaywrightTest` creating `IAPIRequestContext` (see §6) and asserting `response.Ok`.

Run: `dotnet test --settings test.runsettings`.

## §5 Layout and naming

```
tests/<App>.Tests/
├── Api/           *ApiTests.cs        (PlaywrightTest + APIRequestContext, no browser)
├── Ui/            one *Tests.cs per UI area
├── E2e/           cross-layer journeys
├── Security/      XSS, auth, business-rule defects
├── SmokeTests.cs
└── Support/
    ├── UiTest.cs, ApiTest.cs     base classes (context options, page objects, API client)
    ├── AppServer.cs              starts/reuses the app (source access)
    ├── Pages/*Section.cs | *Component.cs
    ├── Api/<Entity>Client.cs
    └── Data/Constants.cs, Builders.cs, Models.cs
```

Test **names** start with the plan ID in the description: `[Test, Description("UI-MENU-03")]` plus a method name like `UiMenu03_ImagesLoad`; filter by ID with `--filter "FullyQualifiedName~UiMenu03"`. Tags: `[Category("smoke")]` (MSTest `[TestCategory]`, xUnit `[Trait("Category","smoke")]`).

## §6 Support layer

- **Page objects:** classes taking `IPage page` in the constructor; `ILocator` properties; async methods (`Task`). Locators: `page.GetByRole(AriaRole.Button, new() { Name = "+" })`, `GetByLabel`, `Locator("css").Filter(new() { Has = ... })`.
- **API client:** wraps `IAPIRequestContext`; methods return `IAPIResponse`; `SeedOrderAsync()` asserts 201 and deserialises with `System.Text.Json` (`JsonSerializer.Deserialize<ApiBody<Order>>(await r.TextAsync(), options)`).
  ```csharp
  public abstract class ApiTest : PlaywrightTest
  {
      protected IAPIRequestContext Request = null!;
      [SetUp] public async Task CreateRequest() =>
          Request = await Playwright.APIRequest.NewContextAsync(new() { BaseURL = TestSettings.BaseUrl });
      [TearDown] public async Task DisposeRequest() => await Request.DisposeAsync();
  }
  ```
- **Base class** `UiTest : PageTest` exposes page objects as lazy properties and an `OrdersClient` built from `Page.APIRequest` (shares the context's base URL).
- **Data:** `Models.cs` (records mirroring the app's JSON, `ApiBody<T>`), `Constants.cs` (static classes / `const` and `static readonly` arrays), `Builders.cs` (`UniqueSender()`, `BuildOrder(...)`, `MakeToken(object)` via base64 JSON).

## §7 Techniques

| Need | How |
|---|---|
| Assertions | `await Expect(locator).ToHaveTextAsync(...)` (web-first, retries) |
| Many similar checks | `Assert.Multiple(async () => { ... })` (NUnit 4: `Assert.EnterMultipleScope()`), MSTest/xUnit: collect failures then assert once |
| Case variations | `[TestCase(...)]` / `[TestCaseSource]` (MSTest `[DataRow]`, xUnit `[Theory] [InlineData]` / `[MemberData]`) |
| Mock API/asset failure | `await Page.RouteAsync("**/api/x", r => r.FulfillAsync(new() { Status = 400, Body = "..." , ContentType = "application/json" }))`, `r.AbortAsync()` |
| Request payload | `var req = await Page.RunAndWaitForRequestAsync(() => click, r => r.Url.EndsWith("/api/orders"));` then `req.PostDataJSON()` |
| Page's own data | `Page.RunAndWaitForResponseAsync(...)` |
| Timers | `await Page.Clock.InstallAsync(new() { TimeDate = start })`, goto, `PauseAtAsync`, trigger, `RunForAsync(ms)` |
| Mobile | `Playwright.Devices["Pixel 5"]` (393x727, scale 2.75, mobile, touch) as the context options in a dedicated base class (override `ContextOptions()` and add `BaseURL`) |
| Accessibility | `Deque.AxeCore.Playwright` (namespaces `Deque.AxeCore.Playwright`, `Deque.AxeCore.Commons`): `var result = await Page.RunAxe(new AxeRunOptions { RunOnly = new RunOnlyOptions { Type = "tag", Values = new List<string> { "wcag2a", "wcag2aa" } } });` (also `locator.RunAxe()`); there is no `AxeBuilder` for Playwright. Fail on `serious`/`critical` violations only |
| Polling DOM values | `await Page.WaitForFunctionAsync("img => img.naturalWidth > 0", await locator.ElementHandleAsync())` |
| Known defect | No built-in expected failure: add `KnownDefect.ExpectFailure("TEST_PLAN §5.x: ...", async () => { /* correct assertions */ })` that runs the body, passes if an assertion exception is thrown (and writes its message to the test output), and **fails** with "defect seems fixed" if the body passes. Tag such tests `[Category("known-defect")]`. |

Suites: put API tests in classes deriving from `ApiTest` and run them with `--filter "FullyQualifiedName~.Api."`; mobile tests in `Ui/Responsive*` with the device base class; run browser suites with a filter excluding Api.

## §8 Running tests

```bash
dotnet test --settings test.runsettings                                  # all
dotnet test --filter "Category=smoke"                                    # by tag
dotnet test --filter "FullyQualifiedName~UiMenu03"                       # one case by ID
dotnet test --filter "FullyQualifiedName~.Api."                          # API suite
dotnet test --logger "trx;LogFileName=results.trx" --logger "html;LogFileName=results.html"
for i in 1 2 3; do dotnet test --no-build || break; done                 # flakiness x3
```

Tracing: start `Context.Tracing.StartAsync(...)` in `[SetUp]`, save on failure in `[TearDown]` to `playwright-traces/`; open with `pwsh bin/Debug/netX/playwright.ps1 show-trace <zip>`.

## §9 Static check

`dotnet build -warnaserror` (nullable enabled). Optionally `dotnet format --verify-no-changes`.

## §10 Verify expected failures

Temporarily make `KnownDefect.ExpectFailure` run the body directly (an env var such as `VERIFY_DEFECTS=1` that the helper checks), run `dotnet test --filter "Category=known-defect"`, and read each assertion message. Revert/unset afterwards.

## §11 Coding standards (for CLAUDE.md)

- File-scoped namespaces; 4-space indentation; nullable enabled; `async Task` methods end with `Async` only in support code (test method names describe the case).
- PascalCase types, methods, properties; camelCase locals; `_camelCase` private fields; constants in static classes.
- Page objects: constructor-injected `IPage`, `ILocator` properties, no assertions except reusable `Expect...Async` wait helpers.
- Accessible locators first; data-driven cases instead of copies; comments explain why.

## §12 CI specifics

- `actions/setup-dotnet` (or `UseDotNet@2`) with the project's SDK; `dotnet restore`, `dotnet build --no-restore`.
- Browsers: `pwsh tests/<App>.Tests/bin/Debug/netX/playwright.ps1 install --with-deps chromium` (`pwsh` is available on hosted Ubuntu runners).
- Start the app if the AppServer helper doesn't (it will, with `CI` set it never reuses).
- `dotnet test --logger trx` and publish TRX (Azure `PublishTestResults@2`, GitHub upload-artifact or a test-reporter action); upload traces on failure.

## §13 Runnable Gherkin

Reqnroll (successor of SpecFlow): add the package for the chosen framework (`Reqnroll.NUnit`, `Reqnroll.MSTest`, `Reqnroll.xUnit`, `Reqnroll.xunit.v3`, exact casing), put `.feature` files in `Features/`, step definitions in `Steps/` using `[Binding]` classes; share the Playwright page via a Reqnroll hook/context injection and reuse the page objects and API client. Check the current Reqnroll docs for setup details.

## §14 Stack pitfalls

- Run the `playwright.ps1 install` script after every Playwright package upgrade (browser version must match).
- `BaseURL` must be set on the context; `Page.GotoAsync("/")` fails without it.
- NUnit runs fixtures in parallel only with `[Parallelizable]`; Playwright's PageTest gives each test its own context, so `[assembly: Parallelizable(ParallelScope.Fixtures)]` is safe when tests create their own data.
- Kill the app process tree on teardown, or later runs hit "port in use".
