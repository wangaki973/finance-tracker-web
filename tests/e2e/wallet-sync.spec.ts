import { expect, test, type Page } from "@playwright/test";

async function addBankAccount(page: Page, name: string, balance: string) {
  await page.getByRole("button", { name: "流动资金" }).click();
  await page.getByRole("button", { name: "管理银行卡账户" }).click();
  await page.getByPlaceholder("账户名称，例如：交通银行").fill(name);
  await page.getByPlaceholder("初始金额，例如：1000 或 -500").fill(balance);
  await page.getByRole("button", { name: "添加账户" }).click();
  await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "完成" }).click();
}

async function openProfile(page: Page) {
  await page.getByRole("button", { name: "个人资料" }).click();
  await expect(page.getByRole("heading", { name: "我的钱包" })).toBeVisible();
}

async function confirmAndClick(page: Page, buttonName: string) {
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: buttonName }).click();
}

test("未登录记录不会在登录后丢失，并可安全完成双端冲突同步", async ({ browser }) => {
  const email = `wallet-${Date.now()}@example.test`;
  const password = "local-test-123";
  const contextA = await browser.newContext();
  const contextB = await browser.newContext();
  const pageA = await contextA.newPage();
  const pageB = await contextB.newPage();

  try {
    await pageA.goto("/");
    await addBankAccount(pageA, "登录前本机账户", "100");
    await openProfile(pageA);
    await pageA.getByPlaceholder("邮箱").fill(email);
    await pageA.getByPlaceholder("密码（至少 6 位）").fill(password);
    await pageA.getByRole("button", { name: "首次使用，创建账号" }).click();

    await expect(pageA.getByText("本机有未上传修改")).toBeVisible();
    await pageA.getByRole("button", { name: "流动资金" }).click();
    await expect(pageA.getByText("登录前本机账户", { exact: true })).toBeVisible();

    await openProfile(pageA);
    await confirmAndClick(pageA, "上传本机数据到云端");
    await expect(pageA.getByText("本机与云端一致")).toBeVisible();

    await pageB.goto("/");
    await openProfile(pageB);
    await pageB.getByPlaceholder("邮箱").fill(email);
    await pageB.getByPlaceholder("密码（至少 6 位）").fill(password);
    await pageB.getByRole("button", { name: "登录" }).click();
    await expect(pageB.getByText("本机与云端一致")).toBeVisible();
    await pageB.getByRole("button", { name: "流动资金" }).click();
    await expect(pageB.getByText("登录前本机账户", { exact: true })).toBeVisible();

    await addBankAccount(pageA, "设备 A 新增", "20");
    await openProfile(pageA);
    await confirmAndClick(pageA, "上传本机数据到云端");
    await expect(pageA.getByText("本机与云端一致")).toBeVisible();

    await addBankAccount(pageB, "设备 B 新增", "30");
    await openProfile(pageB);
    await confirmAndClick(pageB, "上传本机数据到云端");
    await expect(pageB.getByRole("heading", { name: "本机与云端数据不同" })).toBeVisible();
    await pageB.getByRole("button", { name: "合并两边" }).click();
    await expect(pageB.getByText("已合并并保存在本机，请检查后点击上传。" )).toBeVisible();
    await confirmAndClick(pageB, "上传本机数据到云端");
    await expect(pageB.getByText("本机与云端一致")).toBeVisible();

    await openProfile(pageA);
    await confirmAndClick(pageA, "从云端下载到本机");
    await expect(pageA.getByText("本机与云端一致")).toBeVisible();
    await pageA.getByRole("button", { name: "流动资金" }).click();
    await expect(pageA.getByText("设备 A 新增", { exact: true })).toBeVisible();
    await expect(pageA.getByText("设备 B 新增", { exact: true })).toBeVisible();
  } finally {
    await contextA.close();
    await contextB.close();
  }
});
