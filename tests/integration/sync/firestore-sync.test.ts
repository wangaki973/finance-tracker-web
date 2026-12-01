import { readFile } from "node:fs/promises";

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import {
  createFirebaseCloudDocumentAdapter,
  FirestoreWalletGateway,
} from "@/data/cloud/firestore-wallet";
import { createEmptyFinanceState } from "@/domain/finance/defaults";

const PROJECT_ID = "finance-tracker-test";
const NOW = "2026-09-17T08:00:00.000Z";

let environment: RulesTestEnvironment;

beforeAll(async () => {
  environment = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      host: "127.0.0.1",
      port: 8180,
      rules: await readFile("firestore.rules", "utf8"),
    },
  });
});

afterEach(async () => {
  await environment.clearFirestore();
});

afterAll(async () => {
  if (environment) await environment.cleanup();
});

async function seedWallet(userId: string, data: object) {
  await environment.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), "wallets", userId), data);
  });
}

describe("Firestore 本地模拟器集成验证", () => {
  it("允许用户读取自己的钱包，拒绝跨用户读取和写入", async () => {
    await seedWallet("user-a", createEmptyFinanceState(NOW, "seed-device"));

    const userA = environment.authenticatedContext("user-a").firestore();
    const userB = environment.authenticatedContext("user-b").firestore();

    await assertSucceeds(getDoc(doc(userA, "wallets", "user-a")));
    await assertFails(getDoc(doc(userB, "wallets", "user-a")));
    await assertFails(setDoc(doc(userB, "wallets", "user-a"), { revision: 99 }));
  });

  it("读取旧文档时只映射为 v3，不自动覆盖云端原文档", async () => {
    const legacy = { accounts: [], transactions: [], updatedAt: NOW };
    await seedWallet("legacy-user", legacy);

    const database = environment.authenticatedContext("legacy-user").firestore();
    const gateway = new FirestoreWalletGateway(
      createFirebaseCloudDocumentAdapter(database),
      "migration-device",
    );

    await expect(gateway.read("legacy-user")).resolves.toEqual({
      status: "wallet",
      state: expect.objectContaining({ schemaVersion: 3, revision: 0 }),
      migratedFromLegacy: true,
    });
    const unchanged = await getDoc(doc(database, "wallets", "legacy-user"));
    expect(unchanged.data()).toEqual(legacy);
  });

  it("两个客户端用同一 revision 并发上传时只有一个成功", async () => {
    const original = { ...createEmptyFinanceState(NOW, "seed-device"), revision: 4 };
    await seedWallet("shared-user", original);

    const clientA = new FirestoreWalletGateway(
      createFirebaseCloudDocumentAdapter(
        environment.authenticatedContext("shared-user").firestore(),
      ),
      "device-a",
    );
    const clientB = new FirestoreWalletGateway(
      createFirebaseCloudDocumentAdapter(
        environment.authenticatedContext("shared-user").firestore(),
      ),
      "device-b",
    );
    const stateA = { ...original, updatedAt: "2026-09-17T08:01:00.000Z", updatedBy: "device-a" };
    const stateB = { ...original, updatedAt: "2026-09-17T08:02:00.000Z", updatedBy: "device-b" };

    const results = await Promise.allSettled([
      clientA.write("shared-user", 4, stateA),
      clientB.write("shared-user", 4, stateB),
    ]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((result) => result.status === "rejected")).toHaveLength(1);

    const stored = await getDoc(
      doc(environment.authenticatedContext("shared-user").firestore(), "wallets", "shared-user"),
    );
    expect(stored.data()?.revision).toBe(5);
  });
});
