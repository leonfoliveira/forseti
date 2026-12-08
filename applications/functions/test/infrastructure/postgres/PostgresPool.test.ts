import pg from "pg";
import { createPostgresPool } from "@/infrastructure/postgres/PostgresPool";
import { getSecretString } from "@/infrastructure/secretsmanager/SecretsManagerSecretReader";

const mockPool = { on: jest.fn() };

jest.mock("pg", () => ({
  __esModule: true,
  default: { Pool: jest.fn(() => mockPool) },
}));
jest.mock("@/infrastructure/secretsmanager/SecretsManagerSecretReader", () => ({
  getSecretString: jest.fn(async () => "password"),
}));

const config = {
  host: "db.local",
  port: 5432,
  database: "forseti",
  user: "forseti",
  passwordSecretArn: "arn:secret",
  ssl: true,
};

function poolOptions(): pg.PoolConfig {
  return jest.mocked(pg.Pool).mock.calls[0]?.[0] as pg.PoolConfig;
}

describe("createPostgresPool", () => {
  it("creates a TLS pool that reads the password from Secrets Manager", async () => {
    expect(createPostgresPool(config)).toBe(mockPool);

    expect(poolOptions()).toMatchObject({
      host: "db.local",
      port: 5432,
      database: "forseti",
      user: "forseti",
      ssl: { rejectUnauthorized: true },
    });
    const password = poolOptions().password as () => Promise<string>;
    await expect(password()).resolves.toBe("password");
    expect(getSecretString).toHaveBeenCalledWith("arn:secret");
  });

  it("can connect without TLS", () => {
    createPostgresPool({ ...config, ssl: false });

    expect(poolOptions()).toMatchObject({ ssl: false });
  });

  it("ignores errors of idle connections", () => {
    createPostgresPool(config);

    const [event, listener] = mockPool.on.mock.calls[0] as [
      string,
      (error: Error) => void,
    ];
    expect(event).toBe("error");
    expect(() => listener(new Error("terminated"))).not.toThrow();
  });
});
