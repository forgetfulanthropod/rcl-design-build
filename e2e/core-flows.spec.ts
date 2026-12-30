import { expect, test } from "@playwright/test";
import { createJob, inviteByEmail, newAdmin, openView } from "./helpers";


test("magic-link sign-in and company setup", async ({ browser }) => {
  const { page, context } = await newAdmin(browser);
  await expect(page.getByRole("button", { name: "Reports", exact: true }).locator("visible=true")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Attention", exact: true }).locator("visible=true")).toHaveCount(1);
  await context.close();
});

test("magic links: a bad token is refused (a used link may replay for MAGIC_REPLAY_MS by design)", async ({ browser }) => {
  // 7cb85bb allows re-opening a consumed link for 3 minutes so mail-client prefetch doesn't burn it.
  // Outside that window it's refused (covered by src/lib/sign-in-complete.test.ts).
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/m/" + "0".repeat(48));
  await expect(page.getByText(/not valid|used|expired/i).first()).toBeVisible();
  await context.close();
});

test("add an employee (crew invite) and the employee signs in", async ({ browser }) => {
  const { page, context, id } = await newAdmin(browser);
  const email = `tech-${id}@example.test`;
  const link = await inviteByEmail(page, `Tech ${id}`, email);
  // Note: an invitee is not listed under People until they open the link (no "pending" list).
  const emp = await browser.newContext();
  const ep = await emp.newPage();
  await ep.goto(link);
  await ep.waitForURL((u) => !u.pathname.startsWith("/m/"));
  await expect(ep.getByRole("button", { name: "Today" }).first()).toBeVisible();
  // Labor gets a 3-tab nav: no Jobs, Crew, or Foreman, and no dollar amounts.
  await expect(ep.getByRole("button", { name: "Crew", exact: true })).toHaveCount(0);
  await expect(ep.getByRole("button", { name: "Foreman", exact: true })).toHaveCount(0);
  await expect(ep.getByText("Contract value")).toHaveCount(0);
  await page.reload();
  await openView(page, "Team");
  await expect(page.getByText(`Tech ${id}`).first()).toBeVisible();
  await emp.close();
  await context.close();
});

test("remove an employee", async ({ browser }) => {
  test.setTimeout(90_000);
  const { page, context, id } = await newAdmin(browser);
  const email = `gone-${id}@example.test`;
  const link = await inviteByEmail(page, `Gone ${id}`, email);
  const emp = await browser.newContext();
  const ep = await emp.newPage();
  await ep.goto(link);
  await ep.waitForURL((u) => !u.pathname.startsWith("/m/"));
  await expect(ep.getByRole("button", { name: "Today" }).first()).toBeVisible({ timeout: 30_000 });
  await page.reload();
  await openView(page, "Team");
  await expect(page.getByText(`Gone ${id}`).first()).toBeVisible();
  await page.getByRole("button", { name: `Remove Gone ${id}` }).click();
  await expect(page.getByText(`Gone ${id}`)).toHaveCount(0);
  await ep.reload();
  await expect(ep.getByText(/no longer on the crew/i)).toBeVisible({ timeout: 15_000 });
  await emp.close();
  await context.close();
});

// Jobs and Site stay off the slim nav; helpers open /jobs and /site.
test("create and edit an activity (work order) assigned to an employee", async ({ browser }) => {
  test.setTimeout(90_000);
  const { page, context, id } = await newAdmin(browser);
  const link = await inviteByEmail(page, `Tech ${id}`, `tech-${id}@example.test`);
  const emp = await browser.newContext();
  const ep = await emp.newPage();
  await ep.goto(link);
  await ep.waitForURL((u) => !u.pathname.startsWith("/m/"));
  await expect(ep.getByRole("button", { name: "Today" }).first()).toBeVisible({ timeout: 30_000 });
  await page.reload();
  await openView(page, "Site");
  const title = `Replace RTU belt ${id}`;
  await page.getByPlaceholder("Customer").fill("Acme");
  await page.getByPlaceholder("Site", { exact: true }).fill("12 Main");
  await page.getByPlaceholder("Site task").fill(title);
  await page.getByPlaceholder("Notes for the crew").fill("Bring belts");
  await page.getByRole("button", { name: "Add to the board" }).click();
  // UX finding: the first work order isn't auto-selected after dispatch; the card must be tapped.
  await page.getByRole("button", { name: new RegExp(title) }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();

  const editor = page.locator("form", { has: page.getByRole("heading", { name: title }) });
  const selects = editor.locator("select");
  const statusOptions = await selects.nth(0).locator("option").allTextContents();
  await selects.nth(0).selectOption({ label: statusOptions[1] });
  await selects.nth(2).selectOption({ label: `Tech ${id}` });
  await editor.locator("textarea").fill("Belts swapped, test run OK");
  await editor.getByRole("button").last().click();
  await expect(page.getByText(`Tech ${id}`).first()).toBeVisible();
  await page.reload();
  await openView(page, "Site");
  await expect(page.getByText(title).first()).toBeVisible();
  await expect(page.locator("section", { hasText: statusOptions[1] }).getByText(title)).toBeVisible();
  // The employee sees the activity on their own Field board.
  await ep.reload();
  await expect(ep.getByRole("button", { name: "Today" }).first()).toBeVisible({ timeout: 30_000 });
  await openView(ep, "Site");
  await expect(ep.getByText(title).first()).toBeVisible({ timeout: 15_000 });
  await emp.close();
  await context.close();
});

test("delete an activity (work order)", async ({ browser }) => {
  const { page, context, id } = await newAdmin(browser);
  await openView(page, "Site");
  const title = `Scrap call ${id}`;
  await page.getByPlaceholder("Customer").fill("Acme");
  await page.getByPlaceholder("Site", { exact: true }).fill("12 Main");
  await page.getByPlaceholder("Site task").fill(title);
  await page.getByRole("button", { name: "Add to the board" }).click();
  await page.getByRole("button", { name: new RegExp(title) }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await page.getByRole("button", { name: "Delete call" }).click();
  await expect(page.getByRole("heading", { name: title })).toHaveCount(0);
  await expect(page.getByText(title)).toHaveCount(0);
  await page.reload();
  await openView(page, "Site");
  await expect(page.getByText(title)).toHaveCount(0);
  await context.close();
});

test("log a daily activity on a job", async ({ browser }) => {
  const { page, context, id } = await newAdmin(browser);
  const job = `Kitchen ${id}`;
  await createJob(page, job);
  await page.getByPlaceholder("Weather").fill("Sunny 70F");
  await page.getByPlaceholder("What happened").fill(`Framing done ${id}`);
  await page.getByPlaceholder("What happened").locator("xpath=ancestor::form").getByRole("button").last().click();
  await expect(page.getByText(`Framing done ${id}`)).toBeVisible();
  await context.close();
});

test("archive a job", async ({ browser }) => {
  const { page, context, id } = await newAdmin(browser);
  const job = `Archive me ${id}`;
  await createJob(page, job);
  await page.getByRole("button", { name: "Archive job" }).click();
  await expect(page.getByRole("button", { name: "Archive job" })).toHaveCount(0);
  await page.reload();
  await openView(page, "Jobs");
  await expect(page.getByText(job).first()).toBeVisible();
  await context.close();
});

test("search the archive", async ({ browser }) => {
  const { page, context, id } = await newAdmin(browser);
  const job = `Archive search ${id}`;
  await createJob(page, job);
  await page.getByRole("button", { name: "Archive job" }).click();
  await expect(page.getByRole("button", { name: "Archive job" })).toHaveCount(0);
  await page.getByLabel("Search the archive").fill(job);
  await expect(page.getByRole("button", { name: new RegExp(`^${job}`) })).toBeVisible();
  await page.getByLabel("Search the archive").fill(`no-such-job-${id}`);
  await expect(page.getByRole("button", { name: new RegExp(`^${job}`) })).toHaveCount(0);
  await context.close();
});
test("upload photos", async ({ browser }) => {
  const { page, context, id } = await newAdmin(browser);
  const link = await inviteByEmail(page, `Tech ${id}`, `tech-${id}@example.test`);
  const emp = await browser.newContext();
  const ep = await emp.newPage();
  await ep.goto(link);
  await ep.waitForURL((u) => !u.pathname.startsWith("/m/"));
  await expect(ep.getByRole("button", { name: "Today" }).first()).toBeVisible({ timeout: 30_000 });
  await expect(ep.getByTestId("photo-input")).toBeVisible({ timeout: 30_000 });
  await ep.getByTestId("photo-input").setInputFiles("e2e/fixtures/site-photo.jpg");
  await expect(ep.getByText("1 photo saved.")).toBeVisible({ timeout: 20_000 });
  await emp.close();
  await context.close();
});
test("submit a bid", async ({ browser }) => {
  const { page, context, id } = await newAdmin(browser);
  await openView(page, "Docs");
  await page.getByRole("tab", { name: "Bids" }).click();
  await page.getByRole("button", { name: "+ New document" }).click();
  const title = `Kitchen bid ${id}`;
  await page.getByLabel("Subject").fill(title);
  await page.getByLabel("Amount (USD)").fill("18500");
  await page.getByRole("button", { name: "Add bid" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await page.getByRole("button", { name: "Sent", exact: true }).click();
  await expect(page.getByText(/Bid \d+ · Sent/)).toBeVisible();
  await context.close();
});
test("upload a takeoff spreadsheet", async ({ browser }) => {
  const { page, context, id } = await newAdmin(browser);
  await createJob(page, `Takeoff ${id}`);
  await page.getByLabel("Takeoff spreadsheet").setInputFiles("e2e/fixtures/takeoff-sample.csv");
  await expect(page.getByText("DRY-01")).toBeVisible();
  await expect(page.getByText("1/2in drywall 4x8")).toBeVisible();
  await expect(page.getByText("STUD-02")).toBeVisible();
  await page.reload();
  await openView(page, "Jobs");
  await page.getByRole("button", { name: new RegExp(`^Takeoff ${id}`) }).click();
  await expect(page.getByText("DRY-01")).toBeVisible();
  await context.close();
});

test("RFI and change order on a job", async ({ browser }) => {
  const { page, context, id } = await newAdmin(browser);
  await createJob(page, `RFI job ${id}`);
  await page.getByPlaceholder("RFI title").fill(`Beam size ${id}`);
  await page.getByPlaceholder("Question").fill("W8 or W10?");
  await page.getByPlaceholder("Question").locator("xpath=ancestor::form").getByRole("button").last().click();
  await expect(page.getByText(`Beam size ${id}`)).toBeVisible();
  await page.getByPlaceholder("Change title").fill(`Extra outlet ${id}`);
  await page.getByPlaceholder("Amount").fill("450");
  await page.getByPlaceholder("Amount").locator("xpath=ancestor::form").getByRole("button").last().click();
  await expect(page.getByText(`Extra outlet ${id}`)).toBeVisible();
  await context.close();
});

test("milestone add and toggle", async ({ browser }) => {
  const { page, context, id } = await newAdmin(browser);
  await createJob(page, `MS job ${id}`);
  await page.getByPlaceholder("New milestone").fill(`Rough-in ${id}`);
  await page.getByPlaceholder("New milestone").locator("xpath=ancestor::form").getByRole("button").last().click();
  const box = page.getByRole("checkbox", { name: new RegExp(`Rough-in ${id}`) });
  await expect(box).toBeVisible();
  await box.click();
  await expect(box).toBeChecked();
  await page.reload();
  await openView(page, "Jobs");
  await expect(page.getByRole("checkbox", { name: new RegExp(`Rough-in ${id}`) })).toBeChecked();
  await context.close();
});
