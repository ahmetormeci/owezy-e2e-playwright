import path from "node:path";

export type E2EUser = {
  key: "owner" | "member" | "outsider";
  email: string;
  password: string;

  displayName: string;
  storageStatePath: string;
};

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set. Check .env.local.`);
  }
  return value;
}

const authDir = path.join(process.cwd(), "e2e", ".auth");

export const E2E_USERS: E2EUser[] = [
  {
    key: "owner",
    email: requireEnv("E2E_USER_1_EMAIL"),
    password: requireEnv("E2E_USER_1_PASSWORD"),
    displayName: "testuser1",
    storageStatePath: path.join(authDir, "owner.json"),
  },
  {
    key: "member",
    email: requireEnv("E2E_USER_2_EMAIL"),
    password: requireEnv("E2E_USER_2_PASSWORD"),
    displayName: "testuser2",
    storageStatePath: path.join(authDir, "member.json"),
  },
  {
    key: "outsider",
    email: requireEnv("E2E_USER_3_EMAIL"),
    password: requireEnv("E2E_USER_3_PASSWORD"),
    displayName: "testuser3",
    storageStatePath: path.join(authDir, "outsider.json"),
  },
];

export function userByKey(key: E2EUser["key"]): E2EUser {
  const user = E2E_USERS.find((candidate) => candidate.key === key);
  if (!user) {
    throw new Error(`Unknown test user: ${key}`);
  }
  return user;
}
